"use client";

import { Loader2, UserPlus } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { idleState } from "@/shared/lib/action-state";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input, NativeSelect } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { createStaff } from "../server/actions";

export function CreateStaffForm() {
  const [state, formAction, pending] = useActionState(createStaff, idleState);
  const formRef = useRef<HTMLFormElement>(null);
  useActionToast(state);
  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state]);
  const e = state.fieldErrors ?? {};

  return (
    <form ref={formRef} action={formAction} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="nombre">Nombre</Label>
        <Input id="nombre" name="nombre" defaultValue={state.values?.nombre} aria-invalid={Boolean(e.nombre)} aria-describedby="nombre-error" />
        <FieldError id="nombre-error" errors={e.nombre} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="email">Correo</Label>
        <Input id="email" name="email" type="email" autoComplete="off" defaultValue={state.values?.email} aria-invalid={Boolean(e.email)} aria-describedby="email-error" />
        <FieldError id="email-error" errors={e.email} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="usuario">Usuario (opcional)</Label>
        <Input
          id="usuario"
          name="usuario"
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="recepcion1"
          defaultValue={state.values?.usuario}
          aria-invalid={Boolean(e.usuario)}
          aria-describedby="usuario-error usuario-help"
        />
        <p id="usuario-help" className="text-xs text-muted-foreground">Con él puede ingresar en lugar del correo. El correo sirve para recuperar la contraseña.</p>
        <FieldError id="usuario-error" errors={e.usuario} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="rol">Rol</Label>
        <NativeSelect id="rol" name="rol" defaultValue={state.values?.rol ?? "recepcion"}>
          <option value="recepcion">Recepción</option>
          <option value="admin">Administrador</option>
        </NativeSelect>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Contraseña inicial</Label>
        <Input
          id="password"
          name="password"
          type="text"
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres"
          aria-invalid={Boolean(e.password)}
          aria-describedby="password-error"
        />
        <FieldError id="password-error" errors={e.password} />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <UserPlus aria-hidden />}
        Crear usuario
      </Button>
    </form>
  );
}
