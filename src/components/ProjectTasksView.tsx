"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  CalendarDays,
  Columns3,
  FolderKanban,
  List,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { AccessGate } from "@/components/AccessGate";
import { AppShell } from "@/components/AppShell";
import { DeleteProjectDialog } from "@/components/DeleteProjectDialog";
import {
  DeleteTaskDialog,
  type DeletableTask,
} from "@/components/DeleteTaskDialog";
import { ProjectFormDialog } from "@/components/ProjectFormDialog";
import { ProjectResourcesView } from "@/components/ProjectResourcesView";
import { TaskFormDialog } from "@/components/TaskFormDialog";
import { TaskKanbanView } from "@/components/TaskKanbanView";
import { TaskListView } from "@/components/TaskListView";
import { TaskWeekView } from "@/components/TaskWeekView";
import {
  extractErrorMessage,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
  type TaskItem,
  type TaskStatus,
} from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type ViewMode = "list" | "kanban" | "week";
type ListStatusFilter = "all" | TaskStatus;

interface ProjectTasksContentProps {
  projectId: Id<"projects">;
}

function ProjectTasksContent({ projectId }: ProjectTasksContentProps) {
  const router = useRouter();

  const project = useQuery(api.projects.get, { id: projectId });
  const allProjects = useQuery(api.projects.list);
  const tasks = useQuery(api.tasks.listByProject, { projectId });
  const teamMembers = useQuery(api.users.listTeam);
  const setTaskStatus = useMutation(api.tasks.setStatus);
  const setTaskScheduledDate = useMutation(api.tasks.setScheduledDate);

  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [listFilter, setListFilter] = useState<ListStatusFilter>("all");
  const [busyTaskId, setBusyTaskId] = useState<Id<"tasks"> | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [defaultTaskStatus, setDefaultTaskStatus] =
    useState<TaskStatus>("todo");
  const [defaultScheduledDate, setDefaultScheduledDate] = useState<
    string | null
  >(null);
  const [deletingTask, setDeletingTask] = useState<DeletableTask | null>(null);

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);

  function resolveProjectOptionLabel(value: string | null): string {
    if (!value) {
      return "Cambiar proyecto";
    }
    const found = allProjects?.find((item) => item._id === value);
    if (found) {
      return found.name;
    }
    return project?.name ?? "Proyecto";
  }

  function handleSwitchProject(nextId: string | null) {
    if (!nextId || nextId === projectId) {
      return;
    }
    router.push(`/projects/${nextId}`);
  }

  function handleOpenCreateTask(
    status: TaskStatus = "todo",
    scheduledDate: string | null = null,
  ) {
    setEditingTask(null);
    setDefaultTaskStatus(status);
    setDefaultScheduledDate(scheduledDate);
    setTaskDialogOpen(true);
  }

  function handleOpenEditTask(task: TaskItem) {
    setEditingTask(task);
    setTaskDialogOpen(true);
  }

  async function handleStatusChange(
    taskId: Id<"tasks">,
    nextStatus: TaskStatus,
  ) {
    setActionError(null);
    setBusyTaskId(taskId);
    try {
      await setTaskStatus({ id: taskId, status: nextStatus });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleReschedule(
    taskId: Id<"tasks">,
    scheduledDate: string,
  ) {
    setActionError(null);
    setBusyTaskId(taskId);
    try {
      await setTaskScheduledDate({ id: taskId, scheduledDate });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setBusyTaskId(null);
    }
  }

  const resolvedTasks = tasks ?? [];
  const totalTasks = resolvedTasks.length;
  const doneTasks = resolvedTasks.filter((t) => t.status === "done").length;
  const projectResources = project?.resources ?? [];
  const filteredListTasks =
    listFilter === "all"
      ? resolvedTasks
      : resolvedTasks.filter((task) => task.status === listFilter);

  return (
    <AppShell currentProjectId={projectId}>
      {project === undefined ? (
        <div className="flex items-center gap-2 rounded-xl border bg-card p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Cargando proyecto y tareas...</span>
        </div>
      ) : project === null ? (
        <Card className="mx-auto max-w-lg">
          <CardHeader>
            <CardTitle>Proyecto no encontrado</CardTitle>
            <CardDescription>
              Es posible que este proyecto haya sido eliminado o que la URL no
              corresponda a un proyecto válido.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Link
              href="/"
              className={buttonVariants({ variant: "outline" })}
            >
              <ArrowLeft className="h-4 w-4" />
              Volver al Dashboard
            </Link>
          </CardFooter>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/"
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Dashboard
                </Link>

                {allProjects && allProjects.length > 0 ? (
                  <div className="flex items-center gap-1.5">
                    <FolderKanban className="h-4 w-4 text-muted-foreground" />
                    <Select
                      value={projectId}
                      onValueChange={handleSwitchProject}
                    >
                      <SelectTrigger
                        aria-label="Cambiar de proyecto en cabecera"
                        size="sm"
                        className="w-48 sm:w-56"
                      >
                        <SelectValue>{resolveProjectOptionLabel}</SelectValue>
                      </SelectTrigger>
                      <SelectContent align="start">
                        {allProjects.map((item) => (
                          <SelectItem key={item._id} value={item._id}>
                            {item.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditProjectOpen(true)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Editar proyecto
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteProjectOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleOpenCreateTask("todo")}
                >
                  <Plus className="h-4 w-4" />
                  Nueva tarea
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                    {project.name}
                  </h1>
                  <Badge variant="secondary">
                    {doneTasks} / {totalTasks} completadas
                  </Badge>
                </div>
                {project.description ? (
                  <p className="max-w-2xl text-sm text-muted-foreground">
                    {project.description}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <ProjectResourcesView
            projectId={project._id}
            projectName={project.name}
            resources={projectResources}
          />

          {actionError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {actionError}
            </div>
          ) : null}

          <Tabs
            value={viewMode}
            onValueChange={(value) => {
              if (
                value === "list" ||
                value === "kanban" ||
                value === "week"
              ) {
                setViewMode(value);
              }
            }}
            className="space-y-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <TabsList aria-label="Selector de vista de tareas">
                <TabsTrigger value="list">
                  <List className="h-4 w-4" />
                  Lista
                </TabsTrigger>
                <TabsTrigger value="kanban">
                  <Columns3 className="h-4 w-4" />
                  Kanban
                </TabsTrigger>
                <TabsTrigger value="week">
                  <CalendarDays className="h-4 w-4" />
                  Semana
                </TabsTrigger>
              </TabsList>

              {viewMode === "list" ? (
                <div
                  role="group"
                  aria-label="Filtrar por estado"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => setListFilter("all")}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                      listFilter === "all"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    Todas ({totalTasks})
                  </button>
                  {TASK_STATUS_ORDER.map((statusOption) => {
                    const count = resolvedTasks.filter(
                      (task) => task.status === statusOption,
                    ).length;
                    const active = listFilter === statusOption;

                    return (
                      <button
                        key={statusOption}
                        type="button"
                        onClick={() => setListFilter(statusOption)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        {TASK_STATUS_LABELS[statusOption]} ({count})
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <TabsContent value="list">
              {tasks === undefined ? (
                <div className="flex items-center gap-2 rounded-xl border bg-card p-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Cargando tareas del proyecto...</span>
                </div>
              ) : (
                <TaskListView
                  tasks={filteredListTasks}
                  busyTaskId={busyTaskId}
                  onStatusChange={(taskId, nextStatus) =>
                    void handleStatusChange(taskId, nextStatus)
                  }
                  onEditTask={handleOpenEditTask}
                  onDeleteTask={(task) =>
                    setDeletingTask({ _id: task._id, title: task.title })
                  }
                  onCreateTask={() => handleOpenCreateTask("todo")}
                  onReschedule={(taskId, scheduledDate) =>
                    void handleReschedule(taskId, scheduledDate)
                  }
                />
              )}
            </TabsContent>

            <TabsContent value="kanban">
              {tasks === undefined ? (
                <div className="flex items-center gap-2 rounded-xl border bg-card p-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Cargando tareas del proyecto...</span>
                </div>
              ) : (
                <TaskKanbanView
                  tasks={resolvedTasks}
                  busyTaskId={busyTaskId}
                  onStatusChange={(taskId, nextStatus) =>
                    void handleStatusChange(taskId, nextStatus)
                  }
                  onEditTask={handleOpenEditTask}
                  onDeleteTask={(task) =>
                    setDeletingTask({ _id: task._id, title: task.title })
                  }
                  onCreateInStatus={(status) => handleOpenCreateTask(status)}
                  onReschedule={(taskId, scheduledDate) =>
                    void handleReschedule(taskId, scheduledDate)
                  }
                />
              )}
            </TabsContent>

            <TabsContent value="week">
              {tasks === undefined ? (
                <div className="flex items-center gap-2 rounded-xl border bg-card p-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Cargando tareas del proyecto...</span>
                </div>
              ) : (
                <TaskWeekView
                  tasks={resolvedTasks}
                  busyTaskId={busyTaskId}
                  onStatusChange={(taskId, nextStatus) =>
                    void handleStatusChange(taskId, nextStatus)
                  }
                  onEditTask={handleOpenEditTask}
                  onDeleteTask={(task) =>
                    setDeletingTask({ _id: task._id, title: task.title })
                  }
                  onCreateForDate={(scheduledDate) =>
                    handleOpenCreateTask("todo", scheduledDate)
                  }
                  onReschedule={(taskId, scheduledDate) =>
                    void handleReschedule(taskId, scheduledDate)
                  }
                />
              )}
            </TabsContent>
          </Tabs>

          <TaskFormDialog
            open={taskDialogOpen}
            onOpenChange={setTaskDialogOpen}
            projectId={projectId}
            teamMembers={teamMembers ?? []}
            task={editingTask}
            defaultStatus={defaultTaskStatus}
            defaultScheduledDate={defaultScheduledDate}
          />

          <DeleteTaskDialog
            task={deletingTask}
            onOpenChange={(open) => {
              if (!open) {
                setDeletingTask(null);
              }
            }}
          />

          <ProjectFormDialog
            open={editProjectOpen}
            onOpenChange={setEditProjectOpen}
            project={{
              _id: project._id,
              name: project.name,
              description: project.description,
            }}
          />

          <DeleteProjectDialog
            project={
              deleteProjectOpen
                ? {
                    _id: project._id,
                    name: project.name,
                    totalTasks,
                  }
                : null
            }
            onOpenChange={setDeleteProjectOpen}
            onDeleted={() => router.replace("/")}
          />
        </div>
      )}
    </AppShell>
  );
}

interface ProjectTasksViewProps {
  projectId: string;
}

export function ProjectTasksView({ projectId }: ProjectTasksViewProps) {
  return (
    <AccessGate>
      <ProjectTasksContent projectId={projectId as Id<"projects">} />
    </AccessGate>
  );
}
