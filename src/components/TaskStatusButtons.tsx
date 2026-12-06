"use client";

import { ArrowRight, CheckCircle2, Circle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  TASK_STATUS_BADGE_CLASSES,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
  type TaskStatus,
} from "@/components/eco-utils";

interface TaskStatusCycleButtonProps {
  status: TaskStatus;
  disabled?: boolean;
  onCycle: () => void;
}

export function TaskStatusCycleButton({
  status,
  disabled = false,
  onCycle,
}: TaskStatusCycleButtonProps) {
  const Icon =
    status === "done"
      ? CheckCircle2
      : status === "in_progress"
        ? Clock
        : Circle;

  return (
    <button
      type="button"
      onClick={onCycle}
      disabled={disabled}
      title={`Estado actual: ${TASK_STATUS_LABELS[status]}. Clic para avanzar`}
      aria-label={`Cambiar estado de ${TASK_STATUS_LABELS[status]}`}
      className={cn(
        "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50",
        status === "done"
          ? "text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
          : status === "in_progress"
            ? "text-sky-600 hover:bg-sky-500/10 dark:text-sky-400"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

interface TaskStatusPillsProps {
  status: TaskStatus;
  disabled?: boolean;
  onSelectStatus: (status: TaskStatus) => void;
}

export function TaskStatusPills({
  status,
  disabled = false,
  onSelectStatus,
}: TaskStatusPillsProps) {
  return (
    <div
      role="group"
      aria-label="Cambiar estado"
      className="inline-flex flex-wrap items-center gap-1"
    >
      {TASK_STATUS_ORDER.map((option) => {
        const active = option === status;
        return (
          <button
            key={option}
            type="button"
            disabled={disabled || active}
            onClick={() => onSelectStatus(option)}
            aria-pressed={active}
            className={cn(
              "rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors disabled:cursor-default",
              active
                ? TASK_STATUS_BADGE_CLASSES[option]
                : "border-border/80 bg-background text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50",
            )}
          >
            {TASK_STATUS_LABELS[option]}
          </button>
        );
      })}
    </div>
  );
}

interface TaskKanbanMoveButtonsProps {
  status: TaskStatus;
  disabled?: boolean;
  onMove: (status: TaskStatus) => void;
}

export function TaskKanbanMoveButtons({
  status,
  disabled = false,
  onMove,
}: TaskKanbanMoveButtonsProps) {
  const targets = TASK_STATUS_ORDER.filter((option) => option !== status);

  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1">
      {targets.map((target) => (
        <button
          key={target}
          type="button"
          disabled={disabled}
          onClick={() => onMove(target)}
          className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
        >
          <ArrowRight className="h-3 w-3" />
          {TASK_STATUS_LABELS[target]}
        </button>
      ))}
    </div>
  );
}
