import { components, internal } from "./_generated/api";
import { env } from "./_generated/server";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { setupGoogle } from "@convex-dev/auth/methods/google/server";

function buildAllowedRedirectOrigins(): string[] {
  const raw = env.SITE_URL ?? "";
  const origins = raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter((origin) => origin.length > 0);

  if (!origins.includes("http://localhost:3000")) {
    origins.push("http://localhost:3000");
  }

  return Array.from(new Set(origins));
}

const auth = setupConvexAuth({
  component: components.auth,
  accessTokenTtlSeconds: 3600,
});
export const { signOut, refreshSession, isAuthenticated } = auth;

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(
  auth,
  {
    component: components.authGoogle,
    allowedRedirectOrigins: buildAllowedRedirectOrigins(),
  },
).attachUserCallbacks({
  createUser: internal.users.createUser,
  onSignIn: internal.users.onSignIn,
});
