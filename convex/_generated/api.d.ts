/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as allowlist from "../allowlist.js";
import type * as auth from "../auth.js";
import type * as lib_permissions from "../lib/permissions.js";
import type * as lib_resources from "../lib/resources.js";
import type * as personalResources from "../personalResources.js";
import type * as personalTasks from "../personalTasks.js";
import type * as projects from "../projects.js";
import type * as tasks from "../tasks.js";
import type * as users from "../users.js";
import type * as workSchedules from "../workSchedules.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  allowlist: typeof allowlist;
  auth: typeof auth;
  "lib/permissions": typeof lib_permissions;
  "lib/resources": typeof lib_resources;
  personalResources: typeof personalResources;
  personalTasks: typeof personalTasks;
  projects: typeof projects;
  tasks: typeof tasks;
  users: typeof users;
  workSchedules: typeof workSchedules;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
};
