import { LogOut } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ROLE_LABEL } from "@/features/auth/domain/route-access";
import { signOut } from "@/features/auth/server/actions";
import type { Session } from "@/features/auth/server/session";
import { Button } from "@/shared/ui/button";
import logo from "../../../public/brand/spartacus-logo.png";
import { MainNav } from "./main-nav";
import { navFor } from "./nav-items";

export function AppShell({ session, children }: { session: Session; children: React.ReactNode }) {
  const items = navFor(session.role);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card lg:flex">
        <Link href="/panel" className="flex items-center gap-3 border-b px-5 py-5">
          <Image src={logo} alt="" className="size-11" />
          <span className="grid leading-tight">
            <span className="font-display text-lg uppercase tracking-[0.18em] text-primary">Spartacus</span>
            <span className="font-display text-xs uppercase tracking-[0.5em] text-muted-foreground">Gym</span>
          </span>
        </Link>
        <div className="flex-1 p-3">
          <MainNav items={items} variant="sidebar" />
        </div>
        <div className="grid gap-3 border-t p-4">
          <div className="grid gap-0.5">
            <p className="truncate text-sm font-semibold">{session.name}</p>
            <p className="text-xs text-muted-foreground">{ROLE_LABEL[session.role]}</p>
          </div>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm" className="w-full">
              <LogOut aria-hidden />
              Salir
            </Button>
          </form>
        </div>
      </aside>

      {/* Top bar (phones and tablets) */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card/95 px-4 backdrop-blur lg:hidden">
        <Link href="/panel" className="flex items-center gap-2">
          <Image src={logo} alt="" className="size-8" />
          <span className="font-display text-base uppercase tracking-[0.18em] text-primary">Spartacus</span>
        </Link>
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="sm" aria-label={`Salir (${session.name})`}>
            <LogOut aria-hidden />
            Salir
          </Button>
        </form>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">{children}</main>

      {/* Bottom nav (phones and tablets) */}
      <div className="fixed inset-x-0 bottom-0 z-20 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <MainNav items={items} variant="bottom" />
      </div>
    </div>
  );
}
