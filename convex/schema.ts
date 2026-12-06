import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { resourceObjectValidator } from "./lib/resources";

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    image: v.optional(v.string()),
  }).index("by_email", ["email"]),

  allowedUsers: defineTable({
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("member")),
    addedAt: v.number(),
  }).index("by_email", ["email"]),

  projects: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    createdBy: v.id("users"),
    createdAt: v.number(),
    resources: v.optional(v.array(resourceObjectValidator)),
  }),

  projectMembers: defineTable({
    projectId: v.id("projects"),
    userId: v.id("users"),
    role: v.union(v.literal("owner"), v.literal("member")),
  })
    .index("by_project", ["projectId"])
    .index("by_user", ["userId"])
    .index("by_project_and_user", ["projectId", "userId"]),

  tasks: defineTable({
    projectId: v.id("projects"),
    title: v.string(),
    description: v.optional(v.string()),
    status: v.union(
      v.literal("todo"),
      v.literal("in_progress"),
      v.literal("done"),
    ),
    priority: v.union(
      v.literal("low"),
      v.literal("medium"),
      v.literal("high"),
    ),
    createdBy: v.id("users"),
    assignedTo: v.optional(v.id("users")),
    helperIds: v.optional(v.array(v.id("users"))),
    dueDate: v.optional(v.number()),
    scheduledDate: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_project", ["projectId"])
    .index("by_assignee", ["assignedTo"])
    .index("by_project_and_status", ["projectId", "status"])
    .index("by_project_and_scheduled", ["projectId", "scheduledDate"])
    .index("by_scheduled_date", ["scheduledDate"]),

  taskHelpers: defineTable({
    taskId: v.id("tasks"),
    userId: v.id("users"),
  })
    .index("by_task", ["taskId"])
    .index("by_user", ["userId"]),

  personalTasks: defineTable({
    ownerId: v.id("users"),
    title: v.string(),
    description: v.optional(v.string()),
    status: v.union(
      v.literal("todo"),
      v.literal("in_progress"),
      v.literal("done"),
    ),
    priority: v.union(
      v.literal("low"),
      v.literal("medium"),
      v.literal("high"),
    ),
    dueDate: v.optional(v.number()),
    linkedProjectId: v.optional(v.id("projects")),
    linkedTaskId: v.optional(v.id("tasks")),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_owner_and_status", ["ownerId", "status"]),

  personalResourceBooks: defineTable({
    ownerId: v.id("users"),
    resources: v.array(resourceObjectValidator),
    updatedAt: v.number(),
  }).index("by_owner", ["ownerId"]),

  workSchedules: defineTable({
    userId: v.id("users"),
    timezone: v.optional(v.string()),
    note: v.optional(v.string()),
    days: v.array(
      v.object({
        day: v.union(
          v.literal("mon"),
          v.literal("tue"),
          v.literal("wed"),
          v.literal("thu"),
          v.literal("fri"),
          v.literal("sat"),
          v.literal("sun"),
        ),
        enabled: v.boolean(),
        start: v.string(),
        end: v.string(),
      }),
    ),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),
});
