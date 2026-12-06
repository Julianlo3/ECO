import { ConvexError } from "convex/values";
import type { Id } from "../../convex/_generated/dataModel";

export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

export interface TeamUserSummary {
  _id: Id<"users">;
  name: string | null;
  email: string | null;
  image?: string | null;
}

export interface ProjectSummary {
  _id: Id<"projects">;
  name: string;
  description?: string;
  createdBy: Id<"users">;
  createdAt: number;
  totalTasks: number;
  doneTasks: number;
  resourceCount?: number;
}

export interface ProjectResource {
  id: string;
  title: string;
  url: string;
  category?: string;
}

export interface TaskItem {
  _id: Id<"tasks">;
  projectId: Id<"projects">;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  createdBy: Id<"users">;
  assignedTo?: Id<"users">;
  helperIds?: Id<"users">[];
  dueDate?: number;
  scheduledDate?: string;
  updatedAt: number;
  assignee: TeamUserSummary | null;
  helpers?: TeamUserSummary[];
  creator: {
    _id: Id<"users">;
    name: string | null;
    email: string | null;
  } | null;
}

export const TASK_STATUS_ORDER: readonly TaskStatus[] = [
  "todo",
  "in_progress",
  "done",
];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "Por hacer",
  in_progress: "En progreso",
  done: "Hecho",
};

export const NEXT_TASK_STATUS: Record<TaskStatus, TaskStatus> = {
  todo: "in_progress",
  in_progress: "done",
  done: "todo",
};

export const TASK_STATUS_BADGE_CLASSES: Record<TaskStatus, string> = {
  todo: "border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300",
  in_progress:
    "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/60 dark:text-sky-300",
  done: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300",
};

export const TASK_STATUS_DOT_CLASSES: Record<TaskStatus, string> = {
  todo: "bg-zinc-400 dark:bg-zinc-500",
  in_progress: "bg-sky-500",
  done: "bg-emerald-500",
};

export const TASK_PRIORITY_ORDER: readonly TaskPriority[] = [
  "low",
  "medium",
  "high",
];

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
};

export const TASK_PRIORITY_BADGE_CLASSES: Record<TaskPriority, string> = {
  low: "border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300",
  medium:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300",
  high: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300",
};

export function extractErrorMessage(err: unknown): string {
  if (err instanceof ConvexError) {
    return typeof err.data === "string" ? err.data : "Operación no permitida.";
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "Ocurrió un error inesperado.";
}

export function getUserDisplayName(
  user?: { name?: string | null; email?: string | null } | null,
): string {
  if (!user) {
    return "Sin asignar";
  }
  const name = user.name?.trim();
  if (name) {
    return name;
  }
  const email = user.email?.trim();
  if (email) {
    return email;
  }
  return "Usuario";
}

export function toDateInputValue(dueDate?: number): string {
  if (dueDate === undefined) {
    return "";
  }
  const date = new Date(dueDate);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function fromDateInputValue(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return undefined;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Store at UTC noon so calendar date remains identical across all timezones.
  return Date.UTC(year, month - 1, day, 12, 0, 0);
}

export function formatDueDate(dueDate: number): string {
  const date = new Date(dueDate);
  const includeYear = date.getUTCFullYear() !== new Date().getFullYear();
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(date);
}

export function isDueDateOverdue(
  dueDate: number | undefined,
  status: TaskStatus,
): boolean {
  if (dueDate === undefined || status === "done") {
    return false;
  }
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return toDateInputValue(dueDate) < todayKey;
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function slugifyFilename(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "proyecto";
}
