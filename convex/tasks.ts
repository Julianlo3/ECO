import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { requireAllowedUser } from "./lib/permissions";

const MAX_HELPERS_PER_TASK = 20;
const SCHEDULED_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function validateScheduledDate(raw: string): string {
  const trimmed = raw.trim();
  const match = SCHEDULED_DATE_PATTERN.exec(trimmed);
  if (!match) {
    throw new ConvexError("Fecha asignada inválida (usa formato YYYY-MM-DD).");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() + 1 !== month ||
    utcDate.getUTCDate() !== day
  ) {
    throw new ConvexError("Fecha asignada inválida (usa formato YYYY-MM-DD).");
  }

  return trimmed;
}

const taskStatusValidator = v.union(
  v.literal("todo"),
  v.literal("in_progress"),
  v.literal("done"),
);

const taskPriorityValidator = v.union(
  v.literal("low"),
  v.literal("medium"),
  v.literal("high"),
);

function normalizeDescription(description: string | undefined): string | undefined {
  const trimmed = description?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function deduplicateHelpers(
  rawHelperIds: Id<"users">[],
  assignedTo: Id<"users"> | undefined,
): Id<"users">[] {
  const seen = new Set<Id<"users">>();
  const result: Id<"users">[] = [];
  for (const id of rawHelperIds) {
    if (id === assignedTo || seen.has(id)) {
      continue;
    }
    seen.add(id);
    result.push(id);
  }
  if (result.length > MAX_HELPERS_PER_TASK) {
    throw new ConvexError(
      `Una tarea puede tener como máximo ${MAX_HELPERS_PER_TASK} ayudantes.`,
    );
  }
  return result;
}

async function resolveHelperIds(
  ctx: MutationCtx,
  rawHelperIds: Id<"users">[],
  assignedTo: Id<"users"> | undefined,
): Promise<Id<"users">[]> {
  const helpers = deduplicateHelpers(rawHelperIds, assignedTo);
  const docs = await Promise.all(
    helpers.map((helperId) => ctx.db.get("users", helperId)),
  );
  for (const doc of docs) {
    if (!doc) {
      throw new ConvexError("Uno de los ayudantes seleccionados no existe.");
    }
  }
  return helpers;
}

async function syncTaskHelpers(
  ctx: MutationCtx,
  taskId: Id<"tasks">,
  helperIds: Id<"users">[],
): Promise<void> {
  const desired = new Set(helperIds);
  const present = new Set<Id<"users">>();

  for await (const row of ctx.db
    .query("taskHelpers")
    .withIndex("by_task", (q) => q.eq("taskId", taskId))) {
    if (!desired.has(row.userId) || present.has(row.userId)) {
      await ctx.db.delete("taskHelpers", row._id);
    } else {
      present.add(row.userId);
    }
  }

  for (const helperId of helperIds) {
    if (!present.has(helperId)) {
      await ctx.db.insert("taskHelpers", {
        taskId,
        userId: helperId,
      });
    }
  }
}

async function getCachedUser(
  ctx: QueryCtx,
  cache: Map<Id<"users">, Doc<"users"> | null>,
  userId: Id<"users">,
): Promise<Doc<"users"> | null> {
  if (cache.has(userId)) {
    return cache.get(userId) ?? null;
  }
  const user = await ctx.db.get("users", userId);
  cache.set(userId, user);
  return user;
}

async function getCachedProject(
  ctx: QueryCtx,
  cache: Map<Id<"projects">, Doc<"projects"> | null>,
  projectId: Id<"projects">,
): Promise<Doc<"projects"> | null> {
  if (cache.has(projectId)) {
    return cache.get(projectId) ?? null;
  }
  const project = await ctx.db.get("projects", projectId);
  cache.set(projectId, project);
  return project;
}

async function hydrateTaskActors(
  ctx: QueryCtx,
  userCache: Map<Id<"users">, Doc<"users"> | null>,
  task: Doc<"tasks">,
) {
  const helperIds = task.helperIds ?? [];
  const [assigneeDoc, creatorDoc, helperDocs] = await Promise.all([
    task.assignedTo ? getCachedUser(ctx, userCache, task.assignedTo) : null,
    getCachedUser(ctx, userCache, task.createdBy),
    Promise.all(
      helperIds.map((helperId) => getCachedUser(ctx, userCache, helperId)),
    ),
  ]);

  const helpers = helperDocs
    .filter((doc): doc is Doc<"users"> => doc !== null)
    .map((doc) => ({
      _id: doc._id,
      name: doc.name ?? null,
      email: doc.email ?? null,
      image: doc.image ?? null,
    }));

  return {
    assignee: assigneeDoc
      ? {
          _id: assigneeDoc._id,
          name: assigneeDoc.name ?? null,
          email: assigneeDoc.email ?? null,
          image: assigneeDoc.image ?? null,
        }
      : null,
    helpers,
    creator: creatorDoc
      ? {
          _id: creatorDoc._id,
          name: creatorDoc.name ?? null,
          email: creatorDoc.email ?? null,
        }
      : null,
  };
}

export const listByProject = query({
  args: {
    projectId: v.id("projects"),
    status: v.optional(taskStatusValidator),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const status = args.status;
    const tasks = status
      ? await ctx.db
          .query("tasks")
          .withIndex("by_project_and_status", (q) =>
            q.eq("projectId", args.projectId).eq("status", status),
          )
          .order("desc")
          .take(200)
      : await ctx.db
          .query("tasks")
          .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
          .order("desc")
          .take(200);

    const userCache = new Map<Id<"users">, Doc<"users"> | null>();

    return await Promise.all(
      tasks.map(async (task) => {
        const actors = await hydrateTaskActors(ctx, userCache, task);
        return {
          ...task,
          ...actors,
        };
      }),
    );
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireAllowedUser(ctx);

    const [assignedTasks, helperLinks] = await Promise.all([
      ctx.db
        .query("tasks")
        .withIndex("by_assignee", (q) => q.eq("assignedTo", user._id))
        .order("desc")
        .take(200),
      ctx.db
        .query("taskHelpers")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .take(200),
    ]);

    const taskMap = new Map<Id<"tasks">, Doc<"tasks">>();
    for (const task of assignedTasks) {
      taskMap.set(task._id, task);
    }

    const missingTaskIds: Id<"tasks">[] = [];
    for (const link of helperLinks) {
      if (!taskMap.has(link.taskId)) {
        missingTaskIds.push(link.taskId);
      }
    }

    const helperTaskDocs = await Promise.all(
      missingTaskIds.map((taskId) => ctx.db.get("tasks", taskId)),
    );
    for (const doc of helperTaskDocs) {
      if (doc) {
        taskMap.set(doc._id, doc);
      }
    }

    const combinedTasks = Array.from(taskMap.values()).sort(
      (a, b) => b._creationTime - a._creationTime,
    );

    const userCache = new Map<Id<"users">, Doc<"users"> | null>();
    const projectCache = new Map<Id<"projects">, Doc<"projects"> | null>();

    return await Promise.all(
      combinedTasks.map(async (task) => {
        const [actors, project] = await Promise.all([
          hydrateTaskActors(ctx, userCache, task),
          getCachedProject(ctx, projectCache, task.projectId),
        ]);

        return {
          ...task,
          projectName: project?.name ?? "Proyecto eliminado",
          myRole:
            task.assignedTo === user._id
              ? ("responsible" as const)
              : ("helper" as const),
          ...actors,
        };
      }),
    );
  },
});

export const listWeek = query({
  args: {
    projectId: v.optional(v.id("projects")),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const startDate = validateScheduledDate(args.startDate);
    const endDate = validateScheduledDate(args.endDate);
    if (startDate > endDate) {
      throw new ConvexError(
        "El rango semanal es inválido: la fecha inicial debe ser menor o igual a la final.",
      );
    }

    const projectId = args.projectId;
    const tasks = projectId
      ? await ctx.db
          .query("tasks")
          .withIndex("by_project_and_scheduled", (q) =>
            q
              .eq("projectId", projectId)
              .gte("scheduledDate", startDate)
              .lte("scheduledDate", endDate),
          )
          .take(200)
      : await ctx.db
          .query("tasks")
          .withIndex("by_scheduled_date", (q) =>
            q.gte("scheduledDate", startDate).lte("scheduledDate", endDate),
          )
          .take(200);

    const userCache = new Map<Id<"users">, Doc<"users"> | null>();
    const projectCache = new Map<Id<"projects">, Doc<"projects"> | null>();

    return await Promise.all(
      tasks.map(async (task) => {
        const [actors, project] = await Promise.all([
          hydrateTaskActors(ctx, userCache, task),
          getCachedProject(ctx, projectCache, task.projectId),
        ]);

        return {
          ...task,
          projectName: project?.name ?? "Proyecto eliminado",
          ...actors,
        };
      }),
    );
  },
});

export const create = mutation({
  args: {
    projectId: v.id("projects"),
    title: v.string(),
    description: v.optional(v.string()),
    status: v.optional(taskStatusValidator),
    priority: taskPriorityValidator,
    assignedTo: v.optional(v.id("users")),
    helperIds: v.optional(v.array(v.id("users"))),
    dueDate: v.optional(v.number()),
    scheduledDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);

    const project = await ctx.db.get("projects", args.projectId);
    if (!project) {
      throw new ConvexError("El proyecto no existe.");
    }

    const title = args.title.trim();
    if (title.length === 0) {
      throw new ConvexError("El título de la tarea no puede estar vacío.");
    }

    if (args.assignedTo !== undefined) {
      const assignee = await ctx.db.get("users", args.assignedTo);
      if (!assignee) {
        throw new ConvexError("El usuario asignado no existe.");
      }
    }

    const helperIds = args.helperIds
      ? await resolveHelperIds(ctx, args.helperIds, args.assignedTo)
      : [];

    const scheduledDate =
      args.scheduledDate !== undefined
        ? validateScheduledDate(args.scheduledDate)
        : undefined;

    const description = normalizeDescription(args.description);

    const taskId = await ctx.db.insert("tasks", {
      projectId: args.projectId,
      title,
      description,
      status: args.status ?? "todo",
      priority: args.priority,
      createdBy: user._id,
      assignedTo: args.assignedTo,
      helperIds: helperIds.length > 0 ? helperIds : undefined,
      dueDate: args.dueDate,
      scheduledDate,
      updatedAt: Date.now(),
    });

    for (const helperId of helperIds) {
      await ctx.db.insert("taskHelpers", {
        taskId,
        userId: helperId,
      });
    }

    return taskId;
  },
});

