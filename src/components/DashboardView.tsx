"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowUpRight,
  Calendar,
  CheckSquare,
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
import { DashboardPersonalSection } from "@/components/DashboardPersonalSection";
import { DashboardPlanCard } from "@/components/DashboardPlanCard";
import {
  DeleteProjectDialog,
  type DeletableProject,
} from "@/components/DeleteProjectDialog";
import {
  ProjectFormDialog,
  type EditableProject,
} from "@/components/ProjectFormDialog";
import {
  TaskRescheduleButton,
  TaskScheduleBadge,
} from "@/components/TaskScheduleControls";
import {
  TaskStatusCycleButton,
  TaskStatusPills,
} from "@/components/TaskStatusButtons";
import { WorkScheduleCard } from "@/components/WorkScheduleCard";
import {
  extractErrorMessage,
  formatDueDate,
  isDueDateOverdue,
  NEXT_TASK_STATUS,
  TASK_PRIORITY_BADGE_CLASSES,
  TASK_PRIORITY_LABELS,
  type TaskStatus,
} from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

function DashboardContent() {
  const projects = useQuery(api.projects.list);
  const myTasks = useQuery(api.tasks.listMine);
  const setTaskStatus = useMutation(api.tasks.setStatus);
  const setTaskScheduledDate = useMutation(api.tasks.setScheduledDate);

  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<EditableProject | null>(
    null,
  );
  const [deletingProject, setDeletingProject] =
    useState<DeletableProject | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<Id<"tasks"> | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  function handleOpenCreateProject() {
    setEditingProject(null);
    setProjectDialogOpen(true);
  }

  function handleOpenEditProject(project: EditableProject) {
    setEditingProject(project);
    setProjectDialogOpen(true);
  }

  async function handleChangeTaskStatus(
    taskId: Id<"tasks">,
    nextStatus: TaskStatus,
  ) {
    setActionError(null);
    setUpdatingTaskId(taskId);
    try {
      await setTaskStatus({ id: taskId, status: nextStatus });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setUpdatingTaskId(null);
    }
  }

  async function handleRescheduleTask(
    taskId: Id<"tasks">,
    scheduledDate: string,
  ) {
    setActionError(null);
    setUpdatingTaskId(taskId);
    try {
      await setTaskScheduledDate({ id: taskId, scheduledDate });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setUpdatingTaskId(null);
    }
  }

  const pendingMyTasksCount =
    myTasks?.filter((task) => task.status !== "done").length ?? 0;

  return (
    <AppShell>
      <div className="space-y-8">
        <section aria-labelledby="dashboard-overview-heading" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1
                id="dashboard-overview-heading"
                className="text-xl font-semibold tracking-tight sm:text-2xl"
              >
                Dashboard ECO
              </h1>
              <p className="text-sm text-muted-foreground">
                Tu plan semanal, horario del equipo, proyectos compartidos y
                espacio privado en un solo lugar.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Link
                href="/personal"
                className={buttonVariants({
                  variant: "outline",
                  className: "w-full sm:w-auto",
                })}
              >
                <Lock className="h-4 w-4" />
                Ir a Tareas Personales
              </Link>
              <Button
                onClick={handleOpenCreateProject}
                className="w-full sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                Nuevo proyecto
              </Button>
            </div>
          </div>

          {actionError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {actionError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <DashboardPlanCard
                tasks={myTasks}
                busyTaskId={updatingTaskId}
                onStatusChange={(taskId, nextStatus) =>
                  void handleChangeTaskStatus(taskId, nextStatus)
                }
                onReschedule={(taskId, scheduledDate) =>
                  void handleRescheduleTask(taskId, scheduledDate)
                }
              />
            </div>

            <div className="lg:col-span-5">
              <WorkScheduleCard />
            </div>
          </div>
        </section>

        <Separator />

        <section aria-labelledby="projects-heading" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <FolderKanban className="h-5 w-5 text-primary" />
                <h2
                  id="projects-heading"
                  className="text-lg font-semibold tracking-tight sm:text-xl"
                >
                  Proyectos compartidos
                </h2>
                {projects !== undefined ? (
                  <Badge variant="secondary">{projects.length}</Badge>
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">
                Espacio colaborativo en tiempo real para todo el equipo
                autorizado.
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenCreateProject}
              className="w-full sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              Nuevo proyecto
            </Button>
          </div>

          {projects === undefined ? (
            <div className="flex items-center gap-2 rounded-xl border bg-card p-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Cargando proyectos...</span>
            </div>
          ) : projects.length === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FolderKanban className="h-5 w-5 text-muted-foreground" />
                  Todavía no hay proyectos
                </CardTitle>
                <CardDescription>
                  Crea el primer proyecto compartido para empezar a organizar
                  tareas en Lista, tablero Kanban o Semana.
                </CardDescription>
              </CardHeader>
              <CardFooter>
                <Button onClick={handleOpenCreateProject}>
                  <Plus className="h-4 w-4" />
                  Crear primer proyecto
                </Button>
              </CardFooter>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => {
                const progress =
                  project.totalTasks > 0
                    ? Math.round((project.doneTasks / project.totalTasks) * 100)
                    : 0;

                return (
                  <Card
                    key={project._id}
                    className="flex flex-col justify-between transition-shadow hover:shadow-sm"
                  >
                    <Link
                      href={`/projects/${project._id}`}
                      className="group flex flex-1 flex-col gap-3 rounded-t-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <CardHeader>
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="line-clamp-1 group-hover:text-primary group-hover:underline">
                            {project.name}
                          </CardTitle>
                          <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
                        </div>
                        <CardDescription className="line-clamp-2 min-h-10">
                          {project.description ??
                            "Sin descripción. Haz clic para ver y gestionar sus tareas."}
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="mt-auto space-y-2">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>
                            {project.doneTasks} / {project.totalTasks}{" "}
                            {project.totalTasks === 1 ? "tarea" : "tareas"}{" "}
                            completadas
                          </span>
                          <span className="font-medium text-foreground">
                            {progress}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        {project.resourceCount > 0 ? (
                          <div className="flex items-center gap-1 pt-0.5 text-xs text-muted-foreground">
                            <Link2 className="h-3 w-3" />
                            <span>
                              {project.resourceCount}{" "}
                              {project.resourceCount === 1
                                ? "recurso"
                                : "recursos"}
                            </span>
                          </div>
                        ) : null}
                      </CardContent>
                    </Link>

                    <CardFooter className="justify-between gap-2">
                      <Link
                        href={`/projects/${project._id}`}
                        className={buttonVariants({
                          variant: "ghost",
                          size: "sm",
                        })}
                      >
                        Abrir tareas
                      </Link>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Editar proyecto ${project.name}`}
                          onClick={() =>
                            handleOpenEditProject({
                              _id: project._id,
                              name: project.name,
                              description: project.description,
                            })
                          }
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon-sm"
                          aria-label={`Eliminar proyecto ${project.name}`}
                          onClick={() =>
                            setDeletingProject({
                              _id: project._id,
                              name: project.name,
                              totalTasks: project.totalTasks,
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="my-tasks-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <CheckSquare className="h-5 w-5 text-primary" />
                <h2
                  id="my-tasks-heading"
                  className="text-lg font-semibold tracking-tight sm:text-xl"
                >
                  Mis Tareas compartidas
                </h2>
                {myTasks !== undefined ? (
                  <Badge variant="secondary">
                    {pendingMyTasksCount} pendientes
                  </Badge>
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">
                Tareas donde participas como responsable o ayudante en todos los
                proyectos, con cambio de estado y reprogramación en 1 clic.
              </p>
            </div>
          </div>

          <Card>
            <CardContent className="p-0">
              {myTasks === undefined ? (
                <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Cargando tus tareas...</span>
                </div>
              ) : myTasks.length === 0 ? (
                <div className="p-6 text-sm text-muted-foreground">
                  No tienes tareas asignadas por el momento. Entra a un proyecto
                  para asignar o crear tareas.
                </div>
              ) : (
                <div className="divide-y">
                  {myTasks.map((task) => {
                    const isBusy = updatingTaskId === task._id;
                    const overdue = isDueDateOverdue(task.dueDate, task.status);

                    return (
                      <div
                        key={task._id}
                        className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <TaskStatusCycleButton
                            status={task.status}
                            disabled={isBusy}
                            onCycle={() =>
                              void handleChangeTaskStatus(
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

                              <Link
                                href={`/projects/${task.projectId}`}
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
                              >
                                <FolderKanban className="h-3 w-3 text-muted-foreground" />
                                {task.projectName}
                              </Link>

                              <Badge
                                variant="outline"
                                className={
                                  task.myRole === "responsible"
                                    ? "border-primary/25 bg-primary/5 text-primary"
                                    : "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/60 dark:text-violet-300"
                                }
                              >
                                {task.myRole === "responsible"
                                  ? "Responsable"
                                  : "Ayudante"}
                              </Badge>

                              <Badge
                                variant="outline"
                                className={
                                  TASK_PRIORITY_BADGE_CLASSES[task.priority]
                                }
                              >
                                {TASK_PRIORITY_LABELS[task.priority]}
                              </Badge>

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
                              <p className="line-clamp-1 text-xs text-muted-foreground">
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
                              void handleChangeTaskStatus(task._id, nextStatus)
                            }
                          />

                          <TaskRescheduleButton
                            scheduledDate={task.scheduledDate}
                            status={task.status}
                            disabled={isBusy}
                            onReschedule={(nextIso) =>
                              void handleRescheduleTask(task._id, nextIso)
                            }
                          />

                          <Link
                            href={`/projects/${task.projectId}`}
                            className={buttonVariants({
                              variant: "ghost",
                              size: "sm",
                            })}
                          >
                            Ver proyecto
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <Separator />

        <DashboardPersonalSection />
      </div>

      <ProjectFormDialog
        open={projectDialogOpen}
        onOpenChange={setProjectDialogOpen}
        project={editingProject}
      />

      <DeleteProjectDialog
        project={deletingProject}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingProject(null);
          }
        }}
      />
    </AppShell>
  );
}

export function DashboardView() {
  return (
    <AccessGate>
      <DashboardContent />
    </AccessGate>
  );
}
