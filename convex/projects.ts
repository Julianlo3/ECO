import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAllowedUser } from "./lib/permissions";
import {
  buildResourceItem,
  MAX_RESOURCES,
  mergeOrReplaceResources,
  normalizeOptionalText,
  resourceInputValidator,
} from "./lib/resources";

const LIMIT_ERROR_MESSAGE = `Un proyecto puede tener como máximo ${MAX_RESOURCES} recursos.`;

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireAllowedUser(ctx);

    const projects = await ctx.db.query("projects").order("desc").take(100);

    return await Promise.all(
      projects.map(async (project) => {
        const tasks = await ctx.db
          .query("tasks")
          .withIndex("by_project", (q) => q.eq("projectId", project._id))
          .take(500);

        let doneTasks = 0;
        for (const task of tasks) {
          if (task.status === "done") {
            doneTasks += 1;
          }
        }

        return {
          ...project,
          totalTasks: tasks.length,
          doneTasks,
          resourceCount: project.resources?.length ?? 0,
        };
      }),
    );
  },
});

export const get = query({
  args: {
    id: v.id("projects"),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);
    return await ctx.db.get("projects", args.id);
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);

    const name = args.name.trim();
    if (name.length === 0) {
      throw new ConvexError("El nombre del proyecto no puede estar vacío.");
    }

    const description = normalizeOptionalText(args.description);

    return await ctx.db.insert("projects", {
      name,
      description,
      createdBy: user._id,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("projects"),
    name: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const existing = await ctx.db.get("projects", args.id);
    if (!existing) {
      throw new ConvexError("El proyecto no existe.");
    }

    const name = args.name.trim();
    if (name.length === 0) {
      throw new ConvexError("El nombre del proyecto no puede estar vacío.");
    }

    const description = normalizeOptionalText(args.description);

    await ctx.db.patch("projects", args.id, {
      name,
      description,
    });

    return null;
  },
});

export const remove = mutation({
  args: {
    id: v.id("projects"),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const existing = await ctx.db.get("projects", args.id);
    if (!existing) {
      throw new ConvexError("El proyecto no existe.");
    }

    for await (const task of ctx.db
      .query("tasks")
      .withIndex("by_project", (q) => q.eq("projectId", args.id))) {
      for await (const helper of ctx.db
        .query("taskHelpers")
        .withIndex("by_task", (q) => q.eq("taskId", task._id))) {
        await ctx.db.delete("taskHelpers", helper._id);
      }
      await ctx.db.delete("tasks", task._id);
    }

    for await (const member of ctx.db
      .query("projectMembers")
      .withIndex("by_project", (q) => q.eq("projectId", args.id))) {
      await ctx.db.delete("projectMembers", member._id);
    }

    await ctx.db.delete("projects", args.id);
    return null;
  },
});

export const addResource = mutation({
  args: {
    projectId: v.id("projects"),
    title: v.string(),
    url: v.string(),
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const project = await ctx.db.get("projects", args.projectId);
    if (!project) {
      throw new ConvexError("El proyecto no existe.");
    }

    const current = project.resources ?? [];
    if (current.length >= MAX_RESOURCES) {
      throw new ConvexError(LIMIT_ERROR_MESSAGE);
    }

    const id = crypto.randomUUID();
    const resource = buildResourceItem({
      id,
      title: args.title,
      url: args.url,
      category: args.category,
    });

    await ctx.db.patch("projects", args.projectId, {
      resources: [...current, resource],
    });

    return id;
  },
});

export const updateResource = mutation({
  args: {
    projectId: v.id("projects"),
    resourceId: v.string(),
    title: v.string(),
    url: v.string(),
    category: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const project = await ctx.db.get("projects", args.projectId);
    if (!project) {
      throw new ConvexError("El proyecto no existe.");
    }

    const current = project.resources ?? [];
    const index = current.findIndex((item) => item.id === args.resourceId);
    if (index === -1) {
      throw new ConvexError("El recurso no existe.");
    }

    const updated = buildResourceItem({
      id: args.resourceId,
      title: args.title,
      url: args.url,
      category: args.category,
    });

    const nextResources = current.map((item, idx) =>
      idx === index ? updated : item,
    );

    await ctx.db.patch("projects", args.projectId, {
      resources: nextResources,
    });

    return null;
  },
});

export const removeResource = mutation({
  args: {
    projectId: v.id("projects"),
    resourceId: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const project = await ctx.db.get("projects", args.projectId);
    if (!project) {
      throw new ConvexError("El proyecto no existe.");
    }

    const current = project.resources ?? [];
    const nextResources = current.filter((item) => item.id !== args.resourceId);
    if (nextResources.length === current.length) {
      throw new ConvexError("El recurso no existe.");
    }

    await ctx.db.patch("projects", args.projectId, {
      resources: nextResources.length > 0 ? nextResources : undefined,
    });

    return null;
  },
});

export const importResourcesJson = mutation({
  args: {
    projectId: v.id("projects"),
    mode: v.union(v.literal("merge"), v.literal("replace")),
    items: v.array(resourceInputValidator),
  },
  handler: async (ctx, args) => {
    await requireAllowedUser(ctx);

    const project = await ctx.db.get("projects", args.projectId);
    if (!project) {
      throw new ConvexError("El proyecto no existe.");
    }

    const nextResources = mergeOrReplaceResources(
      project.resources ?? [],
      args.mode,
      args.items,
      LIMIT_ERROR_MESSAGE,
    );

    await ctx.db.patch("projects", args.projectId, {
      resources: nextResources.length > 0 ? nextResources : undefined,
    });

    return { count: nextResources.length };
  },
});
