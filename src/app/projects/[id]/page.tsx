import { Suspense } from "react";
import { ProjectTasksView } from "@/components/ProjectTasksView";

async function ProjectPageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectTasksView projectId={id} />;
}

export default function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-zinc-50 text-sm text-muted-foreground dark:bg-zinc-950">
          Cargando proyecto...
        </div>
      }
    >
      <ProjectPageContent params={params} />
    </Suspense>
  );
}
