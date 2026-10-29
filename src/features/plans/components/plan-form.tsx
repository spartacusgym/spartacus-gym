"use client";

import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { idleState } from "@/shared/lib/action-state";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input, NativeSelect, Textarea } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { DAY_SHORT, FREQUENCY_LABEL, type PlanFrequency, type PlanSchedule } from "../domain/frequency";
import { savePlan } from "../server/actions";

export interface PlanFormPlan {
  id: string;
  nombre: string;
  precio: number;
  duracion_meses: number;
  cupo_personas: number;
  frecuencia: PlanFrequency;
  dias_por_semana: number | null;
  descripcion: string | null;
  beneficios: string[];
  publico: boolean;
  destacado: boolean;
  activo: boolean;
  orden: number;
  horarios: PlanSchedule[];
}

const NEW_SCHEDULE: PlanSchedule = { dias: [1, 2, 3, 4, 5], hora_inicio: "05:00", hora_fin: "08:00" };

/** The database returns "05:00:00"; the time input and the schema work with "05:00". */
const toInputTime = (time: string) => time.slice(0, 5);

function readSchedules(json: string | undefined): PlanSchedule[] {
  try {
    const parsed: unknown = JSON.parse(json ?? "[]");
    return Array.isArray(parsed) ? (parsed as PlanSchedule[]) : [];
  } catch {
    return [];
  }
}

