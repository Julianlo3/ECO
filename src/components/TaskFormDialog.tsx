"use client";

import { useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Check, Loader2, Users } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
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
import { cn } from "@/lib/utils";
import { addDaysIso, getTodayIso } from "@/lib/weekDates";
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
  helperIds: z.array(z.string()).max(20, "Máximo 20 ayudantes por tarea."),
  dueDate: z.string(),
  scheduledDate: z
    .string()
    .refine(
      (value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value),
      "Día asignado inválido.",
    ),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: Id<"projects">;
  teamMembers: TeamUserSummary[];
  task?: TaskItem | null;
  defaultStatus?: TaskStatus;
  defaultScheduledDate?: string | null;
}

export function TaskFormDialog({
  open,
  onOpenChange,
  projectId,
  teamMembers,
  task,
  defaultStatus = "todo",
  defaultScheduledDate = null,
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
      helperIds: [],
      dueDate: "",
      scheduledDate: "",
    },
  });

  const watchedAssignedTo = useWatch({
    control: form.control,
    name: "assignedTo",
  });

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setSubmitError(null);
    }
    onOpenChange(nextOpen);
  }

  useEffect(() => {
    if (open) {
      const initialAssignedTo = task?.assignedTo ?? UNASSIGNED_VALUE;
      const initialHelpers = (task?.helperIds ?? []).filter(
        (id) => id !== task?.assignedTo,
      );
      form.reset({
        title: task?.title ?? "",
        description: task?.description ?? "",
        status: task?.status ?? defaultStatus,
        priority: task?.priority ?? "medium",
        assignedTo: initialAssignedTo,
        helperIds: initialHelpers,
        dueDate: toDateInputValue(task?.dueDate),
        scheduledDate: task
          ? (task.scheduledDate ?? "")
          : (defaultScheduledDate ?? ""),
      });
    }
  }, [open, task, defaultStatus, defaultScheduledDate, form]);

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
      const cleanHelperIds = Array.from(
        new Set(
          values.helperIds.filter(
            (id) => Boolean(id) && id !== selectedAssignee,
          ),
        ),
      ) as Id<"users">[];

      if (task) {
        await updateTask({
          id: task._id,
          title: values.title,
          description: trimmedDescription ? trimmedDescription : null,
          status: values.status,
          priority: values.priority,
          assignedTo: selectedAssignee ?? null,
          helperIds: cleanHelperIds,
          dueDate: parsedDueDate ?? null,
          scheduledDate: values.scheduledDate || null,
        });
      } else {
        await createTask({
          projectId,
          title: values.title,
          description: trimmedDescription || undefined,
          status: values.status,
          priority: values.priority,
          assignedTo: selectedAssignee,
          helperIds: cleanHelperIds.length > 0 ? cleanHelperIds : undefined,
          dueDate: parsedDueDate,
          scheduledDate: values.scheduledDate || undefined,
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
              <Label htmlFor="task-assignee">
                Responsable principal (opcional)
              </Label>
              <Controller
                control={form.control}
                name="assignedTo"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      const nextAssignee = value ?? UNASSIGNED_VALUE;
                      field.onChange(nextAssignee);
                      if (nextAssignee !== UNASSIGNED_VALUE) {
                        const currentHelpers = form.getValues("helperIds");
                        if (currentHelpers.includes(nextAssignee)) {
                          form.setValue(
                            "helperIds",
                            currentHelpers.filter((id) => id !== nextAssignee),
                            { shouldDirty: true },
                          );
                        }
                      }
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

          <div className="space-y-1.5">
            <Label htmlFor="task-scheduled-date">
              Día asignado (plan semanal)
            </Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id="task-scheduled-date"
                type="date"
                className="w-full sm:w-44"
                {...form.register("scheduledDate")}
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    form.setValue("scheduledDate", getTodayIso(), {
                      shouldDirty: true,
                    })
                  }
                >
                  Hoy
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    form.setValue(
                      "scheduledDate",
                      addDaysIso(getTodayIso(), 1),
                      { shouldDirty: true },
                    )
                  }
                >
                  Mañana
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    form.setValue("scheduledDate", "", { shouldDirty: true })
                  }
                >
                  Sin día
                </Button>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Define en qué día de la semana planeas trabajar esta tarea. Es
              independiente de la fecha límite.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                Ayudantes (opcional)
              </Label>
              <Controller
                control={form.control}
                name="helperIds"
                render={({ field }) =>
                  field.value.length > 0 ? (
                    <Badge variant="secondary" className="text-[11px]">
                      {field.value.length}{" "}
                      {field.value.length === 1 ? "seleccionado" : "seleccionados"}
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Ninguno
                    </span>
                  )
                }
              />
            </div>

            {teamMembers.length === 0 ? (
              <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
                No hay miembros del equipo disponibles todavía.
              </p>
            ) : (
              <Controller
                control={form.control}
                name="helperIds"
                render={({ field }) => {
                  function toggleHelper(memberId: string) {
                    if (memberId === watchedAssignedTo) {
                      return;
                    }
                    const selected = field.value.includes(memberId);
                    if (selected) {
                      field.onChange(
                        field.value.filter((id) => id !== memberId),
                      );
                    } else if (field.value.length < 20) {
                      field.onChange([...field.value, memberId]);
                    }
                  }

                  return (
                    <div
                      role="group"
                      aria-label="Seleccionar ayudantes"
                      className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border p-2.5"
                    >
                      {teamMembers.map((member) => {
                        const isResponsible = member._id === watchedAssignedTo;
                        const isSelected =
                          !isResponsible && field.value.includes(member._id);

                        return (
                          <button
                            key={member._id}
                            type="button"
                            disabled={isResponsible}
                            aria-pressed={isSelected}
                            onClick={() => toggleHelper(member._id)}
                            title={
                              isResponsible
                                ? "Ya es el responsable principal"
                                : member.email ?? getUserDisplayName(member)
                            }
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                              isResponsible
                                ? "cursor-not-allowed border-border/60 bg-muted/50 text-muted-foreground opacity-60"
                                : isSelected
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border bg-background text-foreground hover:bg-muted",
                            )}
                          >
                            {isSelected ? (
                              <Check className="h-3 w-3 shrink-0" />
                            ) : null}
                            <span className="max-w-44 truncate">
                              {getUserDisplayName(member)}
                            </span>
                            {isResponsible ? (
                              <span className="text-[10px] opacity-80">
                                (Resp.)
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  );
                }}
              />
            )}
            {form.formState.errors.helperIds ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.helperIds.message}
              </p>
            ) : null}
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
