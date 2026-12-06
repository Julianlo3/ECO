"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { Loader2, Trash2 } from "lucide-react";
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
import { extractErrorMessage } from "@/components/eco-utils";

export interface DeletableTask {
  _id: Id<"tasks">;
  title: string;
}

interface DeleteTaskDialogProps {
  task: DeletableTask | null;
  onOpenChange: (open: boolean) => void;
}

export function DeleteTaskDialog({
  task,
  onOpenChange,
}: DeleteTaskDialogProps) {
  const removeTask = useMutation(api.tasks.remove);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleConfirmDelete() {
    if (!task) {
      return;
    }
    setError(null);
    setDeleting(true);
    try {
      await removeTask({ id: task._id });
      handleOpenChange(false);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={Boolean(task)} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <Trash2 className="h-4 w-4" />
          </div>
          <DialogTitle>Eliminar tarea</DialogTitle>
          <DialogDescription>
            ¿Seguro que deseas eliminar la tarea{" "}
            <span className="font-medium text-foreground">{task?.title}</span>?
            Esta acción no se puede deshacer.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {error}
          </div>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={deleting}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={deleting}
          >
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Eliminar tarea
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
