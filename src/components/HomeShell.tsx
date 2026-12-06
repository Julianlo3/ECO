"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { CheckCircle2, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { AccessGate } from "@/components/AccessGate";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function HomeContent() {
  const router = useRouter();
  const { signOut } = useAuthActions();
  const viewer = useQuery(api.allowlist.viewer);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/login");
    } finally {
      setSigningOut(false);
    }
  }

  const allowedViewer = viewer?.status === "allowed" ? viewer : null;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="text-lg font-bold tracking-tight">ECO</span>
            {allowedViewer ? (
              <Badge
                variant={
                  allowedViewer.role === "admin" ? "default" : "secondary"
                }
              >
                {allowedViewer.role === "admin" ? "Admin" : "Miembro"}
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allowedViewer ? (
              <span className="text-xs text-muted-foreground sm:text-sm">
                {allowedViewer.user.name ?? allowedViewer.user.email}
              </span>
            ) : null}

            {allowedViewer?.role === "admin" ? (
              <Link
                href="/admin"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ShieldCheck className="h-4 w-4" />
                Lista Blanca
              </Link>
            ) : null}

            <Button
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              {signingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              Cerrar sesión
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              <CardTitle>Sesión verificada en ECO</CardTitle>
            </div>
            <CardDescription>
              Autenticación con Google y control de acceso por lista blanca
              activos en tiempo real.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            {allowedViewer ? (
              <p>
                Conectado como{" "}
                <span className="font-medium text-foreground">
                  {allowedViewer.user.email}
                </span>
                .
              </p>
            ) : null}
            <p>
              En la siguiente fase (Fase 3 y Fase 4) se habilitarán aquí los
              proyectos compartidos, el acceso rápido a &ldquo;Mis Tareas&rdquo;
              y el selector de vista Lista / Tablero Kanban.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export function HomeShell() {
  return (
    <AccessGate>
      <HomeContent />
    </AccessGate>
  );
}
