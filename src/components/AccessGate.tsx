"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useConvexAuth, useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { Loader2, LogOut, ShieldAlert } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface AccessGateProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export function AccessGate({
  children,
  requireAdmin = false,
}: AccessGateProps) {
  const router = useRouter();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const { signOut } = useAuthActions();
  const [signingOut, setSigningOut] = useState(false);

  const viewer = useQuery(api.allowlist.viewer, isAuthenticated ? {} : "skip");

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    } else if (!isLoading && viewer?.status === "unauthenticated") {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, viewer, router]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/login");
    } finally {
      setSigningOut(false);
    }
  }

  if (isLoading || (isAuthenticated && viewer === undefined)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-4 dark:bg-zinc-950">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Verificando acceso...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !viewer || viewer.status === "unauthenticated") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-4 dark:bg-zinc-950">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Sesión requerida</CardTitle>
            <CardDescription>
              Redirigiendo a la pantalla de inicio de sesión...
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Link href="/login" className={buttonVariants({ className: "w-full" })}>
              Ir a iniciar sesión
            </Link>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (viewer.status === "unauthorized") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-4 dark:bg-zinc-950">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <CardTitle>Acceso no autorizado</CardTitle>
            <CardDescription>
              Acceso no autorizado — solicita acceso al administrador
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {viewer.user.email ? (
              <p>
                Tu cuenta{" "}
                <span className="font-medium text-foreground">
                  {viewer.user.email}
                </span>{" "}
                no está incluida en la lista blanca de ECO.
              </p>
            ) : (
              <p>
                Tu cuenta de Google no tiene un correo autorizado en la lista
                blanca de ECO.
              </p>
            )}
          </CardContent>
          <CardFooter>
            <Button
              variant="outline"
              className="w-full"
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
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (requireAdmin && viewer.role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-4 dark:bg-zinc-950">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Solo administradores</CardTitle>
            <CardDescription>
              No tienes permisos de administrador para gestionar la lista blanca.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Link
              href="/"
              className={buttonVariants({ variant: "outline", className: "w-full" })}
            >
              Volver al inicio
            </Link>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
