import { describe, expect, it } from "vitest";
import { createStaffSchema, setUsernameSchema } from "./schemas";

const base = { nombre: "Laura", email: "l@s.co", rol: "recepcion", password: "fuerte123" };

describe("createStaffSchema", () => {
  it("normalizes the email and accepts both roles", () => {
    const parsed = createStaffSchema.parse({ nombre: " Laura ", email: " Laura@Spartacus.CO ", usuario: "", rol: "recepcion", password: "fuerte123" });
    expect(parsed).toEqual({ nombre: "Laura", email: "laura@spartacus.co", usuario: undefined, rol: "recepcion", password: "fuerte123" });
  });

  it("keeps an optional username lowercased", () => {
    expect(createStaffSchema.parse({ ...base, usuario: " Recepcion1 " }).usuario).toBe("recepcion1");
  });

  it("requires a real email and rejects an invalid username", () => {
    expect(createStaffSchema.safeParse({ ...base, email: "" }).success).toBe(false);
    expect(createStaffSchema.safeParse({ ...base, email: "recepcion1" }).success).toBe(false);
    expect(createStaffSchema.safeParse({ ...base, usuario: "no válido" }).success).toBe(false);
  });

  it("rejects short passwords and unknown roles", () => {
    expect(createStaffSchema.safeParse({ ...base, password: "123" }).success).toBe(false);
    expect(createStaffSchema.safeParse({ ...base, rol: "dueño" }).success).toBe(false);
  });
});

describe("setUsernameSchema", () => {
  const id = "8872d2f8-6f16-4b2a-b109-234d7b1d373e";

  it("accepts a username, or an empty one to remove it", () => {
    expect(setUsernameSchema.parse({ id, usuario: "Spartacus_Gym" }).usuario).toBe("spartacus_gym");
    expect(setUsernameSchema.parse({ id, usuario: "  " }).usuario).toBeUndefined();
  });

  it("rejects an invalid username or id", () => {
    expect(setUsernameSchema.safeParse({ id, usuario: "ab" }).success).toBe(false);
    expect(setUsernameSchema.safeParse({ id: "nope", usuario: "abc" }).success).toBe(false);
  });
});
