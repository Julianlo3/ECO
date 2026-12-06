"use client";

import { useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Inbox,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { Id } from "../../convex/_generated/dataModel";
import { TaskPeopleBadges } from "@/components/TaskPeopleBadges";
import { TaskScheduleBadge } from "@/components/TaskScheduleControls";
import { TaskStatusCycleButton } from "@/components/TaskStatusButtons";
import {
  NEXT_TASK_STATUS,
  TASK_PRIORITY_BADGE_CLASSES,
  TASK_PRIORITY_LABELS,
  type TaskItem,
  type TaskStatus,
} from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  addDaysIso,
  formatScheduledDateEs,
  formatWeekRangeEs,
  getTodayIso,
  getWeekDays,
  getWeekStartIso,
} from "@/lib/weekDates";
import { cn } from "@/lib/utils";

interface TaskWeekViewProps {
  tasks: TaskItem[];
  busyTaskId: Id<"tasks"> | null;
  onStatusChange: (taskId: Id<"tasks">, status: TaskStatus) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (task: TaskItem) => void;
  onCreateForDate: (scheduledDate: string) => void;
  onReschedule: (taskId: Id<"tasks">, scheduledDate: string) => void;
}

export function TaskWeekView({
  tasks,
  busyTaskId,
  onStatusChange,
  onEditTask,
  onDeleteTask,
  onCreateForDate,
  onReschedule,
}: TaskWeekViewProps) {
  const [anchorIso, setAnchorIso] = useState<string>(() => getTodayIso());

  const todayIso = getTodayIso();
  const weekDays = getWeekDays(anchorIso);
  const weekStartIso = getWeekStartIso(anchorIso);
  const isCurrentWeek = weekStartIso === getWeekStartIso(todayIso);

  const tasksByDay = new Map<string, TaskItem[]>();
  for (const day of weekDays) {
    tasksByDay.set(day.iso, []);
  }
  for (const task of tasks) {
    if (task.scheduledDate && tasksByDay.has(task.scheduledDate)) {
      tasksByDay.get(task.scheduledDate)?.push(task);
    }
  }

  // Pendientes sin día, o con día anterior a hoy y fuera de la semana visible
  // (las atrasadas dentro de la semana visible ya aparecen en su columna).
  const backlogTasks = tasks.filter((task) => {
    if (task.status === "done") {
      return false;
    }
    if (!task.scheduledDate) {
      return true;
    }
    return task.scheduledDate < todayIso && task.scheduledDate < weekStartIso;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-semibold">
              {formatWeekRangeEs(anchorIso)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Plan semanal Lunes–Domingo
              {isCurrentWeek ? " · Esta semana" : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAnchorIso(addDaysIso(anchorIso, -7))}
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </Button>
          <Button
            type="button"
            variant={isCurrentWeek ? "secondary" : "outline"}
            size="sm"
            onClick={() => setAnchorIso(getTodayIso())}
          >
            Esta semana
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAnchorIso(addDaysIso(anchorIso, 7))}
          >
            Siguiente
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {weekDays.map((day) => {
          const dayTasks = tasksByDay.get(day.iso) ?? [];

          return (
            <section
              key={day.iso}
              aria-label={`${day.label} ${day.dayNumber}`}
              className={cn(
                "flex min-h-32 flex-col gap-2 rounded-xl border bg-muted/30 p-2.5",
                day.isToday && "border-primary/50 bg-primary/5 ring-1 ring-primary/30",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-baseline gap-1.5">
                  <h3
                    className={cn(
                      "text-sm font-semibold",
                      day.isToday && "text-primary",
                    )}
                  >
                    {day.shortLabel} {day.dayNumber}
                  </h3>
                  <span className="text-[11px] text-muted-foreground">
                    {day.monthShort}
                  </span>
                  {day.isToday ? (
                    <Badge className="h-4 px-1.5 text-[10px]">Hoy</Badge>
                  ) : null}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  aria-label={`Agregar tarea el ${day.label} ${day.dayNumber}`}
                  onClick={() => onCreateForDate(day.iso)}
                >
                  <Plus className="h-3 w-3" />
                  Tarea
                </Button>
              </div>

              {dayTasks.length === 0 ? (
                <p className="py-3 text-center text-[11px] text-muted-foreground">
                  Sin tareas
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {dayTasks.map((task) => {
                    const isBusy = busyTaskId === task._id;

                    return (
                      <Card key={task._id} size="sm" className="shadow-xs">
                        <CardContent className="space-y-1.5">
                          <div className="flex items-start gap-1.5">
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
                            <p
                              className={cn(
                                "min-w-0 flex-1 text-xs leading-snug font-medium break-words",
                                task.status === "done" &&
                                  "text-muted-foreground line-through",
                              )}
                            >
                              {task.title}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={cn(
                                "h-4 px-1.5 text-[10px]",
                                TASK_PRIORITY_BADGE_CLASSES[task.priority],
                              )}
                            >
                              {TASK_PRIORITY_LABELS[task.priority]}
                            </Badge>
                            <TaskScheduleBadge
                              scheduledDate={task.scheduledDate}
                              status={task.status}
                            />
                            <TaskPeopleBadges
                              assignee={task.assignee}
                              helpers={task.helpers}
                              compact
                            />
                          </div>

                          <div className="flex items-center justify-between gap-1 pt-0.5">
                            {task.status !== "done" ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                disabled={isBusy}
                                title="Pasar al día siguiente"
                                onClick={() =>
                                  onReschedule(
                                    task._id,
                                    addDaysIso(day.iso, 1),
                                  )
                                }
                              >
                                <ChevronsRight className="h-3 w-3" />
                                Día siguiente
                              </Button>
                            ) : (
                              <span />
                            )}

                            <div className="flex items-center gap-0.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Editar tarea ${task.title}`}
                                onClick={() => onEditTask(task)}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="icon-xs"
                                aria-label={`Eliminar tarea ${task.title}`}
                                onClick={() => onDeleteTask(task)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <section
        aria-label="Sin día asignado y días anteriores pendientes"
        className="rounded-xl border bg-card"
      >
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <Inbox className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold">
            Sin día asignado / Días anteriores pendientes
          </h3>
          <Badge variant="secondary">{backlogTasks.length}</Badge>
        </div>

        {backlogTasks.length === 0 ? (
          <p className="px-4 py-4 text-xs text-muted-foreground">
            No hay tareas pendientes sin día ni de días anteriores. ¡Todo
            planificado!
          </p>
        ) : (
          <div className="divide-y">
            {backlogTasks.map((task) => {
              const isBusy = busyTaskId === task._id;

              return (
                <div
                  key={task._id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{task.title}</span>
                      <Badge
                        variant="outline"
                        className={TASK_PRIORITY_BADGE_CLASSES[task.priority]}
                      >
                        {TASK_PRIORITY_LABELS[task.priority]}
                      </Badge>
                      {task.scheduledDate ? (
                        <TaskScheduleBadge
                          scheduledDate={task.scheduledDate}
                          status={task.status}
                        />
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          Sin día asignado
                        </span>
                      )}
                    </div>
                    {task.scheduledDate ? (
                      <p className="text-[11px] text-muted-foreground">
                        Estaba planificada para el{" "}
                        {formatScheduledDateEs(task.scheduledDate)}.
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={isBusy}
                      onClick={() => onReschedule(task._id, todayIso)}
                    >
                      Hoy
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={isBusy}
                      onClick={() =>
                        onReschedule(task._id, addDaysIso(todayIso, 1))
                      }
                    >
                      Mañana
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Editar tarea ${task.title}`}
                      onClick={() => onEditTask(task)}
                    >
                      <Pencil className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
