"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { ConvexError } from "convex/values";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowLeft, Loader2, LogOut, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const addAllowlistSchema = z.object({
  email: z.string().trim().email("Ingresa un correo electrónico válido."),
  role: z.enum(["member", "admin"]),
});

type AddAllowlistForm = z.infer<typeof addAllowlistSchema>;

function extractErrorMessage(err: unknown): string {
  if (err instanceof ConvexError) {
    return typeof err.data === "string" ? err.data : "Operación no permitida.";
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "Ocurrió un error inesperado.";
}

function AdminPanelContent() {
  const router = useRouter();
  const { signOut } = useAuthActions();
  const entries = useQuery(api.allowlist.list);
  const addAllowedUser = useMutation(api.allowlist.add);
  const updateAllowedRole = useMutation(api.allowlist.updateRole);
  const removeAllowedUser = useMutation(api.allowlist.remove);

  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<Id<"allowedUsers"> | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const form = useForm<AddAllowlistForm>({
    resolver: zodResolver(addAllowlistSchema),
    defaultValues: {
      email: "",
      role: "member",
    },
  });

  async function onSubmit(values: AddAllowlistForm) {
    setActionError(null);
    try {
      await addAllowedUser({
        email: values.email,
        role: values.role,
      });
      form.reset({ email: "", role: "member" });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    }
  }

  async function handleRoleChange(
    id: Id<"allowedUsers">,
    role: "admin" | "member",
  ) {
    setActionError(null);
    setBusyId(id);
    try {
      await updateAllowedRole({ id, role });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(id: Id<"allowedUsers">) {
    setActionError(null);
    setBusyId(id);
    try {
      await removeAllowedUser({ id });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/login");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <ArrowLeft className="h-4 w-4" />
              Inicio
            </Link>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <h1 className="text-base font-semibold sm:text-lg">
                Lista Blanca (Admin)
              </h1>
            </div>
          </div>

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
      </header>

      <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="h-4 w-4" />
              Autorizar correo de Google
            </CardTitle>
            <CardDescription>
              Agrega los correos permitidos para ingresar a ECO. Recuerda
              añadirlos también en Test Users de Google Cloud Console mientras la
              app esté en modo Testing.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex flex-col gap-4 sm:flex-row sm:items-end"
            >
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="allowlist-email">Correo electrónico</Label>
                <Input
                  id="allowlist-email"
                  type="email"
                  placeholder="companero@gmail.com"
                  {...form.register("email")}
                />
                {form.formState.errors.email ? (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.email.message}
                  </p>
                ) : null}
              </div>

              <div className="w-full space-y-1.5 sm:w-40">
                <Label htmlFor="allowlist-role">Rol</Label>
                <Controller
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        if (value === "admin" || value === "member") {
                          field.onChange(value);
                        }
                      }}
                    >
                      <SelectTrigger id="allowlist-role" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="member">Miembro</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <Button
                type="submit"
                disabled={form.formState.isSubmitting}
                className="w-full sm:w-auto"
              >
                {form.formState.isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                Agregar
              </Button>
            </form>

            {actionError ? (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {actionError}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Usuarios permitidos</CardTitle>
            <CardDescription>
              Cambios aplicados en tiempo real sobre todas las sesiones activas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {entries === undefined ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Cargando lista blanca...</span>
              </div>
            ) : entries.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                No hay correos registrados todavía en la lista blanca.
              </p>
            ) : (
              <div className="divide-y rounded-lg border">
                {entries.map((entry) => {
                  const locked = entry.isSeedAdmin || entry.isSelf;
                  const isBusy = busyId === entry._id;

                  return (
                    <div
                      key={entry._id}
                      className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {entry.email}
                          </span>
                          <Badge
                            variant={
                              entry.role === "admin" ? "default" : "secondary"
                            }
                          >
                            {entry.role === "admin" ? "Admin" : "Miembro"}
                          </Badge>
                          {entry.isSeedAdmin ? (
                            <Badge variant="outline">Principal</Badge>
                          ) : null}
                          {entry.isSelf ? (
                            <Badge variant="outline">Tú</Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Agregado el{" "}
                          {new Date(entry.addedAt).toLocaleDateString("es-ES")}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Select
                          value={entry.role}
                          disabled={locked || isBusy}
                          onValueChange={(value) => {
                            if (value === "admin" || value === "member") {
                              void handleRoleChange(entry._id, value);
                            }
                          }}
                        >
                          <SelectTrigger className="w-32" size="sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="member">Miembro</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>

                        <Button
                          variant="destructive"
                          size="icon-sm"
                          disabled={locked || isBusy}
                          aria-label={`Eliminar a ${entry.email}`}
                          onClick={() => void handleRemove(entry._id)}
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <AccessGate requireAdmin>
      <AdminPanelContent />
    </AccessGate>
  );
}
