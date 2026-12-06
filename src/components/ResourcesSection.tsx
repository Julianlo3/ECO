"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import {
  ImportResourcesDialog,
  ResourceFormDialog,
  type ResourceImportMode,
  type ResourceInputPayload,
} from "@/components/ProjectResourceDialogs";
import { type ProjectResource } from "@/components/eco-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const MAX_RESOURCES = 50;

interface ResourcesSectionProps {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  resources: ProjectResource[];
  isLoading?: boolean;
  exportFilename: string;
  emptyText: string;
  dialogDescription?: string;
  onSaveResource: (
    payload: ResourceInputPayload,
    existingResourceId?: string,
  ) => Promise<void>;
  onRemoveResource: (resourceId: string) => Promise<void>;
  onImportResources: (
    mode: ResourceImportMode,
    items: ResourceInputPayload[],
  ) => Promise<{ count: number }>;
}

export function ResourcesSection({
  title,
  subtitle,
  badge,
  resources,
  isLoading = false,
  exportFilename,
  emptyText,
  dialogDescription,
  onSaveResource,
  onRemoveResource,
  onImportResources,
}: ResourcesSectionProps) {
  const [userExpanded, setUserExpanded] = useState<boolean | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingResource, setEditingResource] =
    useState<ProjectResource | null>(null);
  const [deletingResource, setDeletingResource] =
    useState<ProjectResource | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const isExpanded = userExpanded ?? resources.length > 0;
  const atLimit = resources.length >= MAX_RESOURCES;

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
    anchor.download = exportFilename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  return (
    <section
      aria-label={title}
      className="rounded-xl border bg-card text-card-foreground"
    >
      <div className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link2 className="h-4 w-4 shrink-0 text-primary" />
            <h2 className="text-sm font-semibold sm:text-base">
              {title} ({resources.length})
            </h2>
            {badge}
            <Badge variant="secondary" className="text-[11px]">
              {resources.length} / {MAX_RESOURCES}
            </Badge>
          </div>
          {subtitle ? (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={handleExportJson}
            disabled={resources.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            Exportar .json
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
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
            size="xs"
            onClick={handleOpenCreate}
            disabled={atLimit}
            title={
              atLimit ? `Límite de ${MAX_RESOURCES} recursos alcanzado` : undefined
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-expanded={isExpanded}
            onClick={() => setUserExpanded(!isExpanded)}
          >
            {isExpanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Colapsar
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Expandir
              </>
            )}
          </Button>
        </div>
      </div>

      {feedbackMessage ? (
        <div
          role="status"
          className="mx-4 mb-3 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedbackMessage}</span>
        </div>
      ) : null}

      {isExpanded ? (
        <div className="border-t">
          {isLoading ? (
            <div className="flex items-center gap-2 px-4 py-4 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Cargando recursos...</span>
            </div>
          ) : resources.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-2 px-4 py-3.5 sm:flex-row sm:items-center">
              <p className="text-xs text-muted-foreground">{emptyText}</p>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleOpenCreate}
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar primer recurso
              </Button>
            </div>
          ) : (
            <>
              <div className="hidden md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/35 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 font-medium">Título</th>
                      <th className="px-4 py-2 font-medium">Categoría</th>
                      <th className="px-4 py-2 font-medium">Enlace</th>
                      <th className="px-4 py-2 text-right font-medium">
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
                        <td className="px-4 py-2.5 text-sm font-medium">
                          {resource.title}
                        </td>
                        <td className="px-4 py-2.5">
                          {resource.category ? (
                            <Badge variant="secondary">
                              {resource.category}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </td>
                        <td className="max-w-xs px-4 py-2.5">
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
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Editar recurso ${resource.title}`}
                              onClick={() => handleOpenEdit(resource)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon-xs"
                              aria-label={`Eliminar recurso ${resource.title}`}
                              onClick={() => setDeletingResource(resource)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
                  <div key={resource.id} className="space-y-1.5 p-3.5">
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
                          size="icon-xs"
                          aria-label={`Editar recurso ${resource.title}`}
                          onClick={() => handleOpenEdit(resource)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon-xs"
                          aria-label={`Eliminar recurso ${resource.title}`}
                          onClick={() => setDeletingResource(resource)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
            </>
          )}
        </div>
      ) : null}

      <ResourceFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        resource={editingResource}
        descriptionText={dialogDescription}
        onSave={onSaveResource}
      />

      <ImportResourcesDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={onImportResources}
        onImported={(message) => {
          setUserExpanded(true);
          setFeedbackMessage(message);
        }}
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
            await onRemoveResource(deletingResource.id);
          }
        }}
      />
    </section>
  );
}
