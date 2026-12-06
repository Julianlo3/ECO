import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { requireAllowedUser } from "./lib/permissions";
import {
  buildResourceItem,
  MAX_RESOURCES,
  mergeOrReplaceResources,
  resourceInputValidator,
  type ResourceItem,
} from "./lib/resources";

const LIMIT_ERROR_MESSAGE = `Puedes guardar como máximo ${MAX_RESOURCES} recursos personales.`;

async function getBookByOwner(
  ctx: { db: MutationCtx["db"] },
  ownerId: Id<"users">,
): Promise<Doc<"personalResourceBooks"> | null> {
  return await ctx.db
    .query("personalResourceBooks")
    .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
    .unique();
}

async function saveBookResources(
  ctx: MutationCtx,
  ownerId: Id<"users">,
  existing: Doc<"personalResourceBooks"> | null,
  resources: ResourceItem[],
): Promise<void> {
  const updatedAt = Date.now();
  if (existing) {
    await ctx.db.patch("personalResourceBooks", existing._id, {
      resources,
      updatedAt,
    });
    return;
  }

  await ctx.db.insert("personalResourceBooks", {
    ownerId,
    resources,
    updatedAt,
  });
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireAllowedUser(ctx);
    const book = await ctx.db
      .query("personalResourceBooks")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .unique();
    return book?.resources ?? [];
  },
});

export const add = mutation({
  args: {
    title: v.string(),
    url: v.string(),
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);
    const book = await getBookByOwner(ctx, user._id);
    const current = book?.resources ?? [];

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

    await saveBookResources(ctx, user._id, book, [...current, resource]);
    return id;
  },
});

export const update = mutation({
  args: {
    resourceId: v.string(),
    title: v.string(),
    url: v.string(),
    category: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);
    const book = await getBookByOwner(ctx, user._id);
    const current = book?.resources ?? [];

    const index = current.findIndex((item) => item.id === args.resourceId);
    if (index === -1) {
      throw new ConvexError("El recurso personal no existe.");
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

    await saveBookResources(ctx, user._id, book, nextResources);
    return null;
  },
});

export const remove = mutation({
  args: {
    resourceId: v.string(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);
    const book = await getBookByOwner(ctx, user._id);
    const current = book?.resources ?? [];

    const nextResources = current.filter((item) => item.id !== args.resourceId);
    if (nextResources.length === current.length) {
      throw new ConvexError("El recurso personal no existe.");
    }

    await saveBookResources(ctx, user._id, book, nextResources);
    return null;
  },
});

export const importJson = mutation({
  args: {
    mode: v.union(v.literal("merge"), v.literal("replace")),
    items: v.array(resourceInputValidator),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAllowedUser(ctx);
    const book = await getBookByOwner(ctx, user._id);
    const current = book?.resources ?? [];

    const nextResources = mergeOrReplaceResources(
      current,
      args.mode,
      args.items,
      LIMIT_ERROR_MESSAGE,
    );

    await saveBookResources(ctx, user._id, book, nextResources);
    return { count: nextResources.length };
  },
});
