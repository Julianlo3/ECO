import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  getAccessInfo,
  getSeedAdminEmail,
  normalizeEmail,
  requireAdmin,
} from "./lib/permissions";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const viewer = query({
  args: {},
  handler: async (ctx) => {
    const info = await getAccessInfo(ctx);
    if (info.status === "unauthenticated") {
      return { status: "unauthenticated" as const };
    }

    const userSummary = {
      _id: info.user._id,
      name: info.user.name ?? null,
      email: info.user.email ?? null,
      image: info.user.image ?? null,
    };

    if (info.status === "unauthorized") {
      return {
        status: "unauthorized" as const,
        user: userSummary,
      };
    }

    return {
      status: "allowed" as const,
      role: info.role,
      user: userSummary,
    };
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireAdmin(ctx);
    const entries = await ctx.db.query("allowedUsers").order("desc").take(100);
    const seedAdminEmail = getSeedAdminEmail();
    const currentEmail = user.email ? normalizeEmail(user.email) : undefined;

    return entries.map((entry) => ({
      _id: entry._id,
      email: entry.email,
      role: entry.role,
      addedAt: entry.addedAt,
      isSeedAdmin: Boolean(seedAdminEmail && entry.email === seedAdminEmail),
      isSelf: Boolean(currentEmail && entry.email === currentEmail),
    }));
  },
});

export const add = mutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("member")),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const email = normalizeEmail(args.email);

    if (!EMAIL_PATTERN.test(email)) {
      throw new ConvexError("Ingresa un correo electrónico válido.");
    }

    const existing = await ctx.db
      .query("allowedUsers")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();

    if (existing) {
      throw new ConvexError("Ese correo ya existe en la lista blanca.");
    }

    const id = await ctx.db.insert("allowedUsers", {
      email,
      role: args.role,
      addedAt: Date.now(),
    });

    return id;
  },
});

export const updateRole = mutation({
  args: {
    id: v.id("allowedUsers"),
    role: v.union(v.literal("admin"), v.literal("member")),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAdmin(ctx);
    const target = await ctx.db.get("allowedUsers", args.id);

    if (!target) {
      throw new ConvexError("El usuario no existe en la lista blanca.");
    }

    const seedAdminEmail = getSeedAdminEmail();
    const currentEmail = user.email ? normalizeEmail(user.email) : undefined;

    if (args.role !== "admin") {
      if (seedAdminEmail && target.email === seedAdminEmail) {
        throw new ConvexError(
          "No se puede quitar el rol admin al administrador principal.",
        );
      }

      if (currentEmail && target.email === currentEmail) {
        throw new ConvexError("No puedes degradar tu propio rol de admin.");
      }

      const entries = await ctx.db.query("allowedUsers").take(100);
      const adminCount = entries.filter((entry) => entry.role === "admin").length;
      if (target.role === "admin" && adminCount <= 1) {
        throw new ConvexError(
          "Debe existir al menos un administrador activo en la lista blanca.",
        );
      }
    }

    await ctx.db.patch("allowedUsers", args.id, { role: args.role });
    return null;
  },
});

export const remove = mutation({
  args: {
    id: v.id("allowedUsers"),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAdmin(ctx);
    const target = await ctx.db.get("allowedUsers", args.id);

    if (!target) {
      throw new ConvexError("El usuario no existe en la lista blanca.");
    }

    const seedAdminEmail = getSeedAdminEmail();
    const currentEmail = user.email ? normalizeEmail(user.email) : undefined;

    if (seedAdminEmail && target.email === seedAdminEmail) {
      throw new ConvexError(
        "No se puede eliminar al administrador principal configurado.",
      );
    }

    if (currentEmail && target.email === currentEmail) {
      throw new ConvexError("No puedes eliminarte a ti mismo de la lista blanca.");
    }

    if (target.role === "admin") {
      const entries = await ctx.db.query("allowedUsers").take(100);
      const adminCount = entries.filter((entry) => entry.role === "admin").length;
      if (adminCount <= 1) {
        throw new ConvexError(
          "No se puede eliminar al último administrador activo.",
        );
      }
    }

    await ctx.db.delete("allowedUsers", args.id);
    return null;
  },
});
