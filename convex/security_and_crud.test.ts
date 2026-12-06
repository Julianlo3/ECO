/// <reference types="vite/client" />
import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import { registerGoogleOauth } from "@convex-dev/auth/components/google/test";
import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { beforeEach, describe, expect, it } from "vitest";
import { api, components } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts"]);

function createTestBackend() {
  process.env.CONVEX_CLOUD_URL =
    process.env.CONVEX_CLOUD_URL ?? "https://test.convex.cloud";

  const t = convexTest(schema, modules);
  registerCore(t, "auth");
  registerGoogleOauth(t, "authGoogle");
  return t;
}

type TestBackend = ReturnType<typeof createTestBackend>;

async function createAuthenticatedUser(
  t: TestBackend,
  opts: {
    name: string;
    email: string;
    role?: "admin" | "member";
  },
) {
  const normalizedEmail = opts.email.trim().toLowerCase();

  const userId = await t.run(async (ctx) => {
    const id = await ctx.db.insert("users", {
      name: opts.name,
      email: normalizedEmail,
      image: `https://example.com/${normalizedEmail}.png`,
    });

    if (opts.role) {
      await ctx.db.insert("allowedUsers", {
        email: normalizedEmail,
        role: opts.role,
        addedAt: Date.now(),
      });
    }

    return id;
  });

  const tokens = await t.mutation(
    components.auth.public._internal_dangerous_signIn,
    {
      accessTokenTtlSeconds: 3600,
      refreshInactivityTimeoutSeconds: 60 * 60 * 24 * 30,
      sessionMaxLifetimeSeconds: 60 * 60 * 24 * 30,
      componentPath: "authGoogle",
      userId,
      claims: {
        method: "google",
        profile: {
          sub: normalizedEmail,
          email: normalizedEmail,
          emailVerified: true,
          name: opts.name,
        },
      },
    },
  );

  return {
    userId,
    asUser: t.withIdentity(sessionIdentity(tokens)),
  };
}

async function expectConvexError(
  promise: Promise<unknown>,
  expectedData?: string,
) {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }

  expect(caught).toBeInstanceOf(ConvexError);
  if (expectedData !== undefined) {
    expect((caught as ConvexError<string>).data).toBe(expectedData);
  }
}

