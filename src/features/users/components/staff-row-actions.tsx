"use client";

import { AtSign, KeyRound, Loader2 } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import { idleState } from "@/shared/lib/action-state";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { resetStaffPassword, setStaffActive, setStaffUsername } from "../server/actions";

interface StaffRowActionsProps {
  id: string;
  active: boolean;
  isSelf: boolean;
  username: string | null;
}

export function StaffRowActions({ id, active, isSelf, username }: StaffRowActionsProps) {
  const [pending, startTransition] = useTransition();
  const [resetOpen, setResetOpen] = useState(false);
  const [usernameOpen, setUsernameOpen] = useState(false);
  const [state, formAction, resetting] = useActionState(resetStaffPassword, idleState);
  const [usernameState, usernameAction, savingUsername] = useActionState(setStaffUsername, idleState);
  useActionToast(state);
  useActionToast(usernameState);

  return (
    <div className="grid justify-items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {isSelf && <span className="self-center text-xs text-muted-foreground">Tú</span>}
        <Button variant="ghost" size="sm" onClick={() => setUsernameOpen((v) => !v)} aria-expanded={usernameOpen}>
          <AtSign aria-hidden />
          Usuario
        </Button>
        {!isSelf && (
          <>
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
          </>
        )}
      </div>
      {usernameOpen && (
        <form action={usernameAction} className="flex w-full max-w-xs gap-2">
          <input type="hidden" name="id" value={id} />
          <Input
            name="usuario"
            defaultValue={username ?? ""}
            placeholder="Sin usuario"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            className="h-9"
            aria-label="Usuario para ingresar (vacío para quitarlo)"
          />
          <Button type="submit" size="sm" disabled={savingUsername}>
            Guardar
          </Button>
        </form>
      )}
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
