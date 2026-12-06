"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Loader2, Lock } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  extractErrorMessage,
  fromDateInputValue,
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_ORDER,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
  toDateInputValue,
  type TaskPriority,
  type TaskStatus,
} from "@/components/eco-utils";

const NONE_VALUE = "none";

const personalTaskFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "El título de la tarea es obligatorio.")
    .max(140, "El título no puede superar los 140 caracteres."),
  description: z
    .string()
    .max(1000, "La descripción no puede superar los 1000 caracteres.")
    .optional(),
  status: z.enum(["todo", "in_progress", "done"]),
  priority: z.enum(["low", "medium", "high"]),
  dueDate: z.string(),
  linkedProjectId: z.string(),
  linkedTaskId: z.string(),
});

type PersonalTaskFormValues = z.infer<typeof personalTaskFormSchema>;

export interface EditablePersonalTask {
  _id: Id<"personalTasks">;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: number;
  linkedProjectId?: Id<"projects">;
  linkedTaskId?: Id<"tasks">;
  linkedProject: {
    _id: Id<"projects">;
    name: string;
  } | null;
  linkedTask: {
    _id: Id<"tasks">;
    projectId: Id<"projects">;
    title: string;
    status: TaskStatus;
  } | null;
}

interface PersonalTaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: EditablePersonalTask | null;
}

