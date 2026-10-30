"use client";

import { Loader2, Save } from "lucide-react";
import { useActionState } from "react";
import { idleState } from "@/shared/lib/action-state";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Textarea } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { REACTIVATION_VARIABLES } from "../domain/reactivation";
import { saveReactivationTemplate } from "../server/actions";

export function ReactivationTemplateForm({ text }: { text: string }) {
  const [state, formAction, pending] = useActionState(saveReactivationTemplate, idleState);
  useActionToast(state);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="texto-reactivacion">Mensaje para quien dejó de venir</Label>
        <Textarea
          id="texto-reactivacion"
          name="texto"
          rows={5}
          maxLength={600}
          defaultValue={state.values?.texto ?? text}
          aria-invalid={Boolean(errors.texto)}
          aria-describedby="texto-reactivacion-ayuda texto-reactivacion-error"
        />
        <p id="texto-reactivacion-ayuda" className="text-xs text-muted-foreground">
          Variables:{" "}
          {REACTIVATION_VARIABLES.map((variable) => (
            <code key={variable} className="mr-1.5 rounded bg-secondary px-1.5 py-0.5">{`{${variable}}`}</code>
          ))}
          <span className="block pt-1">{"{nombre}"} usa el primer nombre del socio.</span>
        </p>
        <FieldError id="texto-reactivacion-error" errors={errors.texto} />
      </div>
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
        Guardar plantilla
      </Button>
    </form>
  );
}
