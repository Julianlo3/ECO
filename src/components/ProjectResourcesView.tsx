"use client";

import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { ResourcesSection } from "@/components/ResourcesSection";
import {
  slugifyFilename,
  type ProjectResource,
} from "@/components/eco-utils";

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
  const addResource = useMutation(api.projects.addResource);
  const updateResource = useMutation(api.projects.updateResource);
  const removeResource = useMutation(api.projects.removeResource);
  const importResourcesJson = useMutation(api.projects.importResourcesJson);

  return (
    <ResourcesSection
      title="Recursos del proyecto"
      subtitle="Enlaces clave compartidos del proyecto, exportables e importables en .json."
      resources={resources}
      exportFilename={`${slugifyFilename(projectName)}-recursos.json`}
      emptyText="Todavía no hay recursos en este proyecto. Agrega enlaces clave o importa un .json."
      dialogDescription="Guarda enlaces clave del proyecto (repositorios, Figma, documentos o entornos) con validación segura http/https."
      onSaveResource={async (payload, existingResourceId) => {
        if (existingResourceId) {
          await updateResource({
            projectId,
            resourceId: existingResourceId,
            title: payload.title,
            url: payload.url,
            category: payload.category ?? null,
          });
        } else {
          await addResource({
            projectId,
            title: payload.title,
            url: payload.url,
            category: payload.category,
          });
        }
      }}
      onRemoveResource={async (resourceId) => {
        await removeResource({ projectId, resourceId });
      }}
      onImportResources={async (mode, items) => {
        return await importResourcesJson({ projectId, mode, items });
      }}
    />
  );
}
