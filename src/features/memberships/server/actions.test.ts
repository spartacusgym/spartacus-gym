/**
 * Tests de las Server Actions de membresías y pagos, sin Next.js ni base de datos.
 *
 * ¿Por qué `vi.mock`? Porque una acción real importa la sesión, el cliente de Supabase y
 * `revalidatePath`. Simulamos esas tres piezas para poder comprobar el contrato de la acción:
 * qué valida antes de tocar la base, qué mensaje devuelve y cuándo revalida el panel.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ActionState } from "@/shared/lib/action-state";

// `vi.mock` se eleva al inicio del archivo: los mocks se crean con `vi.hoisted`.
const { staffSession, adminSession, revalidatePath, rpc, maybeSingle, from } = vi.hoisted(() => ({
  staffSession: vi.fn(),
  adminSession: vi.fn(),
  revalidatePath: vi.fn(),
  rpc: vi.fn(),
  maybeSingle: vi.fn(),
  from: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/features/auth/server/session", () => ({
  getStaffSession: () => staffSession(),
  getAdminSession: () => adminSession(),
}));
vi.mock("@/shared/supabase/server", () => ({
  createServerSupabase: async () => ({ from, rpc }),
}));

import {
  applyPlanPrice,
  assignMembership,
  cancelMembership,
  registerPayment,
  voidPayment,
} from "./actions";

const ID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const PLAN = "33333333-3333-4333-8333-333333333333";
const IDLE: ActionState = { status: "idle" };

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const MEMBER_VALUES = {
  socio_id: ID,
  plan_id: PLAN,
  precio: "90000",
  fecha_inicio: "2026-11-01",
};

const PAYMENT_VALUES = {
  membresia_id: ID,
  monto: "90000",
  metodo: "efectivo",
};

beforeEach(() => {
  vi.clearAllMocks();
  // Perfil de recepción por defecto; las pruebas de administrador lo cambian.
  staffSession.mockResolvedValue({ userId: ID });
  adminSession.mockResolvedValue(null);
  revalidatePath.mockImplementation(() => undefined);
  from.mockImplementation(() => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle }) }) }) }));
  maybeSingle.mockResolvedValue({ data: { cupo_personas: 1 } });
  rpc.mockResolvedValue({ data: null, error: null });
});

describe("assignMembership", () => {
  it("detiene la acción si la sesión terminó, sin crear cliente ni RPC", async () => {
    staffSession.mockResolvedValue(null);

    const result = await assignMembership(IDLE, form(MEMBER_VALUES));

    expect(result).toEqual({ status: "error", message: "Tu sesión terminó. Ingresa de nuevo." });
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("devuelve errores de campo y no llama a la base cuando el formulario está incompleto", async () => {
    const data = form({ ...MEMBER_VALUES, precio: "abc" });

    const result = await assignMembership(IDLE, data);

    expect(result.status).toBe("error");
    expect(result.message).toBe("Revisa los campos marcados.");
    expect(result.fieldErrors?.precio).toBeDefined();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rechaza el plan inexistente o inactivo antes de llamar a la RPC", async () => {
    maybeSingle.mockResolvedValue({ data: null });

    const result = await assignMembership(IDLE, form(MEMBER_VALUES));

    expect(result).toMatchObject({ status: "error", message: "El plan no existe o está inactivo." });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("exige acompañante en plan pareja y lo rechaza en plan individual", async () => {
    maybeSingle.mockResolvedValue({ data: { cupo_personas: 2 } });
    const withoutPartner = await assignMembership(IDLE, form(MEMBER_VALUES));
    expect(withoutPartner).toMatchObject({ message: "El Plan Pareja necesita al acompañante." });

    maybeSingle.mockResolvedValue({ data: { cupo_personas: 1 } });
    const withPartner = await assignMembership(IDLE, form({ ...MEMBER_VALUES, pareja_id: OTHER }));
    expect(withPartner).toMatchObject({ message: "Este plan no admite acompañante." });

    expect(rpc).not.toHaveBeenCalled();
  });

  it("asigna la membresía y revalida el panel cuando todo es válido", async () => {
    const result = await assignMembership(IDLE, form(MEMBER_VALUES));

    expect(result).toEqual({ status: "success", message: "Membresía asignada." });
    expect(rpc).toHaveBeenCalledWith("asignar_membresia", expect.objectContaining({ p_socio: ID, p_plan: PLAN }));
    expect(revalidatePath).toHaveBeenCalledWith("/panel", "layout");
  });
});

describe("registerPayment", () => {
  it("traduce el error de base y devuelve los valores escritos", async () => {
    const data = form(PAYMENT_VALUES);
    rpc.mockResolvedValue({ data: null, error: { code: "23505", message: "duplicate key telefono" } });

    const result = await registerPayment(IDLE, data);

    expect(result.status).toBe("error");
    expect(result.message).toBe("Ya existe un socio con ese teléfono.");
    expect(result.values).toEqual(PAYMENT_VALUES);
  });

  it("muestra la fecha calculada por la base y revalida", async () => {
    rpc.mockResolvedValue({ data: { periodo_hasta: "2026-12-01" }, error: null });

    const result = await registerPayment(IDLE, form(PAYMENT_VALUES));

    expect(result.status).toBe("success");
    expect(result.message).toContain("Cubre hasta el");
    expect(rpc).toHaveBeenCalledWith("registrar_pago", expect.objectContaining({ p_membresia: ID, p_monto: 90000 }));
    expect(revalidatePath).toHaveBeenCalledWith("/panel", "layout");
  });
});

describe("cancelMembership", () => {
  it("rechaza una fecha futura sin llamar a la RPC", async () => {
    const result = await cancelMembership(
      IDLE,
      form({ membresia_id: ID, fecha: "2099-01-01", motivo: "otro" }),
    );

    expect(result.status).toBe("error");
    expect(result.fieldErrors?.fecha?.[0]).toContain("no puede ser futura");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("cancela y revalida con una fecha válida", async () => {
    const result = await cancelMembership(
      IDLE,
      form({ membresia_id: ID, fecha: "2026-11-01", motivo: "salud" }),
    );

    expect(result).toEqual({ status: "success", message: "Membresía cancelada." });
    expect(revalidatePath).toHaveBeenCalledWith("/panel", "layout");
  });
});

describe("voidPayment (solo administrador)", () => {
  it("impide anular pagos a recepción sin tocar la base", async () => {
    const result = await voidPayment(ID, "prueba");

    expect(result).toEqual({ status: "error", message: "Solo el administrador puede anular pagos." });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("anula el pago con sesión de administrador", async () => {
    adminSession.mockResolvedValue({ userId: ID });

    const result = await voidPayment(ID, "pago duplicado");

    expect(result).toEqual({ status: "success", message: "Pago anulado." });
    expect(rpc).toHaveBeenCalledWith("anular_pago", expect.objectContaining({ p_pago: ID }));
    expect(revalidatePath).toHaveBeenCalledWith("/panel", "layout");
  });
});

describe("applyPlanPrice", () => {
  it("rechaza a recepción y no escribe", async () => {
    const data = form({
      plan_id: PLAN,
      precio: "95000",
      vigente_desde: "2026-11-01",
      motivo: "acuerdo",
      detalle: "",
    });

    const result = await applyPlanPrice(IDLE, data);

    expect(result).toEqual({ status: "error", message: "Solo el administrador puede cambiar precios." });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("actualiza catálogo y revalida también el sitio público", async () => {
    adminSession.mockResolvedValue({ userId: ID });
    rpc.mockResolvedValue({ data: { actualizadas: 2, omitidas: 1, catalogo: true }, error: null });
    // `confirmado` lo pone el paso de revisión de la pantalla; sin él el servidor rechaza el cambio.
    const data = form({
      plan_id: PLAN,
      precio: "95000",
      // El precio nuevo solo rige desde hoy o después; una fecha pasada sería rechazada.
      vigente_desde: "2026-12-01",
      motivo: "acuerdo",
      detalle: "",
      actualizar_catalogo: "on",
      confirmado: "si",
    });

    const result = await applyPlanPrice(IDLE, data);

    expect(result.status).toBe("success");
    expect(result.message).toContain("2 membresías");
    expect(result.message).toContain("catálogo");
    expect(revalidatePath).toHaveBeenCalledWith("/panel", "layout");
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });
});
