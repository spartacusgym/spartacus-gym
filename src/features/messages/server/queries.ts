import "server-only";
import { listMembers } from "@/features/members/server/queries";
import { todayInBogota } from "@/shared/lib/format";
import type { SocioEstadoRow } from "@/shared/supabase/database.types";
import { createServerSupabase } from "@/shared/supabase/server";
import { byUrgency, REMINDER_KINDS, reminderKindFor, type ReminderKind } from "../domain/payment-reminder";
import { daysSinceContact, needsContact } from "../domain/reactivation";

/** Welcome message template for the admin to edit; null when the row is missing. */
export async function getWelcomeTemplate(): Promise<string | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("plantillas_mensaje").select("texto").eq("tipo", "bienvenida").maybeSingle();
  if (error) throw new Error(`No se pudo cargar la plantilla de bienvenida: ${error.message}`);
  return data?.texto ?? null;
}

/** «Come back» message template for the admin to edit; null when the row is missing. */
export async function getReactivationTemplate(): Promise<string | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("plantillas_mensaje").select("texto").eq("tipo", "reactivacion").maybeSingle();
  if (error) throw new Error(`No se pudo cargar la plantilla de reactivación: ${error.message}`);
  return data?.texto ?? null;
}

export interface InactiveMember extends SocioEstadoRow {
  /** Last «come back» message sent to this member (ISO), or null when never contacted. */
  ultimo_contacto: string | null;
}

export interface InactiveParams {
  q?: string;
  /** Only members never contacted, or contacted a week or more ago. */
  uncontacted?: boolean;
}

/**
 * Members who used to come and stopped: the same definition as the «Sin venir hace 7+ días» filter of the members
 * list (listMembers with `away`), longest absence first, each with the date of the last «come back» message.
 */
export async function listInactiveMembers({ q, uncontacted = false }: InactiveParams): Promise<InactiveMember[]> {
  const members = await listMembers({ q, status: "todos", sort: "visita_antigua", away: true });
  if (members.length === 0) return [];

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("mensajes_ultimo")
    .select("socio_id, ultimo_en")
    .eq("tipo", "reactivacion")
    .in("socio_id", members.map((m) => m.id));
  if (error) throw new Error(`No se pudieron cargar los contactos: ${error.message}`);

  const lastContact = new Map((data ?? []).map((row) => [row.socio_id, row.ultimo_en]));
  const today = todayInBogota();
  const rows = members.map((m) => ({ ...m, ultimo_contacto: lastContact.get(m.id) ?? null }));
  return uncontacted ? rows.filter((m) => needsContact(daysSinceContact(m.ultimo_contacto, today))) : rows;
}

/** How many members are «sin venir» (dashboard card): the same list, counted. */
export async function countInactiveMembers(): Promise<number> {
  return (await listMembers({ status: "todos", sort: "visita_antigua", away: true })).length;
}

/** Active members with a membership and no recorded check-in: they are not inactive, there is just no data (PRD 4.1). */
export async function countMembersWithoutAttendance(): Promise<{ total: number; sinDocumento: number }> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("socios_estado")
    .select("documento")
    .eq("activo", true)
    .not("membresia_id", "is", null)
    .is("ultima_asistencia", null);
  if (error) throw new Error(`No se pudieron contar los socios sin datos: ${error.message}`);
  const rows = data ?? [];
  return { total: rows.length, sinDocumento: rows.filter((r) => !r.documento).length };
}

/** Payment reminder templates for the admin to edit; a missing row comes back as null. */
export async function getReminderTemplates(): Promise<Record<ReminderKind, string | null>> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("plantillas_mensaje").select("tipo, texto").in("tipo", [...REMINDER_KINDS]);
  if (error) throw new Error(`No se pudieron cargar las plantillas de recordatorio: ${error.message}`);
  const byKind = new Map((data ?? []).map((row) => [row.tipo, row.texto]));
  return { recordatorio_por_vencer: byKind.get("recordatorio_por_vencer") ?? null, recordatorio_vencido: byKind.get("recordatorio_vencido") ?? null };
}

export interface CollectMember extends SocioEstadoRow {
  /** Last payment reminder (either kind) sent to this member (ISO), or null when never reminded. */
  ultimo_recordatorio: string | null;
}

/** Latest reminder per member across both kinds, from the `mensajes_ultimo` view. */
async function lastReminders(memberIds: string[]): Promise<Map<string, string>> {
  const latest = new Map<string, string>();
  if (memberIds.length === 0) return latest;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("mensajes_ultimo").select("socio_id, ultimo_en").in("tipo", [...REMINDER_KINDS]).in("socio_id", memberIds);
  if (error) throw new Error(`No se pudieron cargar los recordatorios: ${error.message}`);
  for (const row of data ?? []) {
    const current = latest.get(row.socio_id);
    if (!current || row.ultimo_en > current) latest.set(row.socio_id, row.ultimo_en);
  }
  return latest;
}

/**
 * «Por cobrar»: active members about to expire, overdue or never paid, most overdue first and then the soonest due,
 * each with the date of their last reminder. `rows` is capped at `limit`; `total` counts everyone who owes.
 */
export async function listPaymentReminders(limit = 12): Promise<{ rows: CollectMember[]; total: number }> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("socios_estado")
    .select("*")
    .eq("activo", true)
    .in("estado", ["vencido", "por_vencer", "pendiente_pago"])
    .limit(500);
  if (error) throw new Error(`No se pudieron cargar los pagos por cobrar: ${error.message}`);

  const sorted = [...(data ?? [])].sort(byUrgency);
  const shown = sorted.slice(0, limit);
  const reminders = await lastReminders(shown.map((m) => m.id));
  return { rows: shown.map((m) => ({ ...m, ultimo_recordatorio: reminders.get(m.id) ?? null })), total: sorted.length };
}

/** When this member was last reminded about a payment (either kind), or null. */
export async function getLastReminder(memberId: string, status: SocioEstadoRow["estado"]): Promise<string | null> {
  if (!reminderKindFor(status)) return null;
  return (await lastReminders([memberId])).get(memberId) ?? null;
}
