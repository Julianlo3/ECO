"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  FolderKanban,
  Loader2,
} from "lucide-react";
import type { Id } from "../../convex/_generated/dataModel";
import {
  TaskRescheduleButton,
  TaskScheduleBadge,
} from "@/components/TaskScheduleControls";
import { TaskStatusCycleButton } from "@/components/TaskStatusButtons";
import {
  NEXT_TASK_STATUS,
  TASK_PRIORITY_BADGE_CLASSES,
  TASK_PRIORITY_LABELS,
  type TaskPriority,
  type TaskStatus,
} from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  addDaysIso,
  formatWeekRangeEs,
  getTodayIso,
  getWeekStartIso,
} from "@/lib/weekDates";
import { cn } from "@/lib/utils";

export interface DashboardMineTask {
  _id: Id<"tasks">;
  projectId: Id<"projects">;
  projectName: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  scheduledDate?: string;
  dueDate?: number;
  myRole: "responsible" | "helper";
}

type PlanScope = "all" | "today" | "late";

interface DashboardPlanCardProps {
  tasks: DashboardMineTask[] | undefined;
  busyTaskId: Id<"tasks"> | null;
  onStatusChange: (taskId: Id<"tasks">, status: TaskStatus) => void;
  onReschedule: (taskId: Id<"tasks">, scheduledDate: string) => void;
}

export function DashboardPlanCard({
  tasks,
  busyTaskId,
  onStatusChange,
  onReschedule,
}: DashboardPlanCardProps) {
  const [scope, setScope] = useState<PlanScope>("all");

  const todayIso = getTodayIso();
  const weekStartIso = getWeekStartIso(todayIso);
  const weekEndIso = addDaysIso(weekStartIso, 6);

  const lateTasks = (tasks ?? []).filter(
    (task) =>
      Boolean(task.scheduledDate) &&
      (task.scheduledDate as string) < todayIso &&
      task.status !== "done",
  );

  const todayTasks = (tasks ?? []).filter(
    (task) => task.scheduledDate === todayIso,
  );

  const restOfWeekTasks = (tasks ?? [])
    .filter((task) => {
      if (!task.scheduledDate || task.scheduledDate === todayIso) {
        return false;
      }
      if (task.scheduledDate < todayIso && task.status !== "done") {
        return false;
      }
      return (
        task.scheduledDate >= weekStartIso && task.scheduledDate <= weekEndIso
      );
    })
    .sort((a, b) =>
      (a.scheduledDate ?? "").localeCompare(b.scheduledDate ?? ""),
    );

  const totalInPlan =
    lateTasks.length + todayTasks.length + restOfWeekTasks.length;

  const groups: Array<{
    key: string;
    label: string;
    items: DashboardMineTask[];
    tone: "amber" | "primary" | "muted";
  }> = [];

  if (scope === "all" || scope === "late") {
    if (lateTasks.length > 0) {
      groups.push({
        key: "late",
        label: "Atrasadas pendientes",
        items: lateTasks,
        tone: "amber",
      });
    }
  }
  if (scope === "all" || scope === "today") {
    if (todayTasks.length > 0) {
      groups.push({
        key: "today",
        label: "Hoy",
        items: todayTasks,
        tone: "primary",
      });
    }
  }
  if (scope === "all") {
    if (restOfWeekTasks.length > 0) {
      groups.push({
        key: "week",
        label: "Esta semana",
        items: restOfWeekTasks,
        tone: "muted",
      });
    }
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4 text-primary" />
              Mi Plan de Hoy y Esta Semana
              {tasks !== undefined ? (
                <Badge variant="secondary">{totalInPlan}</Badge>
              ) : null}
            </CardTitle>
            <CardDescription className="text-xs">
              Semana {formatWeekRangeEs(todayIso)} · tareas compartidas con día
              asignado.
            </CardDescription>
          </div>

          <div
            role="group"
            aria-label="Filtrar plan semanal"
            className="flex flex-wrap items-center gap-1"
          >
            <button
              type="button"
              onClick={() => setScope("all")}
              className={cn(
                "rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors",
                scope === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              Semana ({totalInPlan})
            </button>
            <button
              type="button"
              onClick={() => setScope("today")}
              className={cn(
                "rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors",
                scope === "today"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              Hoy ({todayTasks.length})
            </button>
            {lateTasks.length > 0 ? (
              <button
                type="button"
                onClick={() => setScope("late")}
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors",
                  scope === "late"
                    ? "border-amber-500 bg-amber-500 text-white"
                    : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300",
                )}
              >
                Atrasadas ({lateTasks.length})
              </button>
            ) : null}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 pt-1">
        {tasks === undefined ? (
          <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Cargando tu plan semanal...</span>
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-lg border border-dashed p-4 text-center">
            <p className="text-xs font-medium text-foreground">
              {scope === "today"
                ? "No tienes tareas programadas para hoy."
                : scope === "late"
                  ? "Sin tareas atrasadas pendientes."
                  : "No tienes tareas programadas para esta semana."}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Asigna un día desde cualquier proyecto o usa &ldquo;Pasar a
              hoy&rdquo; en tus tareas abajo.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {groups.map((group) => (
              <div key={group.key} className="space-y-1.5">
                <p
                  className={cn(
                    "text-[11px] font-semibold tracking-wide uppercase",
                    group.tone === "amber"
                      ? "text-amber-700 dark:text-amber-400"
                      : group.tone === "primary"
                        ? "text-primary"
                        : "text-muted-foreground",
                  )}
                >
                  {group.label} ({group.items.length})
                </p>

                <div className="divide-y rounded-lg border">
                  {group.items.map((task) => {
                    const isBusy = busyTaskId === task._id;

                    return (
                      <div
                        key={task._id}
                        className="flex flex-col gap-2 p-2.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <TaskStatusCycleButton
                            status={task.status}
                            disabled={isBusy}
                            onCycle={() =>
                              onStatusChange(
                                task._id,
                                NEXT_TASK_STATUS[task.status],
                              )
                            }
                          />

                          <div className="min-w-0 space-y-1">
                            <p
                              className={cn(
                                "text-sm leading-snug font-medium",
                                task.status === "done" &&
                                  "text-muted-foreground line-through",
                              )}
                            >
                              {task.title}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={`/projects/${task.projectId}`}
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:bg-muted"
                              >
                                <FolderKanban className="h-2.5 w-2.5 text-muted-foreground" />
                                {task.projectName}
                              </Link>

                              <TaskScheduleBadge
                                scheduledDate={task.scheduledDate}
                                status={task.status}
                              />

                              <Badge
                                variant="outline"
                                className={cn(
                                  "h-4.5 px-1.5 text-[10px]",
                                  TASK_PRIORITY_BADGE_CLASSES[task.priority],
                                )}
                              >
                                {TASK_PRIORITY_LABELS[task.priority]}
                              </Badge>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pl-8 sm:shrink-0 sm:pl-0">
                          <TaskRescheduleButton
                            scheduledDate={task.scheduledDate}
                            status={task.status}
                            disabled={isBusy}
                            onReschedule={(nextIso) =>
                              onReschedule(task._id, nextIso)
                            }
                          />

                          <Link
                            href={`/projects/${task.projectId}`}
                            aria-label={`Abrir proyecto ${task.projectName}`}
                            className={buttonVariants({
                              variant: "ghost",
                              size: "icon-xs",
                            })}
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
