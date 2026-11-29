"use server";

import { headers } from "next/headers";
import type { CheckInOutcome } from "../domain/check-in";
import { registerCheckInWith } from "./register-check-in";
import { createAdminSupabase } from "@/shared/supabase/admin";

/**
 * Punto de entrada de Next.js para el kiosco `/ingreso`.
 *
 * Esta función es pequeña a propósito. Solo toma lo que Next.js y el servidor saben
 * (las cabeceras de la petición, las variables de entorno y el cliente de Supabase)
 * y se lo pasa a `registerCheckInWith`.
 *
 * Toda la lógica y todos los mensajes de log viven en ese otro archivo. Así podemos
 * probarlos con mocks en los tests, sin arrancar Next.js ni conectarnos a una base real.
 */
export async function registerCheckIn(documento: string): Promise<CheckInOutcome> {
  return registerCheckInWith({
    documento,
    // Las cabeceras traen la IP; se usa solo para el HMAC del límite de intentos.
    headers: await headers(),
    secretKey: process.env.SUPABASE_SECRET_KEY,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    /**
     * El cliente admin se crea AQUÍ DENTRO, de forma diferida.
     *
     * Antes se creaba antes de validar la clave. Si la clave faltaba, la creación
     * lanzaba la excepción y nunca se podía escribir "configuración incompleta".
     * Ahora `registerCheckInWith` revisa la clave primero y solo entonces llama a esta función.
     */
    createRpc: () => {
      const supabase = createAdminSupabase();
      return async ({ p_documento, p_clave }) => supabase.rpc("registrar_ingreso", { p_documento, p_clave });
    },
  });
}
