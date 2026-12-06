import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAllowedUser } from "./lib/permissions";

function normalizeDescription(description: string | undefined): string | undefined {
  const trimmed = description?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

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

    const description = normalizeDescription(args.description);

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

    const description = normalizeDescription(args.description);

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