export function PersonalTaskFormDialog({
  open,
  onOpenChange,
  task,
}: PersonalTaskFormDialogProps) {
  const createPersonalTask = useMutation(api.personalTasks.create);
  const updatePersonalTask = useMutation(api.personalTasks.update);
  const projects = useQuery(api.projects.list, open ? {} : "skip");

  const [submitError, setSubmitError] = useState<string | null>(null);
  const isEditing = Boolean(task);

  const form = useForm<PersonalTaskFormValues>({
    resolver: zodResolver(personalTaskFormSchema),
    defaultValues: {
      title: "",
      description: "",
      status: "todo",
      priority: "medium",
      dueDate: "",
      linkedProjectId: NONE_VALUE,
      linkedTaskId: NONE_VALUE,
    },
  });

  const watchedProjectId = useWatch({
    control: form.control,
    name: "linkedProjectId",
  });

  const projectTasks = useQuery(
    api.tasks.listByProject,
    open && watchedProjectId && watchedProjectId !== NONE_VALUE
      ? { projectId: watchedProjectId as Id<"projects"> }
      : "skip",
  );

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setSubmitError(null);
    }
    onOpenChange(nextOpen);
  }

  useEffect(() => {
    if (open) {
      form.reset({
        title: task?.title ?? "",
        description: task?.description ?? "",
        status: task?.status ?? "todo",
        priority: task?.priority ?? "medium",
        dueDate: toDateInputValue(task?.dueDate),
        linkedProjectId: task?.linkedProject?._id ?? NONE_VALUE,
        linkedTaskId: task?.linkedTask?._id ?? NONE_VALUE,
      });
    }
  }, [open, task, form]);

  function resolveProjectLabel(value: string | null): string {
    if (!value || value === NONE_VALUE) {
      return "Sin proyecto";
    }
    const found = projects?.find((p) => p._id === value);
    if (found) {
      return found.name;
    }
    if (task?.linkedProject && task.linkedProject._id === value) {
      return task.linkedProject.name;
    }
    return "Sin proyecto";
  }

  function resolveTaskLabel(value: string | null): string {
    if (!value || value === NONE_VALUE) {
      return "Sin tarea específica";
    }
    const found = projectTasks?.find((t) => t._id === value);
    if (found) {
      return found.title;
    }
    if (task?.linkedTask && task.linkedTask._id === value) {
      return task.linkedTask.title;
    }
    return "Sin tarea específica";
  }

  async function onSubmit(values: PersonalTaskFormValues) {
    setSubmitError(null);
    try {
      const trimmedDescription = values.description?.trim() ?? "";
      const parsedDueDate = fromDateInputValue(values.dueDate);
      const selectedProjectId =
        values.linkedProjectId && values.linkedProjectId !== NONE_VALUE
          ? (values.linkedProjectId as Id<"projects">)
          : undefined;
      const selectedTaskId =
        selectedProjectId &&
        values.linkedTaskId &&
        values.linkedTaskId !== NONE_VALUE
          ? (values.linkedTaskId as Id<"tasks">)
          : undefined;

      if (task) {
        await updatePersonalTask({
          id: task._id,
          title: values.title,
          description: trimmedDescription ? trimmedDescription : null,
          status: values.status,
          priority: values.priority,
          dueDate: parsedDueDate ?? null,
          linkedProjectId: selectedProjectId ?? null,
          linkedTaskId: selectedTaskId ?? null,
        });
      } else {
        await createPersonalTask({
          title: values.title,
          description: trimmedDescription || undefined,
          status: values.status,
          priority: values.priority,
          dueDate: parsedDueDate,
          linkedProjectId: selectedProjectId,
          linkedTaskId: selectedTaskId,
        });
      }

      handleOpenChange(false);
    } catch (err) {
      setSubmitError(extractErrorMessage(err));
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar tarea personal" : "Nueva tarea personal"}
          </DialogTitle>
          <DialogDescription>
            Organiza tus pendientes privados con enlaces opcionales a proyectos
            o tareas compartidas.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 rounded-lg border border-border/80 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 shrink-0 text-foreground" />
          <span>
            Privada: solo tú puedes ver esta tarea; nunca aparece en proyectos
            compartidos.
          </span>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="personal-task-title">Título</Label>
            <Input
              id="personal-task-title"
              placeholder="Ej. Preparar notas antes de la reunión"
              autoFocus
              aria-invalid={Boolean(form.formState.errors.title)}
              {...form.register("title")}
            />
            {form.formState.errors.title ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.title.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="personal-task-description">
              Descripción (opcional)
            </Label>
            <Textarea
              id="personal-task-description"
              placeholder="Notas personales, recordatorios o contexto..."
              rows={3}
              aria-invalid={Boolean(form.formState.errors.description)}
              {...form.register("description")}
            />
            {form.formState.errors.description ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.description.message}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="personal-task-status">Estado</Label>
              <Controller
                control={form.control}
                name="status"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      if (
                        value === "todo" ||
                        value === "in_progress" ||
                        value === "done"
                      ) {
                        field.onChange(value);
                      }
                    }}
                  >
                    <SelectTrigger id="personal-task-status" className="w-full">
                      <SelectValue>
                        {(value: string | null) =>
                          value && value in TASK_STATUS_LABELS
                            ? TASK_STATUS_LABELS[value as TaskStatus]
                            : "Selecciona estado"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_STATUS_ORDER.map((statusOption) => (
                        <SelectItem key={statusOption} value={statusOption}>
                          {TASK_STATUS_LABELS[statusOption]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="personal-task-priority">Prioridad</Label>
              <Controller
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      if (
                        value === "low" ||
                        value === "medium" ||
                        value === "high"
                      ) {
                        field.onChange(value);
                      }
                    }}
                  >
                    <SelectTrigger
                      id="personal-task-priority"
                      className="w-full"
                    >
                      <SelectValue>
                        {(value: string | null) =>
                          value && value in TASK_PRIORITY_LABELS
                            ? TASK_PRIORITY_LABELS[value as TaskPriority]
                            : "Selecciona prioridad"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_PRIORITY_ORDER.map((priorityOption) => (
                        <SelectItem key={priorityOption} value={priorityOption}>
                          {TASK_PRIORITY_LABELS[priorityOption]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="personal-task-due-date">
                Fecha límite (opcional)
              </Label>
              <Input
                id="personal-task-due-date"
                type="date"
                {...form.register("dueDate")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="personal-task-project">
                Proyecto enlazado (opcional)
              </Label>
              <Controller
                control={form.control}
                name="linkedProjectId"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      const nextProject = value ?? NONE_VALUE;
                      if (nextProject !== field.value) {
                        form.setValue("linkedTaskId", NONE_VALUE, {
                          shouldDirty: true,
                        });
                      }
                      field.onChange(nextProject);
                    }}
                  >
                    <SelectTrigger
                      id="personal-task-project"
                      className="w-full"
                    >
                      <SelectValue>{resolveProjectLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE_VALUE}>Sin proyecto</SelectItem>
                      {projects?.map((project) => (
                        <SelectItem key={project._id} value={project._id}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="personal-task-linked-task">
                Tarea compartida enlazada (opcional)
              </Label>
              <Controller
                control={form.control}
                name="linkedTaskId"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    disabled={!watchedProjectId || watchedProjectId === NONE_VALUE}
                    onValueChange={(value) => {
                      field.onChange(value ?? NONE_VALUE);
                    }}
                  >
                    <SelectTrigger
                      id="personal-task-linked-task"
                      className="w-full"
                    >
                      <SelectValue>{resolveTaskLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE_VALUE}>
                        Sin tarea específica
                      </SelectItem>
                      {projectTasks?.map((projectTask) => (
                        <SelectItem
                          key={projectTask._id}
                          value={projectTask._id}
                        >
                          {projectTask.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {submitError}
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={form.formState.isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {isEditing ? "Guardar cambios" : "Crear tarea personal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
