"use client";

import { useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Loader2 } from "lucide-react";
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
  getUserDisplayName,
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_ORDER,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
  toDateInputValue,
  type TaskItem,
  type TaskPriority,
  type TaskStatus,
  type TeamUserSummary,
} from "@/components/eco-utils";

const UNASSIGNED_VALUE = "unassigned";

const taskFormSchema = z.object({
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
  assignedTo: z.string(),
  dueDate: z.string(),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: Id<"projects">;
  teamMembers: TeamUserSummary[];
  task?: TaskItem | null;
  defaultStatus?: TaskStatus;
}

export function TaskFormDialog({
  open,
  onOpenChange,
  projectId,
  teamMembers,
  task,
  defaultStatus = "todo",
}: TaskFormDialogProps) {
  const createTask = useMutation(api.tasks.create);
  const updateTask = useMutation(api.tasks.update);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isEditing = Boolean(task);

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: "",
      description: "",
      status: defaultStatus,
      priority: "medium",
      assignedTo: UNASSIGNED_VALUE,
      dueDate: "",
    },
  });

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
        status: task?.status ?? defaultStatus,
        priority: task?.priority ?? "medium",
        assignedTo: task?.assignedTo ?? UNASSIGNED_VALUE,
        dueDate: toDateInputValue(task?.dueDate),
      });
    }
  }, [open, task, defaultStatus, form]);

  function resolveAssigneeLabel(value: string | null): string {
    if (!value || value === UNASSIGNED_VALUE) {
      return "Sin asignar";
    }
    const member = teamMembers.find((user) => user._id === value);
    if (member) {
      return getUserDisplayName(member);
    }
    if (task?.assignee && task.assignee._id === value) {
      return getUserDisplayName(task.assignee);
    }
    return "Sin asignar";
  }

  async function onSubmit(values: TaskFormValues) {
    setSubmitError(null);
    try {
      const trimmedDescription = values.description?.trim() ?? "";
      const parsedDueDate = fromDateInputValue(values.dueDate);
      const selectedAssignee =
        values.assignedTo && values.assignedTo !== UNASSIGNED_VALUE
          ? (values.assignedTo as Id<"users">)
          : undefined;

      if (task) {
        await updateTask({
          id: task._id,
          title: values.title,
          description: trimmedDescription ? trimmedDescription : null,
          status: values.status,
          priority: values.priority,
          assignedTo: selectedAssignee ?? null,
          dueDate: parsedDueDate ?? null,
        });
      } else {
        await createTask({
          projectId,
          title: values.title,
          description: trimmedDescription || undefined,
          status: values.status,
          priority: values.priority,
          assignedTo: selectedAssignee,
          dueDate: parsedDueDate,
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
          <DialogTitle>{isEditing ? "Editar tarea" : "Nueva tarea"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Los cambios se reflejarán al instante en todo el equipo."
              : "Agrega una tarea colaborativa con prioridad, responsable y fecha límite opcionales."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Título</Label>
            <Input
              id="task-title"
              placeholder="Ej. Configurar dominio personalizado"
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
            <Label htmlFor="task-description">Descripción (opcional)</Label>
            <Textarea
              id="task-description"
              placeholder="Detalles, enlaces o criterios de aceptación..."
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-status">Estado</Label>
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
                    <SelectTrigger id="task-status" className="w-full">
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
              <Label htmlFor="task-priority">Prioridad</Label>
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
                    <SelectTrigger id="task-priority" className="w-full">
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
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-assignee">Responsable (opcional)</Label>
              <Controller
                control={form.control}
                name="assignedTo"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value ?? UNASSIGNED_VALUE);
                    }}
                  >
                    <SelectTrigger id="task-assignee" className="w-full">
                      <SelectValue>{resolveAssigneeLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={UNASSIGNED_VALUE}>
                        Sin asignar
                      </SelectItem>
                      {teamMembers.map((member) => (
                        <SelectItem key={member._id} value={member._id}>
                          {getUserDisplayName(member)}
                          {member.name && member.email
                            ? ` (${member.email})`
                            : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-due-date">Fecha límite (opcional)</Label>
              <Input
                id="task-due-date"
                type="date"
                {...form.register("dueDate")}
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
              {isEditing ? "Guardar cambios" : "Crear tarea"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
