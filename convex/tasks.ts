import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { requireAllowedUser } from "./lib/permissions";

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
  const [assigneeDoc, creatorDoc] = await Promise.all([
    task.assignedTo ? getCachedUser(ctx, userCache, task.assignedTo) : null,
    getCachedUser(ctx, userCache, task.createdBy),
  ]);

  return {
    assignee: assigneeDoc
      ? {
          _id: assigneeDoc._id,
          name: assigneeDoc.name ?? null,
          email: assigneeDoc.email ?? null,
          image: assigneeDoc.image ?? null,
        }
      : null,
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

    const tasks = await ctx.db
      .query("tasks")
      .withIndex("by_assignee", (q) => q.eq("assignedTo", user._id))
      .order("desc")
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
    dueDate: v.optional(v.number()),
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

    const description = normalizeDescription(args.description);

    return await ctx.db.insert("tasks", {
      projectId: args.projectId,
      title,
      description,
      status: args.status ?? "todo",
      priority: args.priority,
      createdBy: user._id,
      assignedTo: args.assignedTo,
      dueDate: args.dueDate,
      updatedAt: Date.now(),
    });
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
    dueDate: v.optional(v.union(v.number(), v.null())),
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
      dueDate?: number;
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

    if (args.assignedTo !== undefined) {
      if (args.assignedTo === null) {
        patch.assignedTo = undefined;
      } else {
        const assignee = await ctx.db.get("users", args.assignedTo);
        if (!assignee) {
          throw new ConvexError("El usuario asignado no existe.");
        }
        patch.assignedTo = args.assignedTo;
      }
    }

    if (args.dueDate !== undefined) {
      patch.dueDate = args.dueDate === null ? undefined : args.dueDate;
    }

    await ctx.db.patch("tasks", args.id, patch);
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

    await ctx.db.delete("tasks", args.id);
    return null;
  },
});