export function PlanForm({ plan }: { plan?: PlanFormPlan }) {
  const [state, formAction, pending] = useActionState(savePlan, idleState);
  useActionToast(state);
  const errors = state.fieldErrors ?? {};
  const echoed = state.values;

  const [frequency, setFrequency] = useState<PlanFrequency>((echoed?.frecuencia as PlanFrequency) ?? plan?.frecuencia ?? "todos_los_dias");
  const [schedules, setSchedules] = useState<PlanSchedule[]>(
    echoed ? readSchedules(echoed.horarios) : (plan?.horarios.map((h) => ({ ...h, hora_inicio: toInputTime(h.hora_inicio), hora_fin: toInputTime(h.hora_fin) })) ?? []),
  );

  const text = (name: string, saved: string | number | null | undefined = "") => echoed?.[name] ?? String(saved ?? "");
  const checked = (name: string, saved: boolean) => (echoed ? echoed[name] === "on" : saved);
  const field = (name: string) => ({ id: name, name, "aria-invalid": Boolean(errors[name]), "aria-describedby": `${name}-error` });

  function updateSchedule(index: number, patch: Partial<PlanSchedule>) {
    setSchedules((current) => current.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function toggleDay(index: number, day: number) {
    const days = schedules[index].dias;
    updateSchedule(index, { dias: days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b) });
  }

  return (
    <form action={formAction} className="grid gap-6" noValidate>
      {plan && <input type="hidden" name="id" value={plan.id} />}

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="nombre">Nombre *</Label>
          <Input {...field("nombre")} defaultValue={text("nombre", plan?.nombre)} autoComplete="off" required />
          <FieldError id="nombre-error" errors={errors.nombre} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="precio">Precio (COP) *</Label>
          <Input {...field("precio")} defaultValue={text("precio", plan?.precio)} inputMode="numeric" placeholder="90000" required />
          <FieldError id="precio-error" errors={errors.precio} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="duracion_meses">Cada pago cubre</Label>
          <NativeSelect {...field("duracion_meses")} defaultValue={text("duracion_meses", plan?.duracion_meses ?? 1)}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {m === 1 ? "1 mes" : `${m} meses`}
              </option>
            ))}
          </NativeSelect>
          <FieldError id="duracion_meses-error" errors={errors.duracion_meses} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="cupo_personas">Cupo</Label>
          <NativeSelect {...field("cupo_personas")} defaultValue={text("cupo_personas", plan?.cupo_personas ?? 1)}>
            <option value="1">1 persona</option>
            <option value="2">2 personas (pareja)</option>
          </NativeSelect>
          <FieldError id="cupo_personas-error" errors={errors.cupo_personas} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="orden">Orden en la web</Label>
          <Input {...field("orden")} defaultValue={text("orden", plan?.orden ?? 0)} inputMode="numeric" />
          <FieldError id="orden-error" errors={errors.orden} />
        </div>
      </section>

      <section className="grid gap-4 rounded-xl border p-4">
        <h2 className="text-base">Frecuencia</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="frecuencia">Cómo se entrena</Label>
            <NativeSelect
              {...field("frecuencia")}
              value={frequency}
              onChange={(e) => {
                const next = e.target.value as PlanFrequency;
                setFrequency(next);
                if (next === "horario" && schedules.length === 0) setSchedules([NEW_SCHEDULE]);
              }}
            >
              {(Object.keys(FREQUENCY_LABEL) as PlanFrequency[]).map((f) => (
                <option key={f} value={f}>
                  {FREQUENCY_LABEL[f]}
                </option>
              ))}
            </NativeSelect>
            <FieldError id="frecuencia-error" errors={errors.frecuencia} />
          </div>
          {frequency !== "todos_los_dias" && (
            <div className="grid gap-2">
              <Label htmlFor="dias_por_semana">{frequency === "horario" ? "Límite de días por semana" : "Días por semana *"}</Label>
              <NativeSelect {...field("dias_por_semana")} defaultValue={text("dias_por_semana", plan?.dias_por_semana)}>
                <option value="">{frequency === "horario" ? "Sin límite" : "Elige…"}</option>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "día" : "días"}
                  </option>
                ))}
              </NativeSelect>
              <FieldError id="dias_por_semana-error" errors={errors.dias_por_semana} />
            </div>
          )}
        </div>

        {frequency === "horario" && (
          <div className="grid gap-3">
            <p className="text-sm text-muted-foreground">Cada franja es un grupo de días con su hora de inicio y de fin.</p>
            {schedules.map((schedule, index) => (
              <fieldset key={index} className="grid gap-3 rounded-lg border bg-muted p-3">
                <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Franja {index + 1}</legend>
                <div className="flex flex-wrap gap-2" role="group" aria-label={`Días de la franja ${index + 1}`}>
                  {DAY_SHORT.map((label, i) => {
                    const day = i + 1;
                    const on = schedule.dias.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleDay(index, day)}
                        className={cn(
                          "h-11 min-w-11 rounded-md border px-3 text-sm font-semibold transition-colors",
                          on ? "border-primary bg-primary text-primary-foreground" : "border-input text-muted-foreground hover:bg-accent",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label htmlFor={`inicio-${index}`}>Desde</Label>
                    <Input id={`inicio-${index}`} type="time" value={schedule.hora_inicio} onChange={(e) => updateSchedule(index, { hora_inicio: e.target.value })} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor={`fin-${index}`}>Hasta</Label>
                    <Input id={`fin-${index}`} type="time" value={schedule.hora_fin} onChange={(e) => updateSchedule(index, { hora_fin: e.target.value })} />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSchedules((c) => c.filter((_, i) => i !== index))}>
                    <Trash2 aria-hidden />
                    Quitar franja
                  </Button>
                </div>
              </fieldset>
            ))}
            <FieldError id="horarios-error" errors={errors.horarios} />
            {schedules.length < 8 && (
              <Button type="button" variant="outline" className="justify-self-start" onClick={() => setSchedules((c) => [...c, NEW_SCHEDULE])}>
                <Plus aria-hidden />
                Agregar franja
              </Button>
            )}
          </div>
        )}
        <input type="hidden" name="horarios" value={frequency === "horario" ? JSON.stringify(schedules) : "[]"} />
      </section>

      <section className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="descripcion">Descripción</Label>
          <Textarea {...field("descripcion")} defaultValue={text("descripcion", plan?.descripcion)} rows={2} maxLength={300} />
          <FieldError id="descripcion-error" errors={errors.descripcion} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="beneficios">Beneficios (uno por línea)</Label>
          <Textarea {...field("beneficios")} defaultValue={text("beneficios", plan?.beneficios.join("\n"))} rows={4} />
          <FieldError id="beneficios-error" errors={errors.beneficios} />
        </div>
      </section>

      <fieldset className="grid gap-3 rounded-xl border p-4">
        <legend className="px-1 text-sm font-semibold">Visibilidad</legend>
        <Check name="publico" label="Mostrar en el sitio web" hint="Apagado = plan especial: solo se asigna desde el panel." defaultChecked={checked("publico", plan?.publico ?? true)} />
        <Check name="destacado" label="Plan recomendado" hint="Resalta su tarjeta en la web. Solo uno a la vez; al marcarlo se quita a los demás." defaultChecked={checked("destacado", plan?.destacado ?? false)} />
        <FieldError id="destacado-error" errors={errors.destacado} />
        <Check name="activo" label="Activo" hint="Un plan inactivo no se asigna ni se muestra; las membresías existentes siguen." defaultChecked={checked("activo", plan?.activo ?? true)} />
      </fieldset>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {pending ? "Guardando…" : plan ? "Guardar cambios" : "Crear plan"}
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
