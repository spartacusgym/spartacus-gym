/**
 * Tests del kiosco sin navegador ni base de datos.
 *
 * `setup()` prepara una "RPC falsa" y un "log falso". Con eso podemos decir:
 * - qué pasa si el documento está mal;
 * - qué pasa si falta una variable de entorno;
 * - qué se escribe en el log cuando falla la base;
 * - qué se escribe cuando la respuesta viene rara;
 * - y comprobar que el documento y la IP NUNCA aparecen en ese log.
 */
import { describe, expect, it, vi } from "vitest";
import { registerCheckInWith, type CheckInRpc, type RegisterCheckInInput } from "./register-check-in";

const DOCUMENT = "12345678";
const IP = "203.0.113.9";
const SECRET = "secreto-de-prueba";

function requestHeaders(ip = IP) {
  return { get: (name: string) => (name === "x-forwarded-for" ? ip : null) };
}

/** RPC simulada que conserva los argumentos para poder comprobar la clave HMAC enviada. */
function stubRpc(result: Awaited<ReturnType<CheckInRpc>>) {
  return vi.fn(async (args: Parameters<CheckInRpc>[0]) => {
    void args;
    return result;
  });
}

function setup(overrides: Partial<RegisterCheckInInput> = {}) {
  const rpc = stubRpc({ data: { resultado: "no_encontrado" }, error: null });
  const log = vi.fn();
  const input: RegisterCheckInInput = {
    documento: DOCUMENT,
    headers: requestHeaders(),
    secretKey: SECRET,
    supabaseUrl: "https://ejemplo.supabase.co",
    createRpc: () => rpc,
    log,
    ...overrides,
  };
  return { input, rpc, log };
}

function logged(log: ReturnType<typeof vi.fn>): string {
  return log.mock.calls.map((call) => String(call[0])).join("\n");
}

