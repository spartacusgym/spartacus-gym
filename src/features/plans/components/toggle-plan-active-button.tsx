"use client";

import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { setPlanActive } from "../server/actions";

export function TogglePlanActiveButton({ id, active, name }: { id: string; active: boolean; name: string }) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    if (active && !window.confirm(`¿Desactivar «${name}»? Dejará de asignarse y de mostrarse en el sitio. Las membresías existentes siguen.`)) return;
    startTransition(async () => {
      const result = await setPlanActive(id, !active);
      if (result.status === "success") toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <Button variant={active ? "outline" : "secondary"} size="sm" onClick={onClick} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : active ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      {active ? "Desactivar" : "Activar"}
    </Button>
  );
}
