"use client";

import { Calendar, Pencil, Plus, Trash2 } from "lucide-react";
import type { Id } from "../../convex/_generated/dataModel";
import { TaskPeopleBadges } from "@/components/TaskPeopleBadges";
import {
  TaskRescheduleButton,
  TaskScheduleBadge,
} from "@/components/TaskScheduleControls";
import {
  TaskStatusCycleButton,
  TaskStatusPills,
} from "@/components/TaskStatusButtons";
import {
  formatDueDate,
  isDueDateOverdue,
  NEXT_TASK_STATUS,
  TASK_PRIORITY_BADGE_CLASSES,
  TASK_PRIORITY_LABELS,
  type TaskItem,
  type TaskStatus,
} from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface TaskListViewProps {
  tasks: TaskItem[];
  busyTaskId: Id<"tasks"> | null;
  onStatusChange: (taskId: Id<"tasks">, status: TaskStatus) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (task: TaskItem) => void;
  onCreateTask: () => void;
  onReschedule: (taskId: Id<"tasks">, scheduledDate: string) => void;
}

export function TaskListView({
  tasks,
  busyTaskId,
  onStatusChange,
  onEditTask,
  onDeleteTask,
  onCreateTask,
  onReschedule,
}: TaskListViewProps) {
  if (tasks.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-3 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium">
              No hay tareas para mostrar en esta vista
            </p>
            <p className="text-xs text-muted-foreground">
              Crea una tarea nueva o cambia el filtro de estado activo.
            </p>
          </div>
          <Button size="sm" onClick={onCreateTask}>
            <Plus className="h-4 w-4" />
            Nueva tarea
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y">
          {tasks.map((task) => {
            const isBusy = busyTaskId === task._id;
            const overdue = isDueDateOverdue(task.dueDate, task.status);

            return (
              <div
                key={task._id}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-muted/30 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <TaskStatusCycleButton
                    status={task.status}
                    disabled={isBusy}
                    onCycle={() =>
                      onStatusChange(task._id, NEXT_TASK_STATUS[task.status])
                    }
                  />

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "text-sm font-medium",
                          task.status === "done" &&
                            "text-muted-foreground line-through",
                        )}
                      >
                        {task.title}
                      </span>

                      <Badge
                        variant="outline"
                        className={TASK_PRIORITY_BADGE_CLASSES[task.priority]}
                      >
                        {TASK_PRIORITY_LABELS[task.priority]}
                      </Badge>

                      <TaskPeopleBadges
                        assignee={task.assignee}
                        helpers={task.helpers}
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

                    {task.description ? (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {task.description}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pl-9 lg:justify-end lg:pl-0">
                  <TaskStatusPills
                    status={task.status}
                    disabled={isBusy}
                    onSelectStatus={(nextStatus) =>
                      onStatusChange(task._id, nextStatus)
                    }
                  />

                  <TaskRescheduleButton
                    scheduledDate={task.scheduledDate}
                    status={task.status}
                    disabled={isBusy}
                    onReschedule={(nextIso) => onReschedule(task._id, nextIso)}
                  />

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Editar tarea ${task.title}`}
                      onClick={() => onEditTask(task)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon-sm"
                      aria-label={`Eliminar tarea ${task.title}`}
                      onClick={() => onDeleteTask(task)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
