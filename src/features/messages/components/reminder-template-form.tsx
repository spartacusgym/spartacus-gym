"use client";

import { Loader2, Save } from "lucide-react";
import { useActionState } from "react";
import { idleState } from "@/shared/lib/action-state";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Textarea } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { REMINDER_VARIABLES, type ReminderKind } from "../domain/payment-reminder";
import { saveReminderTemplate } from "../server/actions";

interface ReminderTemplateFormProps {
  kind: ReminderKind;
  label: string;
  text: string;
}

export function ReminderTemplateForm({ kind, label, text }: ReminderTemplateFormProps) {
  const [state, formAction, pending] = useActionState(saveReminderTemplate, idleState);
  useActionToast(state);
  const errors = state.fieldErrors ?? {};
  const id = `texto-${kind}`;

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <input type="hidden" name="tipo" value={kind} />
      <div className="grid gap-2">
        <Label htmlFor={id}>{label}</Label>
        <Textarea
          id={id}
          name="texto"
          rows={4}
          maxLength={600}
          defaultValue={state.values?.texto ?? text}
          aria-invalid={Boolean(errors.texto)}
          aria-describedby={`${id}-ayuda ${id}-error`}
        />
        <p id={`${id}-ayuda`} className="text-xs text-muted-foreground">
          Variables:{" "}
          {REMINDER_VARIABLES.map((variable) => (
            <code key={variable} className="mr-1.5 rounded bg-secondary px-1.5 py-0.5">{`{${variable}}`}</code>
          ))}
          <span className="block pt-1">
            {"{nombre}"} usa el primer nombre, {"{monto}"} el precio vigente en pesos y {"{fecha}"} el día de pago (ej. «10 de noviembre»).
          </span>
        </p>
        <FieldError id={`${id}-error`} errors={errors.texto} />
      </div>
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
        Guardar plantilla
      </Button>
    </form>
  );
}
