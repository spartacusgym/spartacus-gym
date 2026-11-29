/**
 * Tests de las Server Actions de socios.
 *
 * Se simulan sesión y base para comprobar las reglas que más fácil se rompen:
 * documento obligatorio al dar de alta, id inválido al editar, censo de duplicados
 * y permiso de administrador para desactivar. Ningún dato personal real aparece aquí.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ActionState } from "@/shared/lib/action-state";

// `vi.mock` se eleva al inicio del archivo: los mocks se crean con `vi.hoisted`.
const { staffSession, adminSession, revalidatePath, redirect, insert, update, maybeSingle, from } = vi.hoisted(() => ({
  staffSession: vi.fn(),
  adminSession: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  maybeSingle: vi.fn(),
  from: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/features/auth/server/session", () => ({
  getStaffSession: () => staffSession(),
  getAdminSession: () => adminSession(),
}));
vi.mock("@/shared/supabase/server", () => ({
  createServerSupabase: async () => ({ from }),
}));

const select = () => ({ eq: () => ({ maybeSingle }) });

import { createMember, setMemberActive, updateMember } from "./actions";

const ID = "11111111-1111-4111-8111-111111111111";
const IDLE: ActionState = { status: "idle" };

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const MEMBER = {
  nombre: "Carlos Prueba",
  telefono: "3001234567",
  documento: "55555555",
  rh: "O+",
};

beforeEach(() => {
  vi.clearAllMocks();
  staffSession.mockResolvedValue({ userId: ID });
  adminSession.mockResolvedValue(null);
  revalidatePath.mockImplementation(() => undefined);
  redirect.mockImplementation(() => undefined);
  from.mockImplementation(() => ({ insert, update, select }));
  insert.mockImplementation(() => ({ select: () => ({ single: async () => ({ data: { id: ID }, error: null }) }) }));
  update.mockImplementation(() => ({ eq: async () => ({ error: null }) }));
  maybeSingle.mockResolvedValue({ data: { autoriza_datos: false, peso_kg: null } });
});

describe("createMember", () => {
  it("devuelve error de sesión sin crear cliente ni insertar", async () => {
    staffSession.mockResolvedValue(null);

    const result = await createMember(IDLE, form(MEMBER));

    expect(result).toEqual({ status: "error", message: "Tu sesión terminó. Ingresa de nuevo." });
    expect(insert).not.toHaveBeenCalled();
  });

  it("exige documento para dar de alta y devuelve el error de campo", async () => {
    const values = { ...MEMBER, documento: "" };

    const result = await createMember(IDLE, form(values));

    expect(result.status).toBe("error");
    expect(result.fieldErrors?.documento?.[0]).toContain("documento");
    expect(insert).not.toHaveBeenCalled();
  });

  it("traduce un teléfono duplicado y conserva lo escrito", async () => {
    insert.mockImplementation(() => ({
      select: () => ({ single: async () => ({ data: null, error: { code: "23505", message: "duplicate key telefono" } }) }),
    }));

    const result = await createMember(IDLE, form(MEMBER));

    expect(result.status).toBe("error");
    expect(result.message).toBe("Ya existe un socio con ese teléfono.");
    expect(result.values?.telefono).toBe(MEMBER.telefono);
  });

  it("crea el socio, registra la fecha de consentimiento y redirige", async () => {
    const values = { ...MEMBER, autoriza_datos: "on" };

    await createMember(IDLE, form(values));

    expect(insert).toHaveBeenCalledTimes(1);
    const payload = insert.mock.calls[0][0];
    expect(payload).toMatchObject({ documento: MEMBER.documento, origen: "manual", creado_por: ID });
    expect(payload.autoriza_datos_fecha).toEqual(expect.any(String));
    expect(redirect).toHaveBeenCalledWith(`/panel/socios/${ID}?creado=1`);
  });
});

describe("updateMember", () => {
  it("rechaza un id que no es UUID antes de consultar", async () => {
    const result = await updateMember("no-es-uuid", IDLE, form(MEMBER));

    expect(result).toEqual({ status: "error", message: "Socio no encontrado." });
    expect(from).not.toHaveBeenCalled();
  });

  it("no guarda si el socio ya no existe", async () => {
    maybeSingle.mockResolvedValue({ data: null });

    const result = await updateMember(ID, IDLE, form(MEMBER));

    expect(result).toEqual({ status: "error", message: "Socio no encontrado." });
    expect(update).not.toHaveBeenCalled();
  });

  it("guarda los cambios y revalida las tres rutas del panel", async () => {
    const result = await updateMember(ID, IDLE, form(MEMBER));

    expect(result).toEqual({ status: "success", message: "Cambios guardados." });
    expect(update).toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/panel/socios");
    expect(revalidatePath).toHaveBeenCalledWith(`/panel/socios/${ID}`);
    expect(revalidatePath).toHaveBeenCalledWith("/panel");
  });
});

describe("setMemberActive", () => {
  it("impide desactivar socios a recepción", async () => {
    const result = await setMemberActive(ID, false);

    expect(result).toEqual({ status: "error", message: "Solo el administrador puede desactivar socios." });
    expect(update).not.toHaveBeenCalled();
  });

  it("desactiva con sesión de administrador y conserva la traza", async () => {
    adminSession.mockResolvedValue({ userId: ID });

    const result = await setMemberActive(ID, false);

    expect(result).toEqual({ status: "success", message: "Socio desactivado." });
    expect(update).toHaveBeenCalledWith({ activo: false });
    expect(revalidatePath).toHaveBeenCalledWith("/panel/socios");
  });
});
