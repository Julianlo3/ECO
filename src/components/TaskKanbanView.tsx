"use client";

import { Calendar, Pencil, Plus, Trash2 } from "lucide-react";
import type { Id } from "../../convex/_generated/dataModel";
import { TaskPeopleBadges } from "@/components/TaskPeopleBadges";
import {
  TaskRescheduleButton,
  TaskScheduleBadge,
} from "@/components/TaskScheduleControls";
import { TaskKanbanMoveButtons } from "@/components/TaskStatusButtons";
import {
  formatDueDate,
  isDueDateOverdue,
  TASK_PRIORITY_BADGE_CLASSES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_DOT_CLASSES,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
  type TaskItem,
  type TaskStatus,
} from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface TaskKanbanViewProps {
  tasks: TaskItem[];
  busyTaskId: Id<"tasks"> | null;
  onStatusChange: (taskId: Id<"tasks">, status: TaskStatus) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (task: TaskItem) => void;
  onCreateInStatus: (status: TaskStatus) => void;
  onReschedule: (taskId: Id<"tasks">, scheduledDate: string) => void;
}

export function TaskKanbanView({
  tasks,
  busyTaskId,
  onStatusChange,
  onEditTask,
  onDeleteTask,
  onCreateInStatus,
  onReschedule,
}: TaskKanbanViewProps) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {TASK_STATUS_ORDER.map((columnStatus) => {
        const columnTasks = tasks.filter(
          (task) => task.status === columnStatus,
        );

        return (
          <section
            key={columnStatus}
            aria-label={`Columna ${TASK_STATUS_LABELS[columnStatus]}`}
            className="flex flex-col gap-3 rounded-xl border bg-muted/35 p-3"
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-2.5 w-2.5 rounded-full",
                    TASK_STATUS_DOT_CLASSES[columnStatus],
                  )}
                />
                <h2 className="text-sm font-semibold">
                  {TASK_STATUS_LABELS[columnStatus]}
                </h2>
                <Badge variant="secondary">{columnTasks.length}</Badge>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Agregar tarea en ${TASK_STATUS_LABELS[columnStatus]}`}
                onClick={() => onCreateInStatus(columnStatus)}
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>

            {columnTasks.length === 0 ? (
              <div className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-background/60 p-4 text-center">
                <p className="text-xs text-muted-foreground">
                  Sin tareas en {TASK_STATUS_LABELS[columnStatus].toLowerCase()}.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => onCreateInStatus(columnStatus)}
                >
                  <Plus className="h-3 w-3" />
                  Agregar
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {columnTasks.map((task) => {
                  const isBusy = busyTaskId === task._id;
                  const overdue = isDueDateOverdue(task.dueDate, task.status);

                  return (
                    <Card key={task._id} size="sm" className="shadow-xs">
                      <CardContent className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className={cn(
                              "text-sm leading-snug font-medium",
                              task.status === "done" &&
                                "text-muted-foreground line-through",
                            )}
                          >
                            {task.title}
                          </h3>

                          <div className="flex shrink-0 items-center gap-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Editar tarea ${task.title}`}
                              onClick={() => onEditTask(task)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon-xs"
                              aria-label={`Eliminar tarea ${task.title}`}
                              onClick={() => onDeleteTask(task)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>

                        {task.description ? (
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {task.description}
                          </p>
                        ) : null}

                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className={
                              TASK_PRIORITY_BADGE_CLASSES[task.priority]
                            }
                          >
                            {TASK_PRIORITY_LABELS[task.priority]}
                          </Badge>

                          <TaskPeopleBadges
                            assignee={task.assignee}
                            helpers={task.helpers}
                            compact
                          />

                          <TaskScheduleBadge
                            scheduledDate={task.scheduledDate}
                            status={task.status}
                          />

                          {task.dueDate !== undefined ? (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 text-xs",
                                overdue
                                  ? "font-medium text-destructive"
                                  : "text-muted-foreground",
                              )}
                            >
                              <Calendar className="h-3 w-3" />
                              {formatDueDate(task.dueDate)}
                            </span>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <TaskKanbanMoveButtons
                            status={task.status}
                            disabled={isBusy}
                            onMove={(nextStatus) =>
                              onStatusChange(task._id, nextStatus)
                            }
                          />
                          <TaskRescheduleButton
                            scheduledDate={task.scheduledDate}
                            status={task.status}
                            disabled={isBusy}
                            onReschedule={(nextIso) =>
                              onReschedule(task._id, nextIso)
                            }
                          />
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
  );
}
