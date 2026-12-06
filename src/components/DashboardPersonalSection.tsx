"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowUpRight,
  Calendar,
  ExternalLink,
  FolderKanban,
  Link2,
  Loader2,
  Lock,
  Plus,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { PersonalTaskFormDialog } from "@/components/PersonalTaskFormDialog";
import { TaskStatusCycleButton } from "@/components/TaskStatusButtons";
import {
  extractErrorMessage,
  formatDueDate,
  isDueDateOverdue,
  NEXT_TASK_STATUS,
  TASK_PRIORITY_BADGE_CLASSES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type TaskStatus,
} from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

const MAX_DASHBOARD_PERSONAL_TASKS = 8;
const MAX_DASHBOARD_PERSONAL_RESOURCES = 8;

export function DashboardPersonalSection() {
  const personalTasks = useQuery(api.personalTasks.list, {});
  const personalResources = useQuery(api.personalResources.list);
  const setPersonalStatus = useMutation(api.personalTasks.setStatus);

  const [formOpen, setFormOpen] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<Id<"personalTasks"> | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleCycleStatus(
    taskId: Id<"personalTasks">,
    nextStatus: TaskStatus,
  ) {
    setActionError(null);
    setBusyTaskId(taskId);
    try {
      await setPersonalStatus({ id: taskId, status: nextStatus });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setBusyTaskId(null);
    }
  }

  const pendingPersonalTasks =
    personalTasks?.filter((task) => task.status !== "done") ?? [];
  const orderedPersonalTasks = personalTasks
    ? [
        ...pendingPersonalTasks,
        ...personalTasks.filter((task) => task.status === "done"),
      ].slice(0, MAX_DASHBOARD_PERSONAL_TASKS)
    : [];

  const visibleResources =
    personalResources?.slice(0, MAX_DASHBOARD_PERSONAL_RESOURCES) ?? [];

  return (
    <section aria-labelledby="personal-space-heading" className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Lock className="h-5 w-5 text-primary" />
            <h2
              id="personal-space-heading"
              className="text-lg font-semibold tracking-tight sm:text-xl"
            >
              Espacio Personal
            </h2>
            <Badge
              variant="outline"
              className="border-primary/25 bg-primary/5 text-primary"
            >
              Privado — solo tú
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Tus tareas y enlaces privados. Nunca son visibles para otros
            miembros del equipo.
          </p>
        </div>

        <Link
          href="/personal"
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className: "w-full sm:w-auto",
          })}
        >
          Abrir /personal
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {actionError}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <CardTitle className="flex items-center gap-2 text-base">
                  Mis Tareas Personales
                  {personalTasks !== undefined ? (
                    <Badge variant="secondary">
                      {pendingPersonalTasks.length} pendientes
                    </Badge>
                  ) : null}
                </CardTitle>
                <CardDescription className="text-xs">
                  Cambia el estado en 1 clic o abre tu panel privado completo.
                </CardDescription>
              </div>

              <Button
                type="button"
                size="xs"
                onClick={() => setFormOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Nueva personal
              </Button>
            </div>
          </CardHeader>

          <CardContent className="pt-1">
            {personalTasks === undefined ? (
              <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Cargando tareas personales...</span>
              </div>
            ) : orderedPersonalTasks.length === 0 ? (
              <div className="rounded-lg border border-dashed p-4 text-center">
                <p className="text-xs text-muted-foreground">
                  No tienes tareas personales todavía.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="mt-2"
                  onClick={() => setFormOpen(true)}
                >
                  <Plus className="h-3 w-3" />
                  Crear primera tarea personal
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="divide-y rounded-lg border">
                  {orderedPersonalTasks.map((task) => {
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
                        className="flex items-start justify-between gap-2 p-2.5"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <TaskStatusCycleButton
                            status={task.status}
                            disabled={isBusy}
                            onCycle={() =>
                              void handleCycleStatus(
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
                              <Badge
                                variant="outline"
                                className={cn(
                                  "h-4.5 px-1.5 text-[10px]",
                                  TASK_PRIORITY_BADGE_CLASSES[task.priority],
                                )}
                              >
                                {TASK_PRIORITY_LABELS[task.priority]}
                              </Badge>
                              <span className="text-[11px] text-muted-foreground">
                                {TASK_STATUS_LABELS[task.status]}
                              </span>
                              {task.dueDate !== undefined ? (
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 text-[11px]",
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
                                  className="h-4.5 px-1.5 text-[10px] text-muted-foreground"
                                >
                                  Referencia eliminada
                                </Badge>
                              ) : task.linkedProject ? (
                                <Link
                                  href={`/projects/${task.linkedProject._id}`}
                                  className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:bg-muted"
                                >
                                  <FolderKanban className="h-2.5 w-2.5 text-muted-foreground" />
                                  {task.linkedProject.name}
                                </Link>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {personalTasks.length > MAX_DASHBOARD_PERSONAL_TASKS ? (
                  <div className="flex justify-end">
                    <Link
                      href="/personal"
                      className={buttonVariants({
                        variant: "ghost",
                        size: "xs",
                      })}
                    >
                      Ver todas ({personalTasks.length}) en /personal
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Link2 className="h-4 w-4 text-primary" />
                  Mis Recursos Personales
                  {personalResources !== undefined ? (
                    <Badge variant="secondary">
                      {personalResources.length}
                    </Badge>
                  ) : null}
                </CardTitle>
                <CardDescription className="text-xs">
                  Tus enlaces privados siempre a la mano.
                </CardDescription>
              </div>

              <Link
                href="/personal"
                className={buttonVariants({ variant: "outline", size: "xs" })}
              >
                Gestionar / .json
              </Link>
            </div>
          </CardHeader>

          <CardContent className="pt-1">
            {personalResources === undefined ? (
              <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Cargando recursos personales...</span>
              </div>
            ) : visibleResources.length === 0 ? (
              <div className="rounded-lg border border-dashed p-4 text-center">
                <p className="text-xs text-muted-foreground">
                  Aún no has guardado enlaces privados.
                </p>
                <Link
                  href="/personal"
                  className={buttonVariants({
                    variant: "outline",
                    size: "xs",
                    className: "mt-2",
                  })}
                >
                  Agregar o importar .json en /personal
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="divide-y rounded-lg border">
                  {visibleResources.map((resource) => (
                    <a
                      key={resource.id}
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 p-2.5 transition-colors hover:bg-muted/40"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-medium text-foreground">
                            {resource.title}
                          </span>
                          {resource.category ? (
                            <Badge
                              variant="secondary"
                              className="h-4 px-1.5 text-[10px]"
                            >
                              {resource.category}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {resource.url}
                        </p>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </a>
                  ))}
                </div>

                {personalResources.length > MAX_DASHBOARD_PERSONAL_RESOURCES ? (
                  <div className="flex justify-end">
                    <Link
                      href="/personal"
                      className={buttonVariants({
                        variant: "ghost",
                        size: "xs",
                      })}
                    >
                      Ver los {personalResources.length} recursos en /personal
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <PersonalTaskFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </section>
  );
}
