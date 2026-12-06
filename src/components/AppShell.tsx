"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import {
  FolderKanban,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { getUserDisplayName } from "@/components/eco-utils";

const DASHBOARD_OPTION = "__dashboard__";

interface AppShellProps {
  children: React.ReactNode;
  currentProjectId?: string;
}

export function AppShell({ children, currentProjectId }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { signOut } = useAuthActions();

  const viewer = useQuery(api.allowlist.viewer);
  const projects = useQuery(api.projects.list);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const allowedViewer = viewer?.status === "allowed" ? viewer : null;
  const selectedValue = currentProjectId ?? DASHBOARD_OPTION;

  function resolveSelectorLabel(value: string | null): string {
    if (!value || value === DASHBOARD_OPTION) {
      return "Ir a un proyecto...";
    }
    const found = projects?.find((project) => project._id === value);
    return found ? found.name : "Proyecto seleccionado";
  }

  function handleProjectNavigate(value: string | null) {
    if (!value) {
      return;
    }
    setMobileMenuOpen(false);
    if (value === DASHBOARD_OPTION) {
      router.push("/");
      return;
    }
    router.push(`/projects/${value}`);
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

  const isDashboardActive = pathname === "/";
  const isPersonalActive = pathname === "/personal";

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 rounded-lg px-1.5 py-1 text-foreground transition-colors hover:bg-muted/60"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold tracking-tight text-primary-foreground">
                E
              </span>
              <span className="text-base font-bold tracking-tight">ECO</span>
            </Link>

            {allowedViewer ? (
              <Badge
                variant={
                  allowedViewer.role === "admin" ? "default" : "secondary"
                }
                className="hidden sm:inline-flex"
              >
                {allowedViewer.role === "admin" ? "Admin" : "Miembro"}
              </Badge>
            ) : null}

            <nav
              aria-label="Navegación principal"
              className="hidden items-center gap-1.5 md:flex"
            >
              <Link
                href="/"
                className={buttonVariants({
                  variant: isDashboardActive ? "secondary" : "ghost",
                  size: "sm",
                })}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>

              <Link
                href="/personal"
                className={buttonVariants({
                  variant: isPersonalActive ? "secondary" : "ghost",
                  size: "sm",
                })}
              >
                <Lock className="h-4 w-4" />
                Personales
              </Link>

              <div className="flex items-center gap-1.5 pl-1">
                <FolderKanban className="h-4 w-4 shrink-0 text-muted-foreground" />
                <Select
                  value={selectedValue}
                  onValueChange={handleProjectNavigate}
                >
                  <SelectTrigger
                    aria-label="Selector de proyecto"
                    size="sm"
                    className="w-52 bg-background"
                  >
                    <SelectValue>{resolveSelectorLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent align="start">
                    <SelectItem value={DASHBOARD_OPTION}>
                      Dashboard principal
                    </SelectItem>
                    {projects && projects.length > 0 ? (
                      <>
                        <SelectSeparator />
                        {projects.map((project) => (
                          <SelectItem key={project._id} value={project._id}>
                            {project.name}
                          </SelectItem>
                        ))}
                      </>
                    ) : null}
                  </SelectContent>
                </Select>
              </div>
            </nav>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            {allowedViewer ? (
              <span className="max-w-44 truncate text-xs text-muted-foreground lg:max-w-56">
                {getUserDisplayName(allowedViewer.user)}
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

          <div className="flex items-center gap-2 md:hidden">
            {allowedViewer ? (
              <Badge
                variant={
                  allowedViewer.role === "admin" ? "default" : "secondary"
                }
              >
                {allowedViewer.role === "admin" ? "Admin" : "Miembro"}
              </Badge>
            ) : null}

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        <div
          className={cn(
            "border-t bg-background px-4 py-3 md:hidden",
            mobileMenuOpen ? "block" : "hidden",
          )}
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-3">
            {allowedViewer ? (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="truncate font-medium text-foreground">
                  {getUserDisplayName(allowedViewer.user)}
                </span>
                {allowedViewer.user.email ? (
                  <span className="ml-2 truncate">{allowedViewer.user.email}</span>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-muted-foreground">
                Cambiar de proyecto
              </span>
              <Select
                value={selectedValue}
                onValueChange={handleProjectNavigate}
              >
                <SelectTrigger
                  aria-label="Selector de proyecto móvil"
                  className="w-full"
                >
                  <SelectValue>{resolveSelectorLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={DASHBOARD_OPTION}>
                    Dashboard principal
                  </SelectItem>
                  {projects && projects.length > 0 ? (
                    <>
                      <SelectSeparator />
                      {projects.map((project) => (
                        <SelectItem key={project._id} value={project._id}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </>
                  ) : null}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className={buttonVariants({
                  variant: isDashboardActive ? "secondary" : "outline",
                  className: "w-full justify-start",
                })}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard principal
              </Link>

              <Link
                href="/personal"
                onClick={() => setMobileMenuOpen(false)}
                className={buttonVariants({
                  variant: isPersonalActive ? "secondary" : "outline",
                  className: "w-full justify-start",
                })}
              >
                <Lock className="h-4 w-4" />
                Personales (privado)
              </Link>

              {allowedViewer?.role === "admin" ? (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className={buttonVariants({
                    variant: "outline",
                    className: "w-full justify-start",
                  })}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Lista Blanca (Admin)
                </Link>
              ) : null}

              <Button
                variant="outline"
                className="w-full justify-start"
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
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
