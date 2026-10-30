"use server";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { normalizeDocument } from "@/features/members/domain/normalize";
import { createAdminSupabase } from "@/shared/supabase/admin";
import { parseCheckInResult, type CheckInOutcome } from "../domain/check-in";
import { clientIp } from "../domain/client-ip";

/** Key for the rate limit: a keyed hash of the visitor's address, so the database never stores the address itself. */
function rateLimitKey(ip: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Missing environment variable SUPABASE_SECRET_KEY. Copy .env.local.example to .env.local.");
  return createHmac("sha256", secret).update(ip).digest("hex");
}

/**
 * Public action behind /ingreso. The person types their ID; the database function decides and records the entry.
 * The document is never logged, and the answer carries only what the screen may show.
 */
export async function registerCheckIn(documento: string): Promise<CheckInOutcome> {
  const document = typeof documento === "string" ? normalizeDocument(documento) : null;
  if (!document) return { resultado: "invalido" };

  try {
    const key = rateLimitKey(clientIp(await headers()));
    const { data, error } = await createAdminSupabase().rpc("registrar_ingreso", { p_documento: document, p_clave: key });
    if (error) {
      // Only the code: the message could echo request data.
      console.error("[ingreso] registrar_ingreso failed", error.code);
      return { resultado: "error_servidor" };
    }
    return parseCheckInResult(data) ?? { resultado: "error_servidor" };
  } catch (error) {
    console.error("[ingreso] unexpected failure", error instanceof Error ? error.name : "unknown");
    return { resultado: "error_servidor" };
  }
}
