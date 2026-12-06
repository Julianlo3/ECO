"use client";

import { CalendarClock, CalendarPlus, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TaskStatus } from "@/components/eco-utils";
import {
  addDaysIso,
  formatScheduledDateEs,
  getTodayIso,
  isBeforeToday,
} from "@/lib/weekDates";
import { cn } from "@/lib/utils";

interface TaskScheduleBadgeProps {
  scheduledDate?: string;
  status: TaskStatus;
}

/** Badge del día asignado: destaca "Hoy" y marca días anteriores sin terminar. */
export function TaskScheduleBadge({
  scheduledDate,
  status,
}: TaskScheduleBadgeProps) {
  if (!scheduledDate) {
    return null;
  }

  const isToday = scheduledDate === getTodayIso();
  const isLate = status !== "done" && isBeforeToday(scheduledDate);

  return (
    <span
      title={
        isLate
          ? "Día asignado anterior sin terminar"
          : "Día asignado en el plan semanal"
      }
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        isLate
          ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300"
          : isToday
            ? "border-primary/30 bg-primary/10 text-primary"
            : "border-border bg-muted/60 text-muted-foreground",
      )}
    >
      <CalendarClock className="h-3 w-3 shrink-0" />
      {isToday ? "Hoy" : formatScheduledDateEs(scheduledDate)}
      {isLate ? <span className="font-semibold">· Atrasada</span> : null}
    </span>
  );
}

interface TaskRescheduleButtonProps {
  scheduledDate?: string;
  status: TaskStatus;
  disabled?: boolean;
  size?: "xs" | "sm";
  onReschedule: (nextIso: string) => void;
}

/**
 * Acción de 1 clic: "Mover a mañana" (o "Pasar a hoy" si el día asignado ya pasó
 * o si todavía no tiene día). No se muestra en tareas terminadas.
 */
export function TaskRescheduleButton({
  scheduledDate,
  status,
  disabled = false,
  size = "xs",
  onReschedule,
}: TaskRescheduleButtonProps) {
  if (status === "done") {
    return null;
  }

  const todayIso = getTodayIso();
  const shouldMoveToToday =
    !scheduledDate || isBeforeToday(scheduledDate);
  const targetIso = shouldMoveToToday ? todayIso : addDaysIso(scheduledDate, 1);

  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      disabled={disabled}
      onClick={() => onReschedule(targetIso)}
      title={
        shouldMoveToToday
          ? "Asignar esta tarea para hoy"
          : `Mover al ${formatScheduledDateEs(targetIso)}`
      }
    >
      {shouldMoveToToday ? (
        <CalendarPlus className="h-3 w-3" />
      ) : (
        <ChevronsRight className="h-3 w-3" />
      )}
      {shouldMoveToToday ? "Pasar a hoy" : "Mover a mañana"}
    </Button>
  );
}
