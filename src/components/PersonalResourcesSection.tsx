"use client";

import { useMutation, useQuery } from "convex/react";
import { Lock } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { ResourcesSection } from "@/components/ResourcesSection";
import { Badge } from "@/components/ui/badge";

export function PersonalResourcesSection() {
  const resources = useQuery(api.personalResources.list);
  const addResource = useMutation(api.personalResources.add);
  const updateResource = useMutation(api.personalResources.update);
  const removeResource = useMutation(api.personalResources.remove);
  const importJson = useMutation(api.personalResources.importJson);

  return (
    <ResourcesSection
      title="Mis Recursos Personales"
      subtitle="Tus enlaces y referencias privadas en formato ligero .json (invisibles para el resto del equipo)."
      badge={
        <Badge
          variant="outline"
          className="border-primary/25 bg-primary/5 text-primary"
        >
          <Lock className="h-3 w-3" />
          Privados
        </Badge>
      }
      resources={resources ?? []}
      isLoading={resources === undefined}
      exportFilename="mis-recursos-personales.json"
      emptyText="Todavía no tienes recursos personales guardados."
      dialogDescription="Guarda tus propios enlaces o documentos privados con validación segura http/https."
      onSaveResource={async (payload, existingResourceId) => {
        if (existingResourceId) {
          await updateResource({
            resourceId: existingResourceId,
            title: payload.title,
            url: payload.url,
            category: payload.category ?? null,
          });
        } else {
          await addResource({
            title: payload.title,
            url: payload.url,
            category: payload.category,
          });
        }
      }}
      onRemoveResource={async (resourceId) => {
        await removeResource({ resourceId });
      }}
      onImportResources={async (mode, items) => {
        return await importJson({ mode, items });
      }}
    />
  );
}
