"use client";

import { KeyRound, Loader2 } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import { idleState } from "@/shared/lib/action-state";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { resetStaffPassword, setStaffActive } from "../server/actions";

export function StaffRowActions({ id, active, isSelf }: { id: string; active: boolean; isSelf: boolean }) {
  const [pending, startTransition] = useTransition();
  const [resetOpen, setResetOpen] = useState(false);
  const [state, formAction, resetting] = useActionState(resetStaffPassword, idleState);
  useActionToast(state);

  if (isSelf) return <span className="text-xs text-muted-foreground">Tú</span>;

  return (
    <div className="grid justify-items-end gap-2">
      <div className="flex gap-2">
        <Button variant="ghost" size="sm" onClick={() => setResetOpen((v) => !v)} aria-expanded={resetOpen}>
          <KeyRound aria-hidden />
          Contraseña
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await setStaffActive(id, !active);
              if (result.status === "success") toast.success(result.message);
              else toast.error(result.message);
            })
          }
        >
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          {active ? "Desactivar" : "Activar"}
        </Button>
      </div>
      {resetOpen && (
        <form action={formAction} className="flex w-full max-w-xs gap-2">
          <input type="hidden" name="id" value={id} />
          <Input name="password" type="text" placeholder="Nueva contraseña" className="h-9" aria-label="Nueva contraseña" />
          <Button type="submit" size="sm" disabled={resetting}>
            Guardar
          </Button>
        </form>
      )}
    </div>
  );
}
