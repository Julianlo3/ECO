"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import {
  Clock,
  Globe,
  Loader2,
  Pencil,
  Sparkles,
  Users,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import {
  extractErrorMessage,
  getUserDisplayName,
} from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type WorkDayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface WorkScheduleDay {
  day: WorkDayKey;
  enabled: boolean;
  start: string;
  end: string;
}

const WORK_DAYS_META: ReadonlyArray<{
  key: WorkDayKey;
  label: string;
  short: string;
}> = [
  { key: "mon", label: "Lunes", short: "Lun" },
  { key: "tue", label: "Martes", short: "Mar" },
  { key: "wed", label: "Miércoles", short: "Mié" },
  { key: "thu", label: "Jueves", short: "Jue" },
  { key: "fri", label: "Viernes", short: "Vie" },
  { key: "sat", label: "Sábado", short: "Sáb" },
  { key: "sun", label: "Domingo", short: "Dom" },
];

const JS_DAY_TO_KEY: readonly WorkDayKey[] = [
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
];

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function getTodayWorkDayKey(): WorkDayKey {
  return JS_DAY_TO_KEY[new Date().getDay()];
}

function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

function createWeekdayDefaultDays(): WorkScheduleDay[] {
  return WORK_DAYS_META.map(({ key }) => ({
    day: key,
    enabled: key !== "sat" && key !== "sun",
    start: "08:00",
    end: "17:00",
  }));
}

function normalizeDays(
  existing?: ReadonlyArray<WorkScheduleDay> | null,
): WorkScheduleDay[] {
  if (!existing || existing.length === 0) {
    return createWeekdayDefaultDays();
  }
  const byDay = new Map<WorkDayKey, WorkScheduleDay>();
  for (const item of existing) {
    byDay.set(item.day, item);
  }
  return WORK_DAYS_META.map(({ key }) => {
    const found = byDay.get(key);
    return (
      found ?? {
        day: key,
        enabled: false,
        start: "08:00",
        end: "17:00",
      }
    );
  });
}

const scheduleDaySchema = z
  .object({
    day: z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]),
    enabled: z.boolean(),
    start: z.string().regex(TIME_PATTERN, "Hora de inicio inválida (HH:MM)."),
    end: z.string().regex(TIME_PATTERN, "Hora de fin inválida (HH:MM)."),
  })
  .refine((value) => !value.enabled || value.start < value.end, {
    message: "La hora de inicio debe ser menor que la de fin.",
    path: ["end"],
  });

const workScheduleFormSchema = z.object({
  timezone: z.string().max(80, "Máximo 80 caracteres.").optional(),
  note: z.string().max(160, "Máximo 160 caracteres.").optional(),
  days: z.array(scheduleDaySchema).length(7),
});

type WorkScheduleFormValues = z.infer<typeof workScheduleFormSchema>;

interface WorkScheduleEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSchedule: {
    timezone: string | null;
    note: string | null;
    days: WorkScheduleDay[];
  } | null;
}

