import { ConvexError } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import type { Doc } from "../_generated/dataModel";
import { env, type MutationCtx, type QueryCtx } from "../_generated/server";

export type AccessRole = "admin" | "member";

export type AccessInfo =
  | { status: "unauthenticated" }
  | { status: "unauthorized"; user: Doc<"users"> }
  | {
      status: "allowed";
      user: Doc<"users">;
      role: AccessRole;
      allowedEntry: Doc<"allowedUsers"> | null;
    };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function getSeedAdminEmail(): string | undefined {
  const raw = env.ADMIN_EMAIL?.trim().toLowerCase();
  return raw && raw.length > 0 ? raw : undefined;
}

export async function getAccessInfo(
  ctx: QueryCtx | MutationCtx,
): Promise<AccessInfo> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) {
    return { status: "unauthenticated" };
  }

  const user = await ctx.db.get("users", userId);
  if (!user) {
    return { status: "unauthenticated" };
  }

  const email = user.email ? normalizeEmail(user.email) : undefined;
  if (!email) {
    return { status: "unauthorized", user };
  }

  const allowedEntry = await ctx.db
    .query("allowedUsers")
    .withIndex("by_email", (q) => q.eq("email", email))
    .unique();

  const seedAdminEmail = getSeedAdminEmail();
  const isSeedAdmin = Boolean(seedAdminEmail && email === seedAdminEmail);

  if (!allowedEntry && !isSeedAdmin) {
    return { status: "unauthorized", user };
  }

  const role: AccessRole = isSeedAdmin ? "admin" : allowedEntry!.role;
  return {
    status: "allowed",
    user,
    role,
    allowedEntry,
  };
}

export async function requireAllowedUser(
  ctx: QueryCtx | MutationCtx,
): Promise<{ user: Doc<"users">; role: AccessRole }> {
  const info = await getAccessInfo(ctx);
  if (info.status === "unauthenticated") {
    throw new ConvexError("UNAUTHENTICATED");
  }
  if (info.status === "unauthorized") {
    throw new ConvexError("UNAUTHORIZED");
  }
  return { user: info.user, role: info.role };
}

export async function requireAdmin(
  ctx: QueryCtx | MutationCtx,
): Promise<{ user: Doc<"users">; role: "admin" }> {
  const allowed = await requireAllowedUser(ctx);
  if (allowed.role !== "admin") {
    throw new ConvexError("FORBIDDEN");
  }
  return { user: allowed.user, role: "admin" };
}
