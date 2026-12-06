import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { requireAllowedUser } from "./lib/permissions";

const personalTaskStatusValidator = v.union(
  v.literal("todo"),
  v.literal("in_progress"),
  v.literal("done"),
);

const personalTaskPriorityValidator = v.union(
  v.literal("low"),
  v.literal("medium"),
  v.literal("high"),
);

function normalizeDescription(description: string | undefined): string | undefined {
  const trimmed = description?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

async function requireOwnedPersonalTask(
  ctx: MutationCtx,
  id: Id<"personalTasks">,
  userId: Id<"users">,
): Promise<Doc<"personalTasks">> {
  const existing = await ctx.db.get("personalTasks", id);
  if (!existing) {
    throw new ConvexError("La tarea personal no existe.");
  }
  if (existing.ownerId !== userId) {
    throw new ConvexError("FORBIDDEN");
  }
  return existing;
}

async function resolveLinks(
  ctx: MutationCtx,
  linkedProjectId: Id<"projects"> | undefined,
  linkedTaskId: Id<"tasks"> | undefined,
): Promise<{
  linkedProjectId: Id<"projects"> | undefined;
  linkedTaskId: Id<"tasks"> | undefined;
}> {
  if (linkedTaskId !== undefined) {
    const linkedTask = await ctx.db.get("tasks", linkedTaskId);
    if (!linkedTask) {
      throw new ConvexError("La tarea compartida enlazada no existe.");
    }
    if (
      linkedProjectId !== undefined &&
      linkedProjectId !== linkedTask.projectId
    ) {
      throw new ConvexError(
        "La tarea compartida enlazada no pertenece al proyecto seleccionado.",
      );
    }
    return {
      linkedProjectId: linkedTask.projectId,
      linkedTaskId: linkedTask._id,
    };
  }

  if (linkedProjectId !== undefined) {
    const linkedProject = await ctx.db.get("projects", linkedProjectId);
    if (!linkedProject) {
      throw new ConvexError("El proyecto enlazado no existe.");
    }
    return {
      linkedProjectId: linkedProject._id,
      linkedTaskId: undefined,
    };
  }

  return {
    linkedProjectId: undefined,
    linkedTaskId: undefined,
  };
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

async function getCachedTask(
  ctx: QueryCtx,
  cache: Map<Id<"tasks">, Doc<"tasks"> | null>,
  taskId: Id<"tasks">,
): Promise<Doc<"tasks"> | null> {
  if (cache.has(taskId)) {
    return cache.get(taskId) ?? null;
  }
  const task = await ctx.db.get("tasks", taskId);
  cache.set(taskId, task);
  return task;
}

export const list = query({
  args: {
    status: v.optional(personalTaskStatusValidator),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);

    const status = args.status;
    const tasks = status
      ? await ctx.db
          .query("personalTasks")
          .withIndex("by_owner_and_status", (q) =>
            q.eq("ownerId", user._id).eq("status", status),
          )
          .order("desc")
          .take(200)
      : await ctx.db
          .query("personalTasks")
          .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
          .order("desc")
          .take(200);

    const projectCache = new Map<Id<"projects">, Doc<"projects"> | null>();
    const taskCache = new Map<Id<"tasks">, Doc<"tasks"> | null>();

    return await Promise.all(
      tasks.map(async (task) => {
        const [projectDoc, taskDoc] = await Promise.all([
          task.linkedProjectId
            ? getCachedProject(ctx, projectCache, task.linkedProjectId)
            : null,
          task.linkedTaskId
            ? getCachedTask(ctx, taskCache, task.linkedTaskId)
            : null,
        ]);

        return {
          ...task,
          linkedProject: projectDoc
            ? {
                _id: projectDoc._id,
                name: projectDoc.name,
              }
            : null,
          linkedTask: taskDoc
            ? {
                _id: taskDoc._id,
                projectId: taskDoc.projectId,
                title: taskDoc.title,
                status: taskDoc.status,
              }
            : null,
        };
      }),
    );
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    description: v.optional(v.string()),
    status: v.optional(personalTaskStatusValidator),
    priority: personalTaskPriorityValidator,
    dueDate: v.optional(v.number()),
    linkedProjectId: v.optional(v.id("projects")),
    linkedTaskId: v.optional(v.id("tasks")),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);

    const title = args.title.trim();
    if (title.length === 0) {
      throw new ConvexError("El título de la tarea personal no puede estar vacío.");
    }

    const links = await resolveLinks(
      ctx,
      args.linkedProjectId,
      args.linkedTaskId,
    );

    return await ctx.db.insert("personalTasks", {
      ownerId: user._id,
      title,
      description: normalizeDescription(args.description),
      status: args.status ?? "todo",
      priority: args.priority,
      dueDate: args.dueDate,
      linkedProjectId: links.linkedProjectId,
      linkedTaskId: links.linkedTaskId,
      updatedAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("personalTasks"),
    title: v.optional(v.string()),
    description: v.optional(v.union(v.string(), v.null())),
    status: v.optional(personalTaskStatusValidator),
    priority: v.optional(personalTaskPriorityValidator),
    dueDate: v.optional(v.union(v.number(), v.null())),
    linkedProjectId: v.optional(v.union(v.id("projects"), v.null())),
    linkedTaskId: v.optional(v.union(v.id("tasks"), v.null())),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);
    const existing = await requireOwnedPersonalTask(ctx, args.id, user._id);

    const patch: {
      title?: string;
      description?: string;
      status?: Doc<"personalTasks">["status"];
      priority?: Doc<"personalTasks">["priority"];
      dueDate?: number;
      linkedProjectId?: Id<"projects">;
      linkedTaskId?: Id<"tasks">;
      updatedAt: number;
    } = {
      updatedAt: Date.now(),
    };

    if (args.title !== undefined) {
      const title = args.title.trim();
      if (title.length === 0) {
        throw new ConvexError("El título de la tarea personal no puede estar vacío.");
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

    if (args.dueDate !== undefined) {
      patch.dueDate = args.dueDate === null ? undefined : args.dueDate;
    }

    if (
      args.linkedProjectId !== undefined ||
      args.linkedTaskId !== undefined
    ) {
      const nextProjectId =
        args.linkedProjectId === null
          ? undefined
          : (args.linkedProjectId ?? existing.linkedProjectId);

      const nextTaskId =
        args.linkedTaskId === null
          ? undefined
          : args.linkedTaskId !== undefined
            ? args.linkedTaskId
            : args.linkedProjectId === null ||
                (args.linkedProjectId !== undefined &&
                  args.linkedProjectId !== existing.linkedProjectId)
              ? undefined
              : existing.linkedTaskId;

      const links = await resolveLinks(ctx, nextProjectId, nextTaskId);
      patch.linkedProjectId = links.linkedProjectId;
      patch.linkedTaskId = links.linkedTaskId;
    }

    await ctx.db.patch("personalTasks", args.id, patch);
    return null;
  },
});

export const setStatus = mutation({
  args: {
    id: v.id("personalTasks"),
    status: personalTaskStatusValidator,
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);
    await requireOwnedPersonalTask(ctx, args.id, user._id);

    await ctx.db.patch("personalTasks", args.id, {
      status: args.status,
      updatedAt: Date.now(),
    });

    return null;
  },
});

export const remove = mutation({
  args: {
    id: v.id("personalTasks"),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);
    await requireOwnedPersonalTask(ctx, args.id, user._id);

    await ctx.db.delete("personalTasks", args.id);
    return null;
  },
});