describe("registerCheckInWith", () => {
  it("devuelve invalido sin tocar Supabase ni los logs cuando el documento no tiene 5-12 digitos", async () => {
    const { input, rpc, log } = setup({ documento: "123" });

    await expect(registerCheckInWith(input)).resolves.toEqual({ resultado: "invalido" });
    expect(rpc).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("reporta la variable faltante como configuracion incompleta sin exponer documento ni IP", async () => {
    const { input, rpc, log } = setup({ secretKey: undefined });

    await expect(registerCheckInWith(input)).resolves.toEqual({ resultado: "error_servidor" });
    expect(logged(log)).toBe("[ingreso] configuración incompleta: SUPABASE_SECRET_KEY");
    expect(rpc).not.toHaveBeenCalled();
    expect(logged(log)).not.toContain(DOCUMENT);
    expect(logged(log)).not.toContain(IP);
  });

  it("reporta tambien una URL de Supabase ausente", async () => {
    const { input, log } = setup({ supabaseUrl: undefined });

    await expect(registerCheckInWith(input)).resolves.toEqual({ resultado: "error_servidor" });
    expect(logged(log)).toBe("[ingreso] configuración incompleta: NEXT_PUBLIC_SUPABASE_URL");
  });

  it("identifica el codigo de error de la RPC y no filtra el mensaje crudo", async () => {
    const error = { code: "PGRST202", message: `No encontró la función para ${DOCUMENT} desde ${IP}` };
    const rpc = stubRpc({ data: null, error });
    const { input, log } = setup({ createRpc: () => rpc });

    await expect(registerCheckInWith(input)).resolves.toEqual({ resultado: "error_servidor" });
    expect(logged(log)).toBe("[ingreso] rpc registrar_ingreso: PGRST202");
    expect(logged(log)).not.toContain(DOCUMENT);
    expect(logged(log)).not.toContain(IP);
  });

  it("descarta codigos con texto inesperado para no filtrar datos del cliente", async () => {
    const error = { code: `PGRST202 documento=${DOCUMENT} ip=${IP}` };
    const rpc = stubRpc({ data: null, error });
    const { input, log } = setup({ createRpc: () => rpc });

    await expect(registerCheckInWith(input)).resolves.toEqual({ resultado: "error_servidor" });
    expect(logged(log)).toBe("[ingreso] rpc registrar_ingreso: desconocido");
    expect(logged(log)).not.toContain(DOCUMENT);
    expect(logged(log)).not.toContain(IP);
  });

  it("rechaza una respuesta con forma invalida y lo deja registrado", async () => {
    const rpc = stubRpc({ data: { resultado: "ok", nombre: DOCUMENT, dias_usados: "tres" }, error: null });
    const { input, log } = setup({ createRpc: () => rpc });

    await expect(registerCheckInWith(input)).resolves.toEqual({ resultado: "error_servidor" });
    expect(logged(log)).toBe("[ingreso] respuesta inválida");
    expect(logged(log)).not.toContain(DOCUMENT);
  });

  it("clasifica una excepcion inesperada sin loguear su mensaje", async () => {
    const error = new TypeError(`fallo con ${DOCUMENT} desde ${IP}`);
    const { input, log } = setup({ createRpc: () => { throw error; } });

    await expect(registerCheckInWith(input)).resolves.toEqual({ resultado: "error_servidor" });
    expect(logged(log)).toBe("[ingreso] fallo inesperado: TypeError");
    expect(logged(log)).not.toContain(DOCUMENT);
    expect(logged(log)).not.toContain(IP);
  });

  it("devuelve la respuesta valida de la RPC sin escribir en el log", async () => {
    const data = {
      resultado: "ok",
      nombre: "Ana",
      plan: "Plan Full",
      proximo_pago: "2026-12-26",
      estado: "al_dia",
      dias_usados: null,
      dias_plan: null,
    };
    const rpc = stubRpc({ data, error: null });
    const { input, log } = setup({ createRpc: () => rpc });

    await expect(registerCheckInWith(input)).resolves.toEqual(data);
    expect(rpc).toHaveBeenCalledOnce();
    expect(log).not.toHaveBeenCalled();
  });

  it("envia la IP como HMAC, nunca en claro, y la clave es estable por cliente", async () => {
    const { input, rpc } = setup();
    await registerCheckInWith(input);
    const first = rpc.mock.calls[0][0] as { p_documento: string; p_clave: string };

    expect(first.p_documento).toBe(DOCUMENT);
    expect(first.p_clave).toMatch(/^[0-9a-f]{64}$/);
    expect(first.p_clave).not.toContain(IP);
    expect(first.p_clave).not.toContain(DOCUMENT);

    const second = setup();
    await registerCheckInWith(second.input);
    const repeated = second.rpc.mock.calls[0][0] as { p_clave: string };
    expect(repeated.p_clave).toBe(first.p_clave);

    const other = setup({ headers: requestHeaders("198.51.100.4") });
    await registerCheckInWith(other.input);
    const different = other.rpc.mock.calls[0][0] as { p_clave: string };
    expect(different.p_clave).not.toBe(first.p_clave);
  });

  it("deja pasar todos los resultados de negocio de la RPC sin escribir en el log", async () => {
    const resultados = [
      "invalido",
      "no_encontrado",
      "sin_membresia",
      "pago_pendiente",
      "ya_registrado",
      "limite_semanal",
      "demasiados",
    ] as const;

    for (const resultado of resultados) {
      const rpc = stubRpc({ data: { resultado }, error: null });
      const { input, log } = setup({ createRpc: () => rpc });

      await expect(registerCheckInWith(input)).resolves.toEqual({ resultado });
      expect(rpc).toHaveBeenCalledOnce();
      expect(log).not.toHaveBeenCalled();
    }
  });

  it("trata una clave secreta vacía como configuración incompleta", async () => {
    const { input, rpc, log } = setup({ secretKey: "" });

    await expect(registerCheckInWith(input)).resolves.toEqual({ resultado: "error_servidor" });
    expect(logged(log)).toBe("[ingreso] configuración incompleta: SUPABASE_SECRET_KEY");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("normaliza un documento con puntos o espacios antes de llamar a la RPC", async () => {
    const rpc = stubRpc({ data: { resultado: "no_encontrado" }, error: null });
    const { input, log } = setup({ documento: "1.234.567", createRpc: () => rpc });

    await registerCheckInWith(input);

    const args = rpc.mock.calls[0][0] as { p_documento: string };
    expect(args.p_documento).toBe("1234567");
    expect(log).not.toHaveBeenCalled();
  });

  it("clasifica un código nulo como desconocido sin filtrar el mensaje crudo", async () => {
    const error = { code: null, message: `Intento desde ${IP} con ${DOCUMENT}` };
    const rpc = stubRpc({ data: null, error });
    const { input, log } = setup({ createRpc: () => rpc });

    await expect(registerCheckInWith(input)).resolves.toEqual({ resultado: "error_servidor" });
    expect(logged(log)).toBe("[ingreso] rpc registrar_ingreso: desconocido");
    expect(logged(log)).not.toContain(DOCUMENT);
    expect(logged(log)).not.toContain(IP);
  });

  it("clasifica un rechazo asíncrono de la RPC sin loguear el mensaje", async () => {
    const rpc = vi.fn(async () => {
      throw new RangeError(`fallo con ${DOCUMENT} desde ${IP}`);
    });
    const { input, log } = setup({ createRpc: () => rpc });

    await expect(registerCheckInWith(input)).resolves.toEqual({ resultado: "error_servidor" });
    expect(logged(log)).toBe("[ingreso] fallo inesperado: RangeError");
    expect(logged(log)).not.toContain(DOCUMENT);
    expect(logged(log)).not.toContain(IP);
  });

  it("cambia la clave HMAC cuando cambia el secreto", async () => {
    const { input, rpc } = setup();
    await registerCheckInWith(input);
    const first = (rpc.mock.calls[0][0] as { p_clave: string }).p_clave;

    const other = setup({ secretKey: "otro-secreto-de-prueba" });
    await registerCheckInWith(other.input);
    const second = (other.rpc.mock.calls[0][0] as { p_clave: string }).p_clave;

    expect(second).not.toBe(first);
    expect(second).toMatch(/^[0-9a-f]{64}$/);
  });
});
