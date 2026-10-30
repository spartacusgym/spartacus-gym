"use client";

import { Loader2, Save } from "lucide-react";
import { useActionState } from "react";
import { idleState, type ActionState } from "@/shared/lib/action-state";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input, NativeSelect, Textarea } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { RH_VALUES } from "../domain/normalize";

export interface MemberFormDefaults {
  nombre?: string;
  telefono?: string;
  documento?: string | null;
  rh?: string | null;
  eps?: string | null;
  edad?: number | null;
  peso_kg?: number | null;
  id_huella?: string | null;
  notas?: string | null;
  convenio?: boolean;
  autoriza_datos?: boolean;
  autoriza_whatsapp?: boolean;
}

interface MemberFormProps {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  defaults?: MemberFormDefaults;
  submitLabel: string;
  /** New members need their document; when editing it can stay empty until recepción has it. */
  requireDocument?: boolean;
}

/** After a failed submit, show what the user typed instead of the saved values. */
function fromEcho(values: Record<string, string>): MemberFormDefaults {
  return {
    ...values,
    edad: values.edad ? Number(values.edad) : null,
    peso_kg: null,
    convenio: values.convenio === "on",
    autoriza_datos: values.autoriza_datos === "on",
    autoriza_whatsapp: values.autoriza_whatsapp === "on",
  };
}

export function MemberForm({ action, defaults: saved = {}, submitLabel, requireDocument = false }: MemberFormProps) {
  const [state, formAction, pending] = useActionState(action, idleState);
  useActionToast(state);
  const errors = state.fieldErrors ?? {};
  const defaults = state.values ? fromEcho(state.values) : saved;
  const phone = defaults.telefono?.replace(/^\+57/, "");
  const weight = state.values ? state.values.peso_kg : defaults.peso_kg != null ? String(defaults.peso_kg).replace(".", ",") : "";
  const age = state.values ? state.values.edad : (defaults.edad ?? "");

  const field = (name: string) => ({
    id: name,
    name,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": `${name}-error`,
  });

  return (
    <form action={formAction} className="grid gap-6" noValidate>
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="nombre">Nombre completo *</Label>
          <Input {...field("nombre")} defaultValue={defaults.nombre} autoComplete="off" required />
          <FieldError id="nombre-error" errors={errors.nombre} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="telefono">Celular *</Label>
          <Input
            {...field("telefono")}
            defaultValue={phone}
            inputMode="tel"
            placeholder="300 123 4567"
            autoComplete="off"
            required
          />
          <FieldError id="telefono-error" errors={errors.telefono} />
        </div>
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="documento">Documento de identidad{requireDocument ? " *" : ""}</Label>
          <Input
            {...field("documento")}
            defaultValue={defaults.documento ?? ""}
            inputMode="numeric"
            placeholder="1032456789"
            autoComplete="off"
            required={requireDocument}
          />
          <p className="text-xs text-muted-foreground">Solo números. Con este documento el socio registra su ingreso en la pantalla de la entrada.</p>
          <FieldError id="documento-error" errors={errors.documento} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="rh">RH</Label>
          <NativeSelect {...field("rh")} defaultValue={defaults.rh ?? ""}>
            <option value="">Sin dato</option>
            {RH_VALUES.map((rh) => (
              <option key={rh} value={rh}>
                {rh}
              </option>
            ))}
          </NativeSelect>
          <FieldError id="rh-error" errors={errors.rh} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="eps">EPS</Label>
          <Input {...field("eps")} defaultValue={defaults.eps ?? ""} />
          <FieldError id="eps-error" errors={errors.eps} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="edad">Edad</Label>
            <Input {...field("edad")} defaultValue={age} inputMode="numeric" />
            <FieldError id="edad-error" errors={errors.edad} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="peso_kg">Peso (kg)</Label>
            <Input
              {...field("peso_kg")}
              defaultValue={weight}
              inputMode="decimal"
              placeholder="72,5"
            />
            <FieldError id="peso_kg-error" errors={errors.peso_kg} />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="id_huella">ID en el huellero</Label>
          <Input {...field("id_huella")} defaultValue={defaults.id_huella ?? ""} inputMode="numeric" />
          <FieldError id="id_huella-error" errors={errors.id_huella} />
        </div>
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="notas">Notas</Label>
          <Textarea {...field("notas")} defaultValue={defaults.notas ?? ""} rows={2} />
          <FieldError id="notas-error" errors={errors.notas} />
        </div>
      </section>

      <fieldset className="grid gap-3 rounded-xl border p-4">
        <legend className="px-1 text-sm font-semibold">Convenio y autorizaciones</legend>
        <Check name="convenio" label="Convenio Gran Caldas" defaultChecked={defaults.convenio} />
        <Check
          name="autoriza_datos"
          label="Autorizó el tratamiento de datos sensibles (RH, EPS, peso, huella)"
          hint="Ley 1581 de 2012. Debe existir el formato firmado en recepción."
          defaultChecked={defaults.autoriza_datos}
        />
        <Check name="autoriza_whatsapp" label="Acepta recibir mensajes por WhatsApp" defaultChecked={defaults.autoriza_whatsapp} />
      </fieldset>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {pending ? "Guardando…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Check({ name, label, hint, defaultChecked }: { name: string; label: string; hint?: string; defaultChecked?: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-5 shrink-0 accent-primary" />
      <span className="grid gap-0.5">
        <span className="text-sm">{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}
