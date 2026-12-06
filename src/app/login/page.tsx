"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useConvexAuth } from "convex/react";
import {
  useOauth,
  useSignInWithGoogle,
  type OauthFlowError,
} from "@convex-dev/auth/methods/google/react";
import { Loader2, LockKeyhole } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function describeFlowError(error: OauthFlowError): string {
  switch (error.error) {
    case "ACCESS_DENIED":
      return "Inicio de sesión cancelado o bloqueado por Google.";
    case "EXPIRED":
      return "La solicitud de inicio de sesión expiró. Intenta nuevamente.";
    case "INVALID_FLOW":
      return "La sesión OAuth no coincide con este navegador. Vuelve a intentarlo.";
    case "OTHER_ERROR":
      return "No se pudo completar el inicio de sesión con Google. Intenta otra vez.";
    default:
      error satisfies never;
      return "Error inesperado al iniciar sesión.";
  }
}

export default function LoginPage() {
  const router = useRouter();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const { signIn } = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace("/");
    }
  }, [isLoading, isAuthenticated, router]);

  async function handleGoogleSignIn() {
    setPending(true);
    setLocalError(null);
    try {
      const result = await signIn({
        redirectTo: `${window.location.origin}/login`,
      });
      if (result.status === "error") {
        setLocalError("No se pudo iniciar el flujo de Google OAuth.");
        setPending(false);
      }
    } catch {
      setLocalError("Error de conexión al iniciar sesión con Google.");
      setPending(false);
    }
  }

  const errorMessage = localError ?? (flowError ? describeFlowError(flowError) : null);

  return (
    <main className="min-h-screen flex items-center justify-center bg-zinc-50 p-4 dark:bg-zinc-950">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <LockKeyhole className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl">ECO</CardTitle>
          <CardDescription>
            Gestor de tareas colaborativo en tiempo real
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {errorMessage ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {errorMessage}
            </div>
          ) : null}

          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={handleGoogleSignIn}
            disabled={pending || isLoading || isAuthenticated}
          >
            {pending || isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            {pending ? "Conectando con Google..." : "Continuar con Google"}
          </Button>
        </CardContent>

        <CardFooter className="justify-center text-center text-xs text-muted-foreground">
          Acceso restringido únicamente a correos autorizados en la lista blanca.
        </CardFooter>
      </Card>
    </main>
  );
}
