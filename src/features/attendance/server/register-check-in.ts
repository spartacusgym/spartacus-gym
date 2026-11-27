import { createHmac } from "node:crypto";
import { normalizeDocument } from "@/features/members/domain/normalize";
import { parseCheckInResult, type CheckInOutcome } from "../domain/check-in";
import { clientIp } from "../domain/client-ip";

export type CheckInRpcArgs = { p_documento: string; p_clave: string };
export type CheckInRpc = (args: CheckInRpcArgs) => Promise<{ data: unknown; error: { code?: string | null } | null }>;

/**
 * Todo lo que esta función necesita "del mundo real".
 *
 * Se recibe como parámetro en lugar de importar Supabase directamente. ¿Por qué? Para poder probar
 * cada camino con datos falsos en los tests, sin levantar Next.js ni una base de datos.
 */
export interface RegisterCheckInInput {
  documento: string;
  headers: { get(name: string): string | null };
  secretKey: string | undefined;
  supabaseUrl: string | undefined;
  /**
   * Función que crea la llamada a la base de datos.
   * Ojo: se entrega, pero NO se ejecuta hasta que hayamos comprobado la configuración.
   */
  createRpc: () => CheckInRpc;
  log?: (message: string) => void;
}

/**
 * Solo deja pasar códigos reales de error (PGRST202, 42501, P0001...).
 *
 * ¿Por qué no loguear `error.message`? Porque el mensaje de Postgres puede repetir
 * el documento o la dirección del socio, y eso son datos personales.
 */
function safeCode(code: unknown): string {
  const text = typeof code === "string" ? code.trim() : "";
  return /^[A-Za-z0-9_-]{5,12}$/.test(text) ? text : "desconocido";
}

/** Igual que arriba, pero para el nombre de una excepción: se queda con `TypeError`, no con su mensaje. */
function safeErrorName(error: unknown): string {
  const name = error instanceof Error ? error.name : "unknown";
  return name.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) || "unknown";
}

/**
 * Kiosco público `/ingreso`, explicado desde cero.
 *
 * ANTES: la Server Action creaba el cliente de Supabase en cuanto empezaba. Si `SUPABASE_SECRET_KEY`
 * faltaba o estaba vacío, eso lanzaba una excepción que caía en un `catch` genérico. El log solo
 * decía "unexpected failure Error" y la pantalla culpaba a la conexión. Era imposible saber qué pasó.
 *
 * AHORA: el orden es el siguiente y cada paso deja una pista en el log sin exponer datos:
 *
 *   1. El socio escribe su documento. Lo limpiamos con `normalizeDocument` (solo dígitos, 5 a 12).
 *      Si está mal, devolvemos "invalido" y NI SIQUIERA llamamos a Supabase.
 *   2. Revisamos que existan la URL de Supabase y la clave secreta. Si falta una, lo decimos
 *      en el log y devolvemos "error_servidor". Es el cambio principal del fix.
 *   3. Con la IP y la clave secreta calculamos un HMAC: una huella irreversible. La IP nunca
 *      se guarda ni se escribe en el log; solo viaja dentro de esa huella para el rate limit.
 *   4. Llamamos a la RPC `registrar_ingreso` con el rol de servicio. Esa función en Postgres
 *      decide si el socio entra: ok, no_encontrado, ya_registrado, pago_pendiente, etc.
 *   5. Validamos la respuesta con Zod (`parseCheckInResult`). Si viene con una forma rara,
 *      no la mostramos: registramos "respuesta inválida" y devolvemos "error_servidor".
 *   6. El mensaje que ve el usuario sigue siendo genérico. A propósito: no filtramos detalles internos.
 *
 * Las dependencias inyectadas permiten que los 9 tests simulen cada uno de estos caminos.
 */
export async function registerCheckInWith(input: RegisterCheckInInput): Promise<CheckInOutcome> {
  const log = input.log ?? console.error;

  // Paso 1: limpiar el documento. "1.234.567" y "1 234 567" se convierten en "1234567".
  const document = normalizeDocument(input.documento);
  if (!document) return { resultado: "invalido" };

  // Paso 2: revisar la configuración ANTES de crear el cliente. Aquí estaba el bug.
  // La clave secreta sirve tanto para el rol de servicio como para el HMAC, por eso va primero.
  if (!input.secretKey) {
    log("[ingreso] configuración incompleta: SUPABASE_SECRET_KEY");
    return { resultado: "error_servidor" };
  }
  if (!input.supabaseUrl) {
    log("[ingreso] configuración incompleta: NEXT_PUBLIC_SUPABASE_URL");
    return { resultado: "error_servidor" };
  }

  try {
    // Paso 3: la IP se transforma en una clave opaca. Nadie puede leer la IP desde aquí.
    const clave = createHmac("sha256", input.secretKey).update(clientIp(input.headers)).digest("hex");

    // Paso 4: recién ahora creamos la llamada a la base de datos.
    const { data, error } = await input.createRpc()({ p_documento: document, p_clave: clave });

    if (error) {
      // Paso 4b: solo el código, nunca el mensaje crudo.
      log(`[ingreso] rpc registrar_ingreso: ${safeCode(error.code)}`);
      return { resultado: "error_servidor" };
    }

    // Paso 5: la base respondió, pero hay que comprobar que tenga la forma esperada.
    const parsed = parseCheckInResult(data);
    if (!parsed) {
      // Nunca logueamos `data`: puede contener el nombre o el documento del socio.
      log("[ingreso] respuesta inválida");
      return { resultado: "error_servidor" };
    }

    // Paso 6: respuesta válida. La pantalla decidirá qué texto mostrar.
    return parsed;
  } catch (error) {
    // Red de seguridad: si algo inesperado explota, solo guardamos el tipo de error.
    log(`[ingreso] fallo inesperado: ${safeErrorName(error)}`);
    return { resultado: "error_servidor" };
  }
}
