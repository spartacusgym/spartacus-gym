"use client";

import { Loader2, Save } from "lucide-react";
import { useActionState } from "react";
import { idleState } from "@/shared/lib/action-state";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Textarea } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { WELCOME_VARIABLES } from "../domain/welcome";
import { saveWelcomeTemplate } from "../server/actions";

export function WelcomeTemplateForm({ text }: { text: string }) {
  const [state, formAction, pending] = useActionState(saveWelcomeTemplate, idleState);
  useActionToast(state);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="texto">Mensaje de bienvenida</Label>
        <Textarea
          id="texto"
          name="texto"
          rows={5}
          maxLength={600}
          defaultValue={state.values?.texto ?? text}
          aria-invalid={Boolean(errors.texto)}
          aria-describedby="texto-ayuda texto-error"
        />
        <p id="texto-ayuda" className="text-xs text-muted-foreground">
          Variables:{" "}
          {WELCOME_VARIABLES.map((variable) => (
            <code key={variable} className="mr-1.5 rounded bg-secondary px-1.5 py-0.5">{`{${variable}}`}</code>
          ))}
          <span className="block pt-1">{"{nombre}"} usa el primer nombre del socio y {"{proximo_pago}"} la fecha en formato dd/mm/aaaa.</span>
        </p>
        <FieldError id="texto-error" errors={errors.texto} />
      </div>
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
        Guardar plantilla
      </Button>
    </form>
  );
}