export const update = mutation({
  args: {
    id: v.id("tasks"),
    title: v.optional(v.string()),
    description: v.optional(v.union(v.string(), v.null())),
    status: v.optional(taskStatusValidator),
    priority: v.optional(taskPriorityValidator),
    assignedTo: v.optional(v.union(v.id("users"), v.null())),
    helperIds: v.optional(v.array(v.id("users"))),
    dueDate: v.optional(v.union(v.number(), v.null())),
    scheduledDate: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const existing = await ctx.db.get("tasks", args.id);
    if (!existing) {
      throw new ConvexError("La tarea no existe.");
    }

    const patch: {
      title?: string;
      description?: string;
      status?: Doc<"tasks">["status"];
      priority?: Doc<"tasks">["priority"];
      assignedTo?: Id<"users">;
      helperIds?: Id<"users">[];
      dueDate?: number;
      scheduledDate?: string;
      updatedAt: number;
    } = {
      updatedAt: Date.now(),
    };

    if (args.title !== undefined) {
      const title = args.title.trim();
      if (title.length === 0) {
        throw new ConvexError("El título de la tarea no puede estar vacío.");
      }
      patch.title = title;
    }

    if (args.description !== undefined) {
      patch.description =
        args.description === null
          ? undefined
          : normalizeDescription(args.description);
    }

    if (args.status !== undefined) {
      patch.status = args.status;
    }

    if (args.priority !== undefined) {
      patch.priority = args.priority;
    }

    let resultingAssignedTo = existing.assignedTo;
    if (args.assignedTo !== undefined) {
      if (args.assignedTo === null) {
        patch.assignedTo = undefined;
        resultingAssignedTo = undefined;
      } else {
        const assignee = await ctx.db.get("users", args.assignedTo);
        if (!assignee) {
          throw new ConvexError("El usuario asignado no existe.");
        }
        patch.assignedTo = args.assignedTo;
        resultingAssignedTo = args.assignedTo;
      }
    }

    if (args.helperIds !== undefined || args.assignedTo !== undefined) {
      const nextHelpers =
        args.helperIds !== undefined
          ? await resolveHelperIds(ctx, args.helperIds, resultingAssignedTo)
          : deduplicateHelpers(existing.helperIds ?? [], resultingAssignedTo);

      patch.helperIds = nextHelpers.length > 0 ? nextHelpers : undefined;
      await syncTaskHelpers(ctx, args.id, nextHelpers);
    }

    if (args.dueDate !== undefined) {
      patch.dueDate = args.dueDate === null ? undefined : args.dueDate;
    }

    if (args.scheduledDate !== undefined) {
      patch.scheduledDate =
        args.scheduledDate === null
          ? undefined
          : validateScheduledDate(args.scheduledDate);
    }

    await ctx.db.patch("tasks", args.id, patch);
    return null;
  },
});

