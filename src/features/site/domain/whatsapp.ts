import { normalizePhone } from "@/features/members/domain/normalize";

export const ENROLL_MESSAGE = "Hola, quiero inscribirme en Spartacus Gym.";

export function planInterestMessage(planName: string): string {
  return `Hola, quiero información del ${planName}`;
}

/** https://wa.me link for a Colombian number (country code 57), or null when no valid number is configured. */
export function whatsappLink(phone: string | null | undefined, message?: string): string | null {
  const normalized = normalizePhone(phone);
  if (!normalized) return null;
  const digits = normalized.slice(1);
  return message ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : `https://wa.me/${digits}`;
}
