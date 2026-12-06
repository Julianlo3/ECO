import { v } from "convex/values";
import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { env, internalMutation } from "./_generated/server";

function normalizeEmail(email: string | undefined): string | undefined {
  const trimmed = email?.trim().toLowerCase();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

export const createUser = internalMutation({
  args: {
    method: v.union(
      v.object({
        name: v.literal("google"),
        profile: vGoogleProfile,
      }),
    ),
  },
  returns: v.id("users"),
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.method.profile.email);
    return await ctx.db.insert("users", {
      name: args.method.profile.name,
      email,
      image: args.method.profile.picture,
    });
  },
});

export const onSignIn = internalMutation({
  args: {
    method: v.union(
      v.object({
        name: v.literal("google"),
        profile: vGoogleProfile,
      }),
    ),
    userId: v.id("users"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.method.profile.email);
    await ctx.db.patch("users", args.userId, {
      name: args.method.profile.name,
      email,
      image: args.method.profile.picture,
    });

    if (!email || args.method.profile.emailVerified !== true) {
      return null;
    }

    const adminEmail = normalizeEmail(env.ADMIN_EMAIL);
    const anyAllowed = await ctx.db.query("allowedUsers").take(1);
    const isSeedBootstrap =
      anyAllowed.length === 0 && (!adminEmail || email === adminEmail);
    const isConfiguredAdmin = Boolean(adminEmail && email === adminEmail);

    if (!isSeedBootstrap && !isConfiguredAdmin) {
      return null;
    }

    const existing = await ctx.db
      .query("allowedUsers")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();

    if (!existing) {
      await ctx.db.insert("allowedUsers", {
        email,
        role: "admin",
        addedAt: Date.now(),
      });
    } else if (existing.role !== "admin" && isConfiguredAdmin) {
      await ctx.db.patch("allowedUsers", existing._id, { role: "admin" });
    }

    return null;
  },
});
