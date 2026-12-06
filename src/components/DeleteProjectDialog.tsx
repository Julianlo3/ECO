"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { AlertTriangle, Loader2 } from "lucide-react";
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

export interface DeletableProject {
  _id: Id<"projects">;
  name: string;
  totalTasks?: number;
}

interface DeleteProjectDialogProps {
  project: DeletableProject | null;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export function DeleteProjectDialog({
  project,
  onOpenChange,
  onDeleted,
}: DeleteProjectDialogProps) {
  const removeProject = useMutation(api.projects.remove);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleConfirmDelete() {
    if (!project) {
      return;
    }
    setError(null);
    setDeleting(true);
    try {
      await removeProject({ id: project._id });
      handleOpenChange(false);
      onDeleted?.();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  const taskCount = project?.totalTasks;

  return (
    <Dialog open={Boolean(project)} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <DialogTitle>Eliminar proyecto</DialogTitle>
          <DialogDescription>
            ¿Seguro que deseas eliminar{" "}
            <span className="font-medium text-foreground">
              {project?.name}
            </span>
            ?
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-xs text-destructive">
          Esta acción eliminará el proyecto y{" "}
          <span className="font-semibold">
            todas sus tareas asociadas
            {typeof taskCount === "number"
              ? ` (${taskCount} ${taskCount === 1 ? "tarea" : "tareas"})`
              : ""}
          </span>{" "}
          de forma permanente. No se puede deshacer.
        </div>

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
            Eliminar proyecto y tareas
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
