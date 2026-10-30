"use client";

import { CircleAlert } from "lucide-react";
import { useActionState } from "react";
import { idleState } from "@/shared/lib/action-state";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { signIn } from "../server/actions";

export function SignInForm() {
  const [state, formAction, pending] = useActionState(signIn, idleState);

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="usuario">Usuario o correo</Label>
        <Input
          id="usuario"
          name="usuario"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="spartacus_gym"
          defaultValue={state.values?.usuario}
          className="h-12 text-base"
          aria-invalid={Boolean(state.fieldErrors?.usuario)}
          aria-describedby="usuario-error"
          required
        />
        <FieldError id="usuario-error" errors={state.fieldErrors?.usuario} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          className="h-12 text-base"
          aria-invalid={Boolean(state.fieldErrors?.password)}
          aria-describedby="password-error"
          required
        />
        <FieldError id="password-error" errors={state.fieldErrors?.password} />
      </div>

      {state.status === "error" && state.message && (
        <p role="alert" className="flex items-center gap-2 rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {state.message}
        </p>
      )}

      <Button type="submit" size="lg" className="h-12 font-display uppercase tracking-widest" disabled={pending}>
        {pending ? "Ingresando…" : "Ingresar"}
      </Button>
    </form>
  );
}
