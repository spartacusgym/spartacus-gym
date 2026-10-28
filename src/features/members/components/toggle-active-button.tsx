"use client";

import { Loader2, UserCheck, UserX } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { setMemberActive } from "../server/actions";

export function ToggleActiveButton({ id, active, name }: { id: string; active: boolean; name: string }) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    if (active && !window.confirm(`¿Desactivar a ${name}? Dejará de aparecer en los listados y no recibirá mensajes.`)) return;
    startTransition(async () => {
      const result = await setMemberActive(id, !active);
      if (result.status === "success") toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <Button variant={active ? "outline" : "secondary"} onClick={onClick} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : active ? <UserX aria-hidden /> : <UserCheck aria-hidden />}
      {active ? "Desactivar" : "Reactivar"}
    </Button>
  );
}