function WorkScheduleEditorDialog({
  open,
  onOpenChange,
  initialSchedule,
}: WorkScheduleEditorDialogProps) {
  const upsertMine = useMutation(api.workSchedules.upsertMine);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<WorkScheduleFormValues>({
    resolver: zodResolver(workScheduleFormSchema),
    defaultValues: {
      timezone: getBrowserTimezone(),
      note: "",
      days: createWeekdayDefaultDays(),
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
        timezone: initialSchedule?.timezone ?? getBrowserTimezone(),
        note: initialSchedule?.note ?? "",
        days: normalizeDays(initialSchedule?.days),
      });
    }
  }, [open, initialSchedule, form]);

  function applyStandardWeekdays() {
    form.setValue("days", createWeekdayDefaultDays(), {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  async function onSubmit(values: WorkScheduleFormValues) {
    setSubmitError(null);
    try {
      const trimmedTimezone = values.timezone?.trim() ?? "";
      const trimmedNote = values.note?.trim() ?? "";
      await upsertMine({
        timezone: trimmedTimezone ? trimmedTimezone : null,
        note: trimmedNote ? trimmedNote : null,
        days: values.days,
      });
      handleOpenChange(false);
    } catch (err) {
      setSubmitError(extractErrorMessage(err));
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar mi horario de trabajo</DialogTitle>
          <DialogDescription>
            Comparte tu disponibilidad semanal (Lun–Dom) para que el equipo sepa
            cuándo puedes colaborar.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/35 px-3 py-2">
            <span className="text-xs text-muted-foreground">
              Atajo rápido de jornada estándar:
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={applyStandardWeekdays}
            >
              <Sparkles className="h-3 w-3" />
              L–V 08:00–17:00
            </Button>
          </div>

          <div className="space-y-2">
            <Label>Disponibilidad por día</Label>
            <div className="divide-y rounded-lg border">
              {WORK_DAYS_META.map((meta, index) => {
                const dayError = form.formState.errors.days?.[index];
                return (
                  <div
                    key={meta.key}
                    className="flex flex-col gap-2 p-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <Controller
                      control={form.control}
                      name={`days.${index}.enabled`}
                      render={({ field }) => (
                        <div className="flex items-center justify-between gap-3 sm:w-36">
                          <label
                            htmlFor={`schedule-day-${meta.key}`}
                            className="flex cursor-pointer items-center gap-2 text-xs font-medium"
                          >
                            <input
                              id={`schedule-day-${meta.key}`}
                              type="checkbox"
                              checked={field.value}
                              onChange={(event) =>
                                field.onChange(event.target.checked)
                              }
                              className="h-4 w-4 rounded border-input accent-primary"
                            />
                            <span>{meta.label}</span>
                          </label>
                          {!field.value ? (
                            <span className="text-[11px] text-muted-foreground sm:hidden">
                              Libre
                            </span>
                          ) : null}
                        </div>
                      )}
                    />

                    <Controller
                      control={form.control}
                      name={`days.${index}.enabled`}
                      render={({ field: enabledField }) =>
                        enabledField.value ? (
                          <div className="flex flex-col gap-1 sm:items-end">
                            <div className="flex items-center gap-1.5">
                              <Input
                                type="time"
                                aria-label={`Inicio ${meta.label}`}
                                className="h-7 w-28 text-xs"
                                {...form.register(`days.${index}.start`)}
                              />
                              <span className="text-xs text-muted-foreground">
                                –
                              </span>
                              <Input
                                type="time"
                                aria-label={`Fin ${meta.label}`}
                                className="h-7 w-28 text-xs"
                                {...form.register(`days.${index}.end`)}
                              />
                            </div>
                            {dayError?.end?.message ||
                            dayError?.start?.message ? (
                              <p className="text-[11px] text-destructive">
                                {dayError.end?.message ??
                                  dayError.start?.message}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <span className="hidden text-xs text-muted-foreground sm:inline">
                            Libre
                          </span>
                        )
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="schedule-timezone">Zona horaria</Label>
              <Input
                id="schedule-timezone"
                placeholder="America/Bogota"
                {...form.register("timezone")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="schedule-note">Nota (opcional)</Label>
              <Input
                id="schedule-note"
                placeholder="Ej. Almuerzo 13:00–14:00"
                {...form.register("note")}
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
              Guardar horario
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function WorkScheduleCard() {
  const teamSchedules = useQuery(api.workSchedules.listTeamSchedules);
  const [editorOpen, setEditorOpen] = useState(false);

  const todayKey = getTodayWorkDayKey();
  const todayMeta =
    WORK_DAYS_META.find((item) => item.key === todayKey) ?? WORK_DAYS_META[0];

  const myEntry = teamSchedules?.find((entry) => entry.isMe) ?? null;
  const mySchedule = myEntry?.schedule ?? null;
  const myTodaySlot = mySchedule?.days.find((d) => d.day === todayKey) ?? null;

  const availableTodayCount =
    teamSchedules?.filter((entry) => {
      const slot = entry.schedule?.days.find((d) => d.day === todayKey);
      return Boolean(slot?.enabled);
    }).length ?? 0;

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-primary" />
              Horario de trabajo
            </CardTitle>
            <CardDescription className="text-xs">
              Hoy ({todayMeta.label}):{" "}
              {myTodaySlot ? (
                myTodaySlot.enabled ? (
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {myTodaySlot.start} – {myTodaySlot.end}
                  </span>
                ) : (
                  <span className="font-medium text-muted-foreground">
                    Libre
                  </span>
                )
              ) : (
                <span>Sin configurar</span>
              )}
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setEditorOpen(true)}
          >
            <Pencil className="h-3 w-3" />
            Editar mi horario
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex-1 pt-1">
        {teamSchedules === undefined ? (
          <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Cargando horarios...</span>
          </div>
        ) : (
          <Tabs defaultValue="mine" className="space-y-3">
            <TabsList className="w-full">
              <TabsTrigger value="mine" className="flex-1 text-xs">
                Mi semana
              </TabsTrigger>
              <TabsTrigger value="team" className="flex-1 text-xs">
                <Users className="h-3.5 w-3.5" />
                Equipo ({availableTodayCount}/{teamSchedules.length} hoy)
              </TabsTrigger>
            </TabsList>

            <TabsContent value="mine" className="space-y-2.5">
              {!mySchedule ? (
                <div className="rounded-lg border border-dashed p-3 text-center">
                  <p className="text-xs text-muted-foreground">
                    Aún no has configurado tu horario laboral.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="mt-2"
                    onClick={() => setEditorOpen(true)}
                  >
                    Configurar ahora
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {WORK_DAYS_META.map((meta) => {
                      const slot = mySchedule.days.find(
                        (d) => d.day === meta.key,
                      );
                      const isToday = meta.key === todayKey;

                      return (
                        <div
                          key={meta.key}
                          className={cn(
                            "flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs",
                            isToday
                              ? "border-primary/40 bg-primary/5"
                              : "border-border/70 bg-muted/20",
                          )}
                        >
                          <span
                            className={cn(
                              "font-medium",
                              isToday && "text-primary",
                            )}
                          >
                            {meta.short}
                            {isToday ? " · Hoy" : ""}
                          </span>
                          <span
                            className={cn(
                              slot?.enabled
                                ? "text-foreground"
                                : "text-muted-foreground",
                            )}
                          >
                            {slot?.enabled
                              ? `${slot.start}–${slot.end}`
                              : "Libre"}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {mySchedule.timezone || mySchedule.note ? (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      {mySchedule.timezone ? (
                        <span className="inline-flex items-center gap-1">
                          <Globe className="h-3 w-3" />
                          {mySchedule.timezone}
                        </span>
                      ) : null}
                      {mySchedule.note ? <span>{mySchedule.note}</span> : null}
                    </div>
                  ) : null}
                </>
              )}
            </TabsContent>

            <TabsContent value="team" className="space-y-2">
              {teamSchedules.length === 0 ? (
                <p className="py-3 text-xs text-muted-foreground">
                  No hay miembros del equipo registrados aún.
                </p>
              ) : (
                <div className="divide-y rounded-lg border">
                  {teamSchedules.map((entry) => {
                    const todaySlot = entry.schedule?.days.find(
                      (d) => d.day === todayKey,
                    );
                    const isAvailableToday = Boolean(todaySlot?.enabled);

                    return (
                      <div
                        key={entry.user._id}
                        className="flex flex-col gap-1.5 p-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={cn(
                                "h-2 w-2 shrink-0 rounded-full",
                                isAvailableToday
                                  ? "bg-emerald-500"
                                  : "bg-zinc-300 dark:bg-zinc-700",
                              )}
                            />
                            <span className="truncate text-xs font-medium">
                              {getUserDisplayName(entry.user)}
                            </span>
                            {entry.isMe ? (
                              <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                                Tú
                              </Badge>
                            ) : null}
                          </div>

                          {entry.schedule ? (
                            isAvailableToday && todaySlot ? (
                              <Badge
                                variant="outline"
                                className="h-5 border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300"
                              >
                                Hoy {todaySlot.start}–{todaySlot.end}
                              </Badge>
                            ) : (
                              <Badge
                                variant="secondary"
                                className="h-5 text-[11px]"
                              >
                                Libre hoy
                              </Badge>
                            )
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              Sin horario
                            </span>
                          )}
                        </div>

                        {entry.schedule ? (
                          <div className="flex flex-wrap gap-1">
                            {WORK_DAYS_META.map((meta) => {
                              const slot = entry.schedule?.days.find(
                                (d) => d.day === meta.key,
                              );
                              return (
                                <span
                                  key={meta.key}
                                  title={
                                    slot?.enabled
                                      ? `${meta.label}: ${slot.start}–${slot.end}`
                                      : `${meta.label}: Libre`
                                  }
                                  className={cn(
                                    "rounded px-1.5 py-0.5 text-[10px]",
                                    slot?.enabled
                                      ? meta.key === todayKey
                                        ? "bg-emerald-500/15 font-medium text-emerald-700 dark:text-emerald-300"
                                        : "bg-muted text-foreground"
                                      : "bg-muted/40 text-muted-foreground/60",
                                  )}
                                >
                                  {meta.short}
                                </span>
                              );
                            })}
                          </div>
                        ) : null}

                        {entry.schedule?.note ? (
                          <p className="text-[11px] text-muted-foreground">
                            {entry.schedule.note}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}
      </CardContent>

      <WorkScheduleEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        initialSchedule={mySchedule}
      />
    </Card>
  );
}
