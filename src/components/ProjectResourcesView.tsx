"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Link2,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import {
  ImportResourcesDialog,
  ResourceFormDialog,
} from "@/components/ProjectResourceDialogs";
import {
  slugifyFilename,
  type ProjectResource,
} from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const MAX_PROJECT_RESOURCES = 50;

interface ProjectResourcesViewProps {
  projectId: Id<"projects">;
  projectName: string;
  resources: ProjectResource[];
}

export function ProjectResourcesView({
  projectId,
  projectName,
  resources,
}: ProjectResourcesViewProps) {
  const removeResource = useMutation(api.projects.removeResource);

  const [formOpen, setFormOpen] = useState(false);
  const [editingResource, setEditingResource] =
    useState<ProjectResource | null>(null);
  const [deletingResource, setDeletingResource] =
    useState<ProjectResource | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const atLimit = resources.length >= MAX_PROJECT_RESOURCES;

  function handleOpenCreate() {
    setFeedbackMessage(null);
    setEditingResource(null);
    setFormOpen(true);
  }

  function handleOpenEdit(resource: ProjectResource) {
    setFeedbackMessage(null);
    setEditingResource(resource);
    setFormOpen(true);
  }

  function handleExportJson() {
    setFeedbackMessage(null);
    const payload = resources.map((item) => ({
      title: item.title,
      url: item.url,
      ...(item.category ? { category: item.category } : {}),
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${slugifyFilename(projectName)}-recursos.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold">Recursos importantes</h2>
            <Badge variant="secondary">
              {resources.length} / {MAX_PROJECT_RESOURCES}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Tabla ligera de títulos y enlaces del proyecto, exportable e
            importable en formato <code>.json</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportJson}
            disabled={resources.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            Exportar .json
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setFeedbackMessage(null);
              setImportOpen(true);
            }}
          >
            <Upload className="h-3.5 w-3.5" />
            Importar .json
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleOpenCreate}
            disabled={atLimit}
            title={
              atLimit
                ? `Límite de ${MAX_PROJECT_RESOURCES} recursos alcanzado`
                : undefined
            }
          >
            <Plus className="h-4 w-4" />
            Agregar recurso
          </Button>
        </div>
      </div>

      {feedbackMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedbackMessage}</span>
        </div>
      ) : null}

      {resources.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Link2 className="h-4 w-4 text-muted-foreground" />
                Todavía no hay recursos registrados
              </p>
              <p className="text-xs text-muted-foreground">
                Agrega enlaces importantes o importa un archivo{" "}
                <code>.json</code> para compartirlos con el equipo.
              </p>
            </div>
            <Button size="sm" onClick={handleOpenCreate}>
              <Plus className="h-4 w-4" />
              Agregar recurso
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="hidden md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Título</th>
                    <th className="px-4 py-2.5 font-medium">Categoría</th>
                    <th className="px-4 py-2.5 font-medium">Enlace</th>
                    <th className="px-4 py-2.5 text-right font-medium">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {resources.map((resource) => (
                    <tr
                      key={resource.id}
                      className="transition-colors hover:bg-muted/25"
                    >
                      <td className="px-4 py-3 font-medium">
                        {resource.title}
                      </td>
                      <td className="px-4 py-3">
                        {resource.category ? (
                          <Badge variant="secondary">{resource.category}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                          title={resource.url}
                        >
                          <span className="truncate">{resource.url}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Editar recurso ${resource.title}`}
                            onClick={() => handleOpenEdit(resource)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon-sm"
                            aria-label={`Eliminar recurso ${resource.title}`}
                            onClick={() => setDeletingResource(resource)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y md:hidden">
              {resources.map((resource) => (
                <div key={resource.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium">{resource.title}</p>
                      {resource.category ? (
                        <Badge variant="secondary">{resource.category}</Badge>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Editar recurso ${resource.title}`}
                        onClick={() => handleOpenEdit(resource)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon-sm"
                        aria-label={`Eliminar recurso ${resource.title}`}
                        onClick={() => setDeletingResource(resource)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    <span className="truncate">{resource.url}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <ResourceFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        projectId={projectId}
        resource={editingResource}
      />

      <ImportResourcesDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        projectId={projectId}
        onImported={(message) => setFeedbackMessage(message)}
      />

      <ConfirmDeleteDialog
        open={Boolean(deletingResource)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingResource(null);
          }
        }}
        title="Eliminar recurso"
        description={
          <>
            ¿Seguro que deseas eliminar el recurso{" "}
            <span className="font-medium text-foreground">
              {deletingResource?.title}
            </span>
            ?
          </>
        }
        confirmLabel="Eliminar recurso"
        onConfirm={async () => {
          if (deletingResource) {
            await removeResource({
              projectId,
              resourceId: deletingResource.id,
            });
          }
        }}
      />
    </div>
  );
}