export const setScheduledDate = mutation({
  args: {
    id: v.id("tasks"),
    scheduledDate: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const existing = await ctx.db.get("tasks", args.id);
    if (!existing) {
      throw new ConvexError("La tarea no existe.");
    }

    const scheduledDate =
      args.scheduledDate === null
        ? undefined
        : validateScheduledDate(args.scheduledDate);

    await ctx.db.patch("tasks", args.id, {
      scheduledDate,
      updatedAt: Date.now(),
    });

    return null;
  },
});

export const setStatus = mutation({
  args: {
    id: v.id("tasks"),
    status: taskStatusValidator,
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const existing = await ctx.db.get("tasks", args.id);
    if (!existing) {
      throw new ConvexError("La tarea no existe.");
    }

    await ctx.db.patch("tasks", args.id, {
      status: args.status,
      updatedAt: Date.now(),
    });

    return null;
  },
});

export const remove = mutation({
  args: {
    id: v.id("tasks"),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const existing = await ctx.db.get("tasks", args.id);
    if (!existing) {
      throw new ConvexError("La tarea no existe.");
    }

    for await (const helper of ctx.db
      .query("taskHelpers")
      .withIndex("by_task", (q) => q.eq("taskId", args.id))) {
      await ctx.db.delete("taskHelpers", helper._id);
    }

    await ctx.db.delete("tasks", args.id);
    return null;
  },
});
