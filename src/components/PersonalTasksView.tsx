"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowUpRight,
  Calendar,
  FolderKanban,
  Link2,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { AccessGate } from "@/components/AccessGate";
import { AppShell } from "@/components/AppShell";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { PersonalResourcesSection } from "@/components/PersonalResourcesSection";
import {
  PersonalTaskFormDialog,
  type EditablePersonalTask,
} from "@/components/PersonalTaskFormDialog";
import {
  TaskStatusCycleButton,
  TaskStatusPills,
} from "@/components/TaskStatusButtons";
import {
  extractErrorMessage,
  formatDueDate,
  isDueDateOverdue,
  NEXT_TASK_STATUS,
  TASK_PRIORITY_BADGE_CLASSES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
  type TaskStatus,
} from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | TaskStatus;

function PersonalTasksContent() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const tasks = useQuery(
    api.personalTasks.list,
    statusFilter === "all" ? {} : { status: statusFilter },
  );
  const setStatus = useMutation(api.personalTasks.setStatus);
  const removePersonalTask = useMutation(api.personalTasks.remove);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<EditablePersonalTask | null>(
    null,
  );
  const [deletingTask, setDeletingTask] = useState<{
    _id: Id<"personalTasks">;
    title: string;
  } | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<Id<"personalTasks"> | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  function handleOpenCreate() {
    setEditingTask(null);
    setFormOpen(true);
  }

  function handleOpenEdit(task: EditablePersonalTask) {
    setEditingTask(task);
    setFormOpen(true);
  }

  async function handleStatusChange(
    taskId: Id<"personalTasks">,
    nextStatus: TaskStatus,
  ) {
    setActionError(null);
    setBusyTaskId(taskId);
    try {
      await setStatus({ id: taskId, status: nextStatus });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setBusyTaskId(null);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                Tareas Personales
              </h1>
              <Badge
                variant="outline"
                className="border-primary/25 bg-primary/5 text-primary"
              >
                <Lock className="h-3 w-3" />
                Privado — solo tú
              </Badge>
              {tasks !== undefined ? (
                <Badge variant="secondary">{tasks.length}</Badge>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">
              Tus tareas privadas en tiempo real. Puedes enlazarlas a un
              proyecto o tarea compartida sin hacerlas visibles al equipo.
            </p>
          </div>

          <Button onClick={handleOpenCreate} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Nueva tarea personal
          </Button>
        </div>

        <PersonalResourcesSection />

        <div
          role="group"
          aria-label="Filtrar tareas personales por estado"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              statusFilter === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            Todas
          </button>
          {TASK_STATUS_ORDER.map((statusOption) => {
            const active = statusFilter === statusOption;
            return (
              <button
                key={statusOption}
                type="button"
                onClick={() => setStatusFilter(statusOption)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {TASK_STATUS_LABELS[statusOption]}
              </button>
            );
          })}
        </div>

        {actionError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {actionError}
          </div>
        ) : null}

        <Card>
          <CardContent className="p-0">
            {tasks === undefined ? (
              <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Cargando tus tareas personales...</span>
              </div>
            ) : tasks.length === 0 ? (
              <div className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    {statusFilter === "all"
                      ? "Todavía no tienes tareas personales"
                      : `No hay tareas personales en estado "${TASK_STATUS_LABELS[statusFilter]}"`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Crea una tarea privada para organizar tus pendientes sin
                    exponerlos en proyectos compartidos.
                  </p>
                </div>
                <Button size="sm" onClick={handleOpenCreate}>
                  <Plus className="h-4 w-4" />
                  Nueva tarea personal
                </Button>
              </div>
            ) : (
              <div className="divide-y">
                {tasks.map((task) => {
                  const isBusy = busyTaskId === task._id;
                  const overdue = isDueDateOverdue(task.dueDate, task.status);
                  const hasBrokenRef =
                    (task.linkedTaskId !== undefined &&
                      task.linkedTask === null) ||
                    (task.linkedProjectId !== undefined &&
                      task.linkedProject === null);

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
                            void handleStatusChange(
                              task._id,
                              NEXT_TASK_STATUS[task.status],
                            )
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
                              className={
                                TASK_PRIORITY_BADGE_CLASSES[task.priority]
                              }
                            >
                              {TASK_PRIORITY_LABELS[task.priority]}
                            </Badge>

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

                            {hasBrokenRef ? (
                              <Badge
                                variant="outline"
                                className="text-muted-foreground"
                              >
                                Referencia eliminada
                              </Badge>
                            ) : task.linkedTask ? (
                              <Link
                                href={`/projects/${task.linkedTask.projectId}`}
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
                              >
                                <Link2 className="h-3 w-3 text-muted-foreground" />
                                {task.linkedProject
                                  ? `${task.linkedProject.name}: `
                                  : ""}
                                {task.linkedTask.title}
                                <ArrowUpRight className="h-3 w-3 text-muted-foreground" />
                              </Link>
                            ) : task.linkedProject ? (
                              <Link
                                href={`/projects/${task.linkedProject._id}`}
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
                              >
                                <FolderKanban className="h-3 w-3 text-muted-foreground" />
                                {task.linkedProject.name}
                                <ArrowUpRight className="h-3 w-3 text-muted-foreground" />
                              </Link>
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
                            void handleStatusChange(task._id, nextStatus)
                          }
                        />

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Editar tarea personal ${task.title}`}
                            onClick={() => handleOpenEdit(task)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon-sm"
                            aria-label={`Eliminar tarea personal ${task.title}`}
                            onClick={() =>
                              setDeletingTask({
                                _id: task._id,
                                title: task.title,
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <PersonalTaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        task={editingTask}
      />

      <ConfirmDeleteDialog
        open={Boolean(deletingTask)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingTask(null);
          }
        }}
        title="Eliminar tarea personal"
        description={
          <>
            ¿Seguro que deseas eliminar tu tarea personal{" "}
            <span className="font-medium text-foreground">
              {deletingTask?.title}
            </span>
            ? Esta acción no se puede deshacer.
          </>
        }
        confirmLabel="Eliminar tarea"
        onConfirm={async () => {
          if (deletingTask) {
            await removePersonalTask({ id: deletingTask._id });
          }
        }}
      />
    </AppShell>
  );
}

export function PersonalTasksView() {
  return (
    <AccessGate>
      <PersonalTasksContent />
    </AccessGate>
  );
}
