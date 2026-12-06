"use client";

import { useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FileJson, Loader2, Upload } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  extractErrorMessage,
  isValidHttpUrl,
  type ProjectResource,
} from "@/components/eco-utils";
import { cn } from "@/lib/utils";

const resourceFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "El título del recurso es obligatorio.")
    .max(120, "El título no puede superar los 120 caracteres."),
  url: z
    .string()
    .trim()
    .min(1, "La URL es obligatoria.")
    .refine(isValidHttpUrl, "La URL debe comenzar con http:// o https://."),
  category: z
    .string()
    .max(40, "La categoría no puede superar los 40 caracteres.")
    .optional(),
});

type ResourceFormValues = z.infer<typeof resourceFormSchema>;

interface ResourceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: Id<"projects">;
  resource?: ProjectResource | null;
}

export function ResourceFormDialog({
  open,
  onOpenChange,
  projectId,
  resource,
}: ResourceFormDialogProps) {
  const addResource = useMutation(api.projects.addResource);
  const updateResource = useMutation(api.projects.updateResource);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isEditing = Boolean(resource);

  const form = useForm<ResourceFormValues>({
    resolver: zodResolver(resourceFormSchema),
    defaultValues: {
      title: "",
      url: "",
      category: "",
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
        title: resource?.title ?? "",
        url: resource?.url ?? "",
        category: resource?.category ?? "",
      });
    }
  }, [open, resource, form]);

  async function onSubmit(values: ResourceFormValues) {
    setSubmitError(null);
    try {
      const trimmedCategory = values.category?.trim() ?? "";

      if (resource) {
        await updateResource({
          projectId,
          resourceId: resource.id,
          title: values.title,
          url: values.url,
          category: trimmedCategory ? trimmedCategory : null,
        });
      } else {
        await addResource({
          projectId,
          title: values.title,
          url: values.url,
          category: trimmedCategory || undefined,
        });
      }

      handleOpenChange(false);
    } catch (err) {
      setSubmitError(extractErrorMessage(err));
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar recurso" : "Agregar recurso importante"}
          </DialogTitle>
          <DialogDescription>
            Guarda enlaces clave del proyecto (repositorios, Figma, documentos o
            entornos) con validación segura http/https.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="resource-title">Título</Label>
            <Input
              id="resource-title"
              placeholder="Ej. Diseño en Figma"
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
            <Label htmlFor="resource-url">Enlace (URL)</Label>
            <Input
              id="resource-url"
              type="url"
              placeholder="https://..."
              aria-invalid={Boolean(form.formState.errors.url)}
              {...form.register("url")}
            />
            {form.formState.errors.url ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.url.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="resource-category">Categoría (opcional)</Label>
            <Input
              id="resource-category"
              placeholder="Ej. Diseño, Docs, Repo, Producción"
              aria-invalid={Boolean(form.formState.errors.category)}
              {...form.register("category")}
            />
            {form.formState.errors.category ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.category.message}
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
              {isEditing ? "Guardar cambios" : "Agregar recurso"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const importedResourceItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Cada recurso debe tener un título no vacío.")
    .max(120, "Cada título puede tener como máximo 120 caracteres."),
  url: z
    .string()
    .trim()
    .refine(
      isValidHttpUrl,
      "Cada URL debe comenzar estrictamente con http:// o https://.",
    ),
  category: z
    .string()
    .trim()
    .max(40, "Cada categoría puede tener como máximo 40 caracteres.")
    .optional(),
});

const importedResourcesArraySchema = z
  .array(importedResourceItemSchema)
  .min(1, "El JSON debe contener al menos un recurso.")
  .max(50, "No se pueden importar más de 50 recursos por proyecto.");

type ImportMode = "merge" | "replace";

interface ImportResourcesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: Id<"projects">;
  onImported: (message: string) => void;
}

export function ImportResourcesDialog({
  open,
  onOpenChange,
  projectId,
  onImported,
}: ImportResourcesDialogProps) {
  const importResourcesJson = useMutation(api.projects.importResourcesJson);

  const [rawJson, setRawJson] = useState("");
  const [mode, setMode] = useState<ImportMode>("merge");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setRawJson("");
      setMode("merge");
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      setRawJson(text);
    } catch {
      setError("No se pudo leer el archivo seleccionado.");
    } finally {
      event.target.value = "";
    }
  }

  async function handleImport(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(rawJson);
    } catch {
      setError("El contenido no es un JSON válido. Revisa comillas y llaves.");
      return;
    }

    const validation = importedResourcesArraySchema.safeParse(parsedRaw);
    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      setError(
        firstIssue?.message ??
          "El JSON debe ser un arreglo de objetos { title, url, category? }.",
      );
      return;
    }

    const normalizedItems = validation.data.map((item) => ({
      title: item.title,
      url: item.url,
      ...(item.category ? { category: item.category } : {}),
    }));

    setSubmitting(true);
    try {
      const result = await importResourcesJson({
        projectId,
        mode,
        items: normalizedItems,
      });
      handleOpenChange(false);
      onImported(
        mode === "replace"
          ? `Lista reemplazada correctamente (${result.count} recursos en total).`
          : `Importación combinada completada (${result.count} recursos en total).`,
      );
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileJson className="h-4 w-4 text-primary" />
            Importar recursos (.json)
          </DialogTitle>
          <DialogDescription>
            Carga un archivo <code>.json</code> exportado o pega un arreglo con
            formato{" "}
            <code>{`[{"title": "...", "url": "https://...", "category": "..."}]`}</code>
            .
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleImport} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="import-resources-file">
              Seleccionar archivo .json (opcional)
            </Label>
            <label
              htmlFor="import-resources-file"
              className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-input bg-muted/25 px-3 py-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
            >
              <Upload className="h-4 w-4" />
              Elegir archivo .json desde tu dispositivo
              <input
                id="import-resources-file"
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelect}
                className="sr-only"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="import-resources-json">Contenido JSON</Label>
            <Textarea
              id="import-resources-json"
              rows={6}
              value={rawJson}
              onChange={(event) => setRawJson(event.target.value)}
              placeholder={`[\n  {\n    "title": "Repositorio GitHub",\n    "url": "https://github.com/...",\n    "category": "Código"\n  }\n]`}
              className="font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Modo de importación</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode("merge")}
                aria-pressed={mode === "merge"}
                className={cn(
                  "rounded-lg border p-2.5 text-left transition-colors",
                  mode === "merge"
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/40",
                )}
              >
                <div className="text-xs font-semibold text-foreground">
                  Combinar (merge)
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Agrega enlaces nuevos sin duplicar URLs existentes.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode("replace")}
                aria-pressed={mode === "replace"}
                className={cn(
                  "rounded-lg border p-2.5 text-left transition-colors",
                  mode === "replace"
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/40",
                )}
              >
                <div className="text-xs font-semibold text-foreground">
                  Reemplazar (replace)
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Sustituye la tabla actual por los ítems del JSON.
                </p>
              </button>
            </div>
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
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={submitting || rawJson.trim().length === 0}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Importar recursos
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
