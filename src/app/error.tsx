"use client";

import { Button } from "@/shared/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-[60dvh] place-items-center px-4 text-center">
      <div className="grid gap-4">
        <p className="font-display text-3xl uppercase">Algo salió mal</p>
        <p className="text-sm text-muted-foreground">Revisa tu conexión e intenta de nuevo.</p>
        <Button onClick={reset}>Reintentar</Button>
      </div>
    </main>
  );
}