describe("ECO Convex security, allowlist and CRUD", () => {
  let t: TestBackend;

  beforeEach(() => {
    delete process.env.ADMIN_EMAIL;
    t = createTestBackend();
  });

  it("rejects unauthenticated callers and returns unauthenticated from viewer", async () => {
    const viewer = await t.query(api.allowlist.viewer, {});
    expect(viewer).toEqual({ status: "unauthenticated" });

    await expectConvexError(t.query(api.projects.list, {}), "UNAUTHENTICATED");
    await expectConvexError(t.query(api.tasks.listMine, {}), "UNAUTHENTICATED");
    await expectConvexError(t.query(api.users.listTeam, {}), "UNAUTHENTICATED");
    await expectConvexError(t.query(api.allowlist.list, {}), "UNAUTHENTICATED");
  });

  it("rejects authenticated users outside allowedUsers", async () => {
    const { userId, asUser } = await createAuthenticatedUser(t, {
      name: "Outsider",
      email: "outsider@example.com",
    });

    const viewer = await asUser.query(api.allowlist.viewer, {});
    expect(viewer).toEqual({
      status: "unauthorized",
      user: {
        _id: userId,
        name: "Outsider",
        email: "outsider@example.com",
        image: "https://example.com/outsider@example.com.png",
      },
    });

    await expectConvexError(
      asUser.mutation(api.projects.create, { name: "Blocked Project" }),
      "UNAUTHORIZED",
    );

    const seededProjectId = await t.run(async (ctx) => {
      return await ctx.db.insert("projects", {
        name: "Existing",
        createdBy: userId,
        createdAt: Date.now(),
      });
    });

    await expectConvexError(
      asUser.mutation(api.tasks.create, {
        projectId: seededProjectId,
        title: "Blocked Task",
        priority: "medium",
      }),
      "UNAUTHORIZED",
    );

    await expectConvexError(
      asUser.query(api.users.listTeam, {}),
      "UNAUTHORIZED",
    );
  });

  it("forbids member role from calling admin-only allowlist operations", async () => {
    const { asUser: asMember } = await createAuthenticatedUser(t, {
      name: "Member",
      email: "member@example.com",
      role: "member",
    });

    const viewer = await asMember.query(api.allowlist.viewer, {});
    expect(viewer.status).toBe("allowed");
    if (viewer.status === "allowed") {
      expect(viewer.role).toBe("member");
    }

    const existingAllowedId = await t.run(async (ctx) => {
      const entry = await ctx.db
        .query("allowedUsers")
        .withIndex("by_email", (q) => q.eq("email", "member@example.com"))
        .unique();
      return entry!._id;
    });

    await expectConvexError(
      asMember.query(api.allowlist.list, {}),
      "FORBIDDEN",
    );
    await expectConvexError(
      asMember.mutation(api.allowlist.add, {
        email: "new@example.com",
        role: "member",
      }),
      "FORBIDDEN",
    );
    await expectConvexError(
      asMember.mutation(api.allowlist.updateRole, {
        id: existingAllowedId,
        role: "admin",
      }),
      "FORBIDDEN",
    );
    await expectConvexError(
      asMember.mutation(api.allowlist.remove, { id: existingAllowedId }),
      "FORBIDDEN",
    );
  });

  it("prevents admin from removing self or demoting the last active admin", async () => {
    const { asUser: asAdmin } = await createAuthenticatedUser(t, {
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
    });

    const adminEntryId = await t.run(async (ctx) => {
      const entry = await ctx.db
        .query("allowedUsers")
        .withIndex("by_email", (q) => q.eq("email", "admin@example.com"))
        .unique();
      return entry!._id;
    });

    await expectConvexError(
      asAdmin.mutation(api.allowlist.remove, { id: adminEntryId }),
    );
    await expectConvexError(
      asAdmin.mutation(api.allowlist.updateRole, {
        id: adminEntryId,
        role: "member",
      }),
    );

    const memberEntryId = await asAdmin.mutation(api.allowlist.add, {
      email: "teammate@example.com",
      role: "member",
    });
    expect(memberEntryId).toBeDefined();

    await asAdmin.mutation(api.allowlist.updateRole, {
      id: memberEntryId,
      role: "admin",
    });
    await asAdmin.mutation(api.allowlist.updateRole, {
      id: memberEntryId,
      role: "member",
    });
    await asAdmin.mutation(api.allowlist.remove, { id: memberEntryId });

    const listAfter = await asAdmin.query(api.allowlist.list, {});
    expect(listAfter).toHaveLength(1);
    expect(listAfter[0].email).toBe("admin@example.com");
  });

  it("supports projects CRUD with task counts and cascade removal", async () => {
    const { userId: adminId, asUser: asAdmin } = await createAuthenticatedUser(
      t,
      {
        name: "Admin",
        email: "admin@example.com",
        role: "admin",
      },
    );

    const projectId = await asAdmin.mutation(api.projects.create, {
      name: "  Proyecto Alpha  ",
      description: "  Roadmap Q4  ",
    });

    await asAdmin.mutation(api.tasks.create, {
      projectId,
      title: "Tarea pendiente",
      priority: "medium",
    });
    await asAdmin.mutation(api.tasks.create, {
      projectId,
      title: "Tarea completada",
      status: "done",
      priority: "high",
    });

    await t.run(async (ctx) => {
      await ctx.db.insert("projectMembers", {
        projectId,
        userId: adminId,
        role: "owner",
      });
    });

    const projects = await asAdmin.query(api.projects.list, {});
    expect(projects).toHaveLength(1);
    expect(projects[0]).toMatchObject({
      _id: projectId,
      name: "Proyecto Alpha",
      description: "Roadmap Q4",
      totalTasks: 2,
      doneTasks: 1,
    });

    await asAdmin.mutation(api.projects.update, {
      id: projectId,
      name: "Proyecto Alpha v2",
      description: "   ",
    });

    const updatedProject = await asAdmin.query(api.projects.get, {
      id: projectId,
    });
    expect(updatedProject?.name).toBe("Proyecto Alpha v2");
    expect(updatedProject?.description).toBeUndefined();

    await asAdmin.mutation(api.projects.remove, { id: projectId });

    expect(await asAdmin.query(api.projects.get, { id: projectId })).toBeNull();
    expect(await asAdmin.query(api.projects.list, {})).toHaveLength(0);

    const remainingRelations = await t.run(async (ctx) => {
      const tasks = await ctx.db
        .query("tasks")
        .withIndex("by_project", (q) => q.eq("projectId", projectId))
        .collect();
      const members = await ctx.db
        .query("projectMembers")
        .withIndex("by_project", (q) => q.eq("projectId", projectId))
        .collect();
      return { tasks, members };
    });

    expect(remainingRelations.tasks).toHaveLength(0);
    expect(remainingRelations.members).toHaveLength(0);
  });

  it("supports tasks CRUD, filtering, listMine, setStatus, null clearing and listTeam", async () => {
    const { userId: adminId, asUser: asAdmin } = await createAuthenticatedUser(
      t,
      {
        name: "Admin",
        email: "admin@example.com",
        role: "admin",
      },
    );
    const { userId: memberId, asUser: asMember } =
      await createAuthenticatedUser(t, {
        name: "Member",
        email: "member@example.com",
        role: "member",
      });
    await createAuthenticatedUser(t, {
      name: "Outsider",
      email: "outsider@example.com",
    });

    const team = await asMember.query(api.users.listTeam, {});
    expect(team.map((u) => u.email).sort()).toEqual([
      "admin@example.com",
      "member@example.com",
    ]);

    const projectId = await asAdmin.mutation(api.projects.create, {
      name: "Proyecto Beta",
    });

    const unassignedTaskId: Id<"tasks"> = await asAdmin.mutation(
      api.tasks.create,
      {
        projectId,
        title: "Sin asignar",
        priority: "low",
      },
    );

    const assignedTaskId: Id<"tasks"> = await asAdmin.mutation(
      api.tasks.create,
      {
        projectId,
        title: "Asignada a member",
        description: "Detalle inicial",
        priority: "high",
        assignedTo: memberId,
        dueDate: 1796515200000,
      },
    );

    const allProjectTasks = await asMember.query(api.tasks.listByProject, {
      projectId,
    });
    expect(allProjectTasks).toHaveLength(2);

    const assignedHydrated = allProjectTasks.find(
      (task) => task._id === assignedTaskId,
    );
    expect(assignedHydrated?.assignee).toMatchObject({
      _id: memberId,
      name: "Member",
      email: "member@example.com",
    });
    expect(assignedHydrated?.creator).toMatchObject({
      _id: adminId,
      name: "Admin",
      email: "admin@example.com",
    });

    const unassignedHydrated = allProjectTasks.find(
      (task) => task._id === unassignedTaskId,
    );
    expect(unassignedHydrated?.assignee).toBeNull();

    await asMember.mutation(api.tasks.setStatus, {
      id: assignedTaskId,
      status: "in_progress",
    });

    const inProgressTasks = await asMember.query(api.tasks.listByProject, {
      projectId,
      status: "in_progress",
    });
    expect(inProgressTasks).toHaveLength(1);
    expect(inProgressTasks[0]._id).toBe(assignedTaskId);

    const myTasks = await asMember.query(api.tasks.listMine, {});
    expect(myTasks).toHaveLength(1);
    expect(myTasks[0]).toMatchObject({
      _id: assignedTaskId,
      projectName: "Proyecto Beta",
      status: "in_progress",
    });

    await asMember.mutation(api.tasks.update, {
      id: assignedTaskId,
      assignedTo: null,
      description: null,
      dueDate: null,
      status: "done",
    });

    const myTasksAfterUnassign = await asMember.query(api.tasks.listMine, {});
    expect(myTasksAfterUnassign).toHaveLength(0);

    const doneTasks = await asAdmin.query(api.tasks.listByProject, {
      projectId,
      status: "done",
    });
    expect(doneTasks).toHaveLength(1);
    expect(doneTasks[0].assignee).toBeNull();
    expect(doneTasks[0].description).toBeUndefined();
    expect(doneTasks[0].dueDate).toBeUndefined();

    await asAdmin.mutation(api.tasks.remove, { id: assignedTaskId });
    await asAdmin.mutation(api.tasks.remove, { id: unassignedTaskId });

    expect(
      await asAdmin.query(api.tasks.listByProject, { projectId }),
    ).toHaveLength(0);
  });

  it("supports task helpers, listMine roles (responsible/helper), helper sync and cascade cleanup", async () => {
    const { userId: adminId, asUser: asAdmin } = await createAuthenticatedUser(
      t,
      {
        name: "Admin",
        email: "admin@example.com",
        role: "admin",
      },
    );
    const { userId: memberId, asUser: asMember } =
      await createAuthenticatedUser(t, {
        name: "Member",
        email: "member@example.com",
        role: "member",
      });
    const { userId: helperTwoId, asUser: asHelperTwo } =
      await createAuthenticatedUser(t, {
        name: "Helper Two",
        email: "helper2@example.com",
        role: "member",
      });

    const projectId = await asAdmin.mutation(api.projects.create, {
      name: "Proyecto Helpers",
    });

    const taskId = await asAdmin.mutation(api.tasks.create, {
      projectId,
      title: "Tarea colaborativa",
      priority: "high",
      assignedTo: adminId,
      helperIds: [adminId, memberId, helperTwoId, memberId],
    });

    const projectTasks = await asAdmin.query(api.tasks.listByProject, {
      projectId,
    });
    expect(projectTasks).toHaveLength(1);
    expect(projectTasks[0].helperIds).toEqual([memberId, helperTwoId]);
    expect(projectTasks[0].helpers.map((h) => h._id)).toEqual([
      memberId,
      helperTwoId,
    ]);

    const initialLinks = await t.run(async (ctx) =>
      ctx.db
        .query("taskHelpers")
        .withIndex("by_task", (q) => q.eq("taskId", taskId))
        .collect(),
    );
    expect(initialLinks.map((l) => l.userId).sort()).toEqual(
      [memberId, helperTwoId].sort(),
    );

    const adminMine = await asAdmin.query(api.tasks.listMine, {});
    expect(adminMine).toHaveLength(1);
    expect(adminMine[0]).toMatchObject({
      _id: taskId,
      myRole: "responsible",
      projectName: "Proyecto Helpers",
    });

    const memberMine = await asMember.query(api.tasks.listMine, {});
    expect(memberMine).toHaveLength(1);
    expect(memberMine[0]).toMatchObject({
      _id: taskId,
      myRole: "helper",
      projectName: "Proyecto Helpers",
    });
    expect(memberMine[0].helpers.map((h) => h._id)).toEqual([
      memberId,
      helperTwoId,
    ]);

    // Promoting memberId to assignedTo removes them from helpers automatically
    await asAdmin.mutation(api.tasks.update, {
      id: taskId,
      assignedTo: memberId,
    });

    const afterPromotion = await asMember.query(api.tasks.listMine, {});
    expect(afterPromotion).toHaveLength(1);
    expect(afterPromotion[0].myRole).toBe("responsible");
    expect(afterPromotion[0].helperIds).toEqual([helperTwoId]);

    const helperTwoMine = await asHelperTwo.query(api.tasks.listMine, {});
    expect(helperTwoMine).toHaveLength(1);
    expect(helperTwoMine[0].myRole).toBe("helper");

    // Explicitly updating helperIds syncs taskHelpers
    await asAdmin.mutation(api.tasks.update, {
      id: taskId,
      helperIds: [adminId],
    });

    const afterExplicitSync = await t.run(async (ctx) =>
      ctx.db
        .query("taskHelpers")
        .withIndex("by_task", (q) => q.eq("taskId", taskId))
        .collect(),
    );
    expect(afterExplicitSync.map((l) => l.userId)).toEqual([adminId]);
    expect(await asHelperTwo.query(api.tasks.listMine, {})).toHaveLength(0);

    // Deleting task cleans up taskHelpers
    await asAdmin.mutation(api.tasks.remove, { id: taskId });
    const linksAfterTaskRemove = await t.run(async (ctx) =>
      ctx.db
        .query("taskHelpers")
        .withIndex("by_task", (q) => q.eq("taskId", taskId))
        .collect(),
    );
    expect(linksAfterTaskRemove).toHaveLength(0);

    // Deleting project cascades to tasks and taskHelpers
    const taskForCascade = await asAdmin.mutation(api.tasks.create, {
      projectId,
      title: "Cascada helpers",
      priority: "medium",
      helperIds: [memberId, helperTwoId],
    });

    await asAdmin.mutation(api.projects.remove, { id: projectId });

    const remainingHelperLinks = await t.run(async (ctx) =>
      ctx.db
        .query("taskHelpers")
        .withIndex("by_task", (q) => q.eq("taskId", taskForCascade))
        .collect(),
    );
    expect(remainingHelperLinks).toHaveLength(0);
  });

  it("supports private personalTasks CRUD, strict owner isolation (even from admin) and resilient links", async () => {
    const { asUser: asAdmin } = await createAuthenticatedUser(t, {
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
    });
    const { userId: memberId, asUser: asMember } =
      await createAuthenticatedUser(t, {
        name: "Member",
        email: "member@example.com",
        role: "member",
      });
    const { asUser: asOutsider } = await createAuthenticatedUser(t, {
      name: "Outsider",
      email: "outsider@example.com",
    });

    await expectConvexError(
      t.query(api.personalTasks.list, {}),
      "UNAUTHENTICATED",
    );
    await expectConvexError(
      asOutsider.mutation(api.personalTasks.create, {
        title: "No permitido",
        priority: "low",
      }),
      "UNAUTHORIZED",
    );

    const projectId = await asAdmin.mutation(api.projects.create, {
      name: "Proyecto Compartido",
    });
    const sharedTaskId = await asAdmin.mutation(api.tasks.create, {
      projectId,
      title: "Tarea compartida ref",
      priority: "medium",
    });

    // 1. Free personal task
    const freePersonalId = await asMember.mutation(api.personalTasks.create, {
      title: "Nota personal libre",
      description: "Solo mia",
      priority: "low",
      dueDate: 1796515200000,
    });

    // 2. Project-linked personal task
    const projectLinkedId = await asMember.mutation(
      api.personalTasks.create,
      {
        title: "Revisar proyecto",
        priority: "medium",
        linkedProjectId: projectId,
      },
    );

    // 3. Task-linked personal task (auto-resolves linkedProjectId)
    const taskLinkedId = await asMember.mutation(api.personalTasks.create, {
      title: "Preparar avance",
      priority: "high",
      status: "in_progress",
      linkedTaskId: sharedTaskId,
    });

    const memberAll = await asMember.query(api.personalTasks.list, {});
    expect(memberAll).toHaveLength(3);
    expect(memberAll.every((task) => task.ownerId === memberId)).toBe(true);

    const memberInProgress = await asMember.query(api.personalTasks.list, {
      status: "in_progress",
    });
    expect(memberInProgress).toHaveLength(1);
    expect(memberInProgress[0]).toMatchObject({
      _id: taskLinkedId,
      linkedProject: { _id: projectId, name: "Proyecto Compartido" },
      linkedTask: {
        _id: sharedTaskId,
        projectId,
        title: "Tarea compartida ref",
        status: "todo",
      },
    });

    // Strict privacy: even an admin cannot list or mutate member's personal tasks
    expect(await asAdmin.query(api.personalTasks.list, {})).toEqual([]);
    await expectConvexError(
      asAdmin.mutation(api.personalTasks.update, {
        id: freePersonalId,
        title: "Intento admin",
      }),
      "FORBIDDEN",
    );
    await expectConvexError(
      asAdmin.mutation(api.personalTasks.setStatus, {
        id: freePersonalId,
        status: "done",
      }),
      "FORBIDDEN",
    );
    await expectConvexError(
      asAdmin.mutation(api.personalTasks.remove, { id: freePersonalId }),
      "FORBIDDEN",
    );

    // Quick setStatus & update clearing optional fields and cascading linkedProjectId=null -> linkedTaskId=undefined
    await asMember.mutation(api.personalTasks.setStatus, {
      id: freePersonalId,
      status: "done",
    });
    await asMember.mutation(api.personalTasks.update, {
      id: freePersonalId,
      description: null,
      dueDate: null,
    });
    await asMember.mutation(api.personalTasks.update, {
      id: projectLinkedId,
      linkedProjectId: null,
    });

    const afterUpdates = await asMember.query(api.personalTasks.list, {});
    const updatedFree = afterUpdates.find((x) => x._id === freePersonalId);
    expect(updatedFree?.status).toBe("done");
    expect(updatedFree?.description).toBeUndefined();
    expect(updatedFree?.dueDate).toBeUndefined();

    const updatedProjLinked = afterUpdates.find(
      (x) => x._id === projectLinkedId,
    );
    expect(updatedProjLinked?.linkedProject).toBeNull();
    expect(updatedProjLinked?.linkedProjectId).toBeUndefined();

    // Deleting the linked shared task/project leaves the personal task intact with null hydration
    await asAdmin.mutation(api.tasks.remove, { id: sharedTaskId });
    const afterTaskDelete = await asMember.query(api.personalTasks.list, {});
    const resilientAfterTaskDelete = afterTaskDelete.find(
      (x) => x._id === taskLinkedId,
    );
    expect(resilientAfterTaskDelete).toBeDefined();
    expect(resilientAfterTaskDelete?.linkedTask).toBeNull();
    expect(resilientAfterTaskDelete?.linkedProject).toMatchObject({
      _id: projectId,
      name: "Proyecto Compartido",
    });

    await asAdmin.mutation(api.projects.remove, { id: projectId });
    const afterProjectDelete = await asMember.query(
      api.personalTasks.list,
      {},
    );
    const resilientAfterProjectDelete = afterProjectDelete.find(
      (x) => x._id === taskLinkedId,
    );
    expect(resilientAfterProjectDelete).toBeDefined();
    expect(resilientAfterProjectDelete?.linkedProject).toBeNull();
    expect(resilientAfterProjectDelete?.linkedTask).toBeNull();

    await asMember.mutation(api.personalTasks.remove, { id: freePersonalId });
    expect(await asMember.query(api.personalTasks.list, {})).toHaveLength(2);
  });

  it("supports project embedded JSON resources CRUD, import merge/replace, URL anti-XSS validation, 50-item cap and auth", async () => {
    const { asUser: asAdmin } = await createAuthenticatedUser(t, {
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
    });
    const { asUser: asMember } = await createAuthenticatedUser(t, {
      name: "Member",
      email: "member@example.com",
      role: "member",
    });
    const { asUser: asOutsider } = await createAuthenticatedUser(t, {
      name: "Outsider",
      email: "outsider@example.com",
    });

    const projectId = await asAdmin.mutation(api.projects.create, {
      name: "Proyecto Recursos",
    });

    await expectConvexError(
      t.mutation(api.projects.addResource, {
        projectId,
        title: "Unauth",
        url: "https://example.com",
      }),
      "UNAUTHENTICATED",
    );
    await expectConvexError(
      asOutsider.mutation(api.projects.addResource, {
        projectId,
        title: "Unauthorized",
        url: "https://example.com",
      }),
      "UNAUTHORIZED",
    );

    // Reject malicious / invalid URLs
    await expectConvexError(
      asMember.mutation(api.projects.addResource, {
        projectId,
        title: "XSS JS",
        url: "javascript:alert(1)",
      }),
    );
    await expectConvexError(
      asMember.mutation(api.projects.addResource, {
        projectId,
        title: "XSS Data",
        url: "data:text/html,<script>alert(1)</script>",
      }),
    );

    const resId = await asMember.mutation(api.projects.addResource, {
      projectId,
      title: "Docs Convex",
      url: "https://docs.convex.dev",
      category: "Documentación",
    });
    expect(resId).toBeTruthy();

    let listed = await asMember.query(api.projects.list, {});
    expect(listed[0].resourceCount).toBe(1);

    await asMember.mutation(api.projects.updateResource, {
      projectId,
      resourceId: resId,
      title: "Convex Docs",
      url: "https://docs.convex.dev/home",
      category: null,
    });

    const afterUpdate = await asMember.query(api.projects.get, {
      id: projectId,
    });
    expect(afterUpdate?.resources).toHaveLength(1);
    expect(afterUpdate?.resources?.[0]).toEqual({
      id: resId,
      title: "Convex Docs",
      url: "https://docs.convex.dev/home",
    });

    // Reject malicious URL on importResourcesJson
    await expectConvexError(
      asMember.mutation(api.projects.importResourcesJson, {
        projectId,
        mode: "merge",
        items: [{ title: "Mal", url: "javascript:alert(1)" }],
      }),
    );

    // Merge deduplicates existing URL and repeated URLs in input
    const mergeResult = await asMember.mutation(
      api.projects.importResourcesJson,
      {
        projectId,
        mode: "merge",
        items: [
          {
            title: "Duplicado",
            url: "https://docs.convex.dev/home",
            category: "Ignorado",
          },
          {
            title: "Figma",
            url: "https://figma.com/file/123",
            category: "Diseño",
          },
          {
            title: "Figma dup",
            url: "https://figma.com/file/123",
          },
        ],
      },
    );
    expect(mergeResult).toEqual({ count: 2 });

    await asMember.mutation(api.projects.removeResource, {
      projectId,
      resourceId: resId,
    });
    const afterRemove = await asMember.query(api.projects.get, {
      id: projectId,
    });
    expect(afterRemove?.resources).toHaveLength(1);
    expect(afterRemove?.resources?.[0].title).toBe("Figma");

    // Enforce 50-resource cap
    const overLimit = Array.from({ length: 51 }, (_, i) => ({
      title: `Recurso ${i}`,
      url: `https://example.com/${i}`,
    }));
    await expectConvexError(
      asAdmin.mutation(api.projects.importResourcesJson, {
        projectId,
        mode: "replace",
        items: overLimit,
      }),
    );

    // Replace mode succeeds with <= 50 items
    const replaceResult = await asAdmin.mutation(
      api.projects.importResourcesJson,
      {
        projectId,
        mode: "replace",
        items: [
          {
            title: "Repo GitHub",
            url: "https://github.com/example/eco",
            category: "Código",
          },
        ],
      },
    );
    expect(replaceResult).toEqual({ count: 1 });
    listed = await asAdmin.query(api.projects.list, {});
    expect(listed[0].resourceCount).toBe(1);
  });

  it("supports private personalResources CRUD, importJson, anti-XSS validation and strict owner isolation", async () => {
    const { userId: adminId, asUser: asAdmin } = await createAuthenticatedUser(
      t,
      {
        name: "Admin",
        email: "admin@example.com",
        role: "admin",
      },
    );
    const { userId: memberId, asUser: asMember } =
      await createAuthenticatedUser(t, {
        name: "Member",
        email: "member@example.com",
        role: "member",
      });
    const { asUser: asOutsider } = await createAuthenticatedUser(t, {
      name: "Outsider",
      email: "outsider@example.com",
    });

    await expectConvexError(
      t.query(api.personalResources.list, {}),
      "UNAUTHENTICATED",
    );
    await expectConvexError(
      asOutsider.mutation(api.personalResources.add, {
        title: "Blocked",
        url: "https://example.com",
      }),
      "UNAUTHORIZED",
    );

    await expectConvexError(
      asMember.mutation(api.personalResources.add, {
        title: "XSS JS",
        url: "javascript:alert(1)",
      }),
    );
    await expectConvexError(
      asMember.mutation(api.personalResources.add, {
        title: "XSS Data",
        url: "data:text/html,<script>alert(1)</script>",
      }),
    );

    const id1 = await asMember.mutation(api.personalResources.add, {
      title: "Notas privadas",
      url: "https://notes.example.com",
      category: "Personal",
    });
    expect(id1).toBeTruthy();

    // Strict privacy: admin cannot see or mutate member's personal resources
    expect(await asAdmin.query(api.personalResources.list, {})).toEqual([]);
    await expectConvexError(
      asAdmin.mutation(api.personalResources.update, {
        resourceId: id1,
        title: "Robado",
        url: "https://evil.example.com",
      }),
    );
    await expectConvexError(
      asAdmin.mutation(api.personalResources.remove, {
        resourceId: id1,
      }),
    );

    // Admin creating own book does not affect member's book
    await asAdmin.mutation(api.personalResources.add, {
      title: "Admin privado",
      url: "https://admin.example.com",
    });
    expect(await asAdmin.query(api.personalResources.list, {})).toHaveLength(
      1,
    );

    await asMember.mutation(api.personalResources.update, {
      resourceId: id1,
      title: "Notas privadas v2",
      url: "https://notes.example.com/v2",
      category: null,
    });
    const memberListAfterUpdate = await asMember.query(
      api.personalResources.list,
      {},
    );
    expect(memberListAfterUpdate).toEqual([
      {
        id: id1,
        title: "Notas privadas v2",
        url: "https://notes.example.com/v2",
      },
    ]);

    await expectConvexError(
      asMember.mutation(api.personalResources.importJson, {
        mode: "merge",
        items: [{ title: "Bad", url: "javascript:alert(2)" }],
      }),
    );

    const mergeResult = await asMember.mutation(
      api.personalResources.importJson,
      {
        mode: "merge",
        items: [
          {
            title: "Duplicado",
            url: "https://notes.example.com/v2",
          },
          {
            title: "Lecturas",
            url: "https://read.example.com",
            category: "Lectura",
          },
        ],
      },
    );
    expect(mergeResult).toEqual({ count: 2 });

    await asMember.mutation(api.personalResources.remove, {
      resourceId: id1,
    });
    expect(await asMember.query(api.personalResources.list, {})).toHaveLength(
      1,
    );

    const overLimit = Array.from({ length: 51 }, (_, i) => ({
      title: `Item ${i}`,
      url: `https://example.com/${i}`,
    }));
    await expectConvexError(
      asMember.mutation(api.personalResources.importJson, {
        mode: "replace",
        items: overLimit,
      }),
    );

    const replaceResult = await asMember.mutation(
      api.personalResources.importJson,
      {
        mode: "replace",
        items: [{ title: "Solo uno", url: "https://solo.example.com" }],
      },
    );
    expect(replaceResult).toEqual({ count: 1 });

    // Verify physical isolation in personalResourceBooks table by ownerId
    const books = await t.run(async (ctx) =>
      ctx.db.query("personalResourceBooks").collect(),
    );
    expect(books).toHaveLength(2);
    expect(books.find((b) => b.ownerId === memberId)?.resources).toHaveLength(
      1,
    );
    expect(books.find((b) => b.ownerId === adminId)?.resources).toHaveLength(1);
  });

  it("supports scheduledDate validation, setScheduledDate and listWeek by project or global", async () => {
    const { userId: memberId, asUser: asMember } =
      await createAuthenticatedUser(t, {
        name: "Member",
        email: "member@example.com",
        role: "member",
      });
    const { asUser: asAdmin } = await createAuthenticatedUser(t, {
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
    });

    const projectA = await asAdmin.mutation(api.projects.create, {
      name: "Proyecto Semana A",
    });
    const projectB = await asAdmin.mutation(api.projects.create, {
      name: "Proyecto Semana B",
    });

    await expectConvexError(
      asMember.mutation(api.tasks.create, {
        projectId: projectA,
        title: "Fecha invalida 1",
        priority: "medium",
        scheduledDate: "2026-02-30",
      }),
    );
    await expectConvexError(
      asMember.mutation(api.tasks.create, {
        projectId: projectA,
        title: "Fecha invalida 2",
        priority: "medium",
        scheduledDate: "abc",
      }),
    );

    const taskA1 = await asMember.mutation(api.tasks.create, {
      projectId: projectA,
      title: "Lunes A",
      priority: "high",
      assignedTo: memberId,
      scheduledDate: "2026-12-07",
    });
    const taskA2 = await asMember.mutation(api.tasks.create, {
      projectId: projectA,
      title: "Siguiente semana A",
      priority: "low",
      scheduledDate: "2026-12-14",
    });
    const taskB1 = await asAdmin.mutation(api.tasks.create, {
      projectId: projectB,
      title: "Miercoles B",
      priority: "medium",
      scheduledDate: "2026-12-09",
    });

    const weekProjectA = await asMember.query(api.tasks.listWeek, {
      projectId: projectA,
      startDate: "2026-12-07",
      endDate: "2026-12-13",
    });
    expect(weekProjectA).toHaveLength(1);
    expect(weekProjectA[0]).toMatchObject({
      _id: taskA1,
      projectName: "Proyecto Semana A",
      scheduledDate: "2026-12-07",
    });

    const weekGlobal = await asMember.query(api.tasks.listWeek, {
      startDate: "2026-12-07",
      endDate: "2026-12-13",
    });
    expect(weekGlobal.map((item) => item._id).sort()).toEqual(
      [taskA1, taskB1].sort(),
    );

    // Move taskA2 into the current week in 1 click
    await asMember.mutation(api.tasks.setScheduledDate, {
      id: taskA2,
      scheduledDate: "2026-12-10",
    });
    await expectConvexError(
      asMember.mutation(api.tasks.setScheduledDate, {
        id: taskA2,
        scheduledDate: "2026-02-30",
      }),
    );

    const weekProjectAAfterMove = await asMember.query(api.tasks.listWeek, {
      projectId: projectA,
      startDate: "2026-12-07",
      endDate: "2026-12-13",
    });
    expect(weekProjectAAfterMove.map((item) => item._id).sort()).toEqual(
      [taskA1, taskA2].sort(),
    );

    // Clear scheduledDate with null
    await asMember.mutation(api.tasks.setScheduledDate, {
      id: taskA1,
      scheduledDate: null,
    });
    const weekAfterClear = await asMember.query(api.tasks.listWeek, {
      projectId: projectA,
      startDate: "2026-12-07",
      endDate: "2026-12-13",
    });
    expect(weekAfterClear).toHaveLength(1);
    expect(weekAfterClear[0]._id).toBe(taskA2);
  });

  it("supports workSchedules upsertMine validation, ordering and team-visible listTeamSchedules", async () => {
    const { userId: adminId, asUser: asAdmin } = await createAuthenticatedUser(
      t,
      {
        name: "Admin",
        email: "admin@example.com",
        role: "admin",
      },
    );
    const { userId: memberId, asUser: asMember } =
      await createAuthenticatedUser(t, {
        name: "Member",
        email: "member@example.com",
        role: "member",
      });
    const { asUser: asOutsider } = await createAuthenticatedUser(t, {
      name: "Outsider",
      email: "outsider@example.com",
    });

    const validDays = [
      { day: "sun" as const, enabled: false, start: "09:00", end: "09:00" },
      { day: "mon" as const, enabled: true, start: "08:00", end: "17:00" },
      { day: "tue" as const, enabled: true, start: "08:00", end: "17:00" },
      { day: "wed" as const, enabled: true, start: "08:00", end: "17:00" },
      { day: "thu" as const, enabled: true, start: "08:00", end: "17:00" },
      { day: "fri" as const, enabled: true, start: "08:00", end: "16:00" },
      { day: "sat" as const, enabled: false, start: "09:00", end: "09:00" },
    ];

    await expectConvexError(
      t.query(api.workSchedules.listTeamSchedules, {}),
      "UNAUTHENTICATED",
    );
    await expectConvexError(
      asOutsider.mutation(api.workSchedules.upsertMine, { days: validDays }),
      "UNAUTHORIZED",
    );

    // Reject invalid HH:MM
    await expectConvexError(
      asMember.mutation(api.workSchedules.upsertMine, {
        days: validDays.map((d) =>
          d.day === "mon" ? { ...d, start: "25:00" } : d,
        ),
      }),
    );

    // Reject start >= end when enabled
    await expectConvexError(
      asMember.mutation(api.workSchedules.upsertMine, {
        days: validDays.map((d) =>
          d.day === "mon" ? { ...d, start: "18:00", end: "17:00" } : d,
        ),
      }),
    );

    // Reject missing/duplicate days
    await expectConvexError(
      asMember.mutation(api.workSchedules.upsertMine, {
        days: validDays.slice(0, 6),
      }),
    );

    // Create schedule (out-of-order input gets normalized mon..sun)
    await asMember.mutation(api.workSchedules.upsertMine, {
      timezone: "America/Bogota",
      note: "Disponible por chat",
      days: validDays,
    });

    // Update schedule and clear note with null
    await asMember.mutation(api.workSchedules.upsertMine, {
      note: null,
      days: validDays.map((d) =>
        d.day === "fri" ? { ...d, end: "15:00" } : d,
      ),
    });

    const teamViewFromAdmin = await asAdmin.query(
      api.workSchedules.listTeamSchedules,
      {},
    );
    expect(teamViewFromAdmin).toHaveLength(2);
    expect(teamViewFromAdmin[0].isMe).toBe(true);
    expect(teamViewFromAdmin[0].user._id).toBe(adminId);
    expect(teamViewFromAdmin[0].schedule).toBeNull();

    const memberEntry = teamViewFromAdmin[1];
    expect(memberEntry.isMe).toBe(false);
    expect(memberEntry.user._id).toBe(memberId);
    expect(memberEntry.schedule?.timezone).toBe("America/Bogota");
    expect(memberEntry.schedule?.note).toBeNull();
    expect(memberEntry.schedule?.days.map((d) => d.day)).toEqual([
      "mon",
      "tue",
      "wed",
      "thu",
      "fri",
      "sat",
      "sun",
    ]);
    expect(
      memberEntry.schedule?.days.find((d) => d.day === "fri")?.end,
    ).toBe("15:00");

    const teamViewFromMember = await asMember.query(
      api.workSchedules.listTeamSchedules,
      {},
    );
    expect(teamViewFromMember[0].isMe).toBe(true);
    expect(teamViewFromMember[0].user._id).toBe(memberId);
  });
});
