import { describe, expect, it } from "vitest";
import { createStaffSchema } from "./schemas";

describe("createStaffSchema", () => {
  it("normalizes the email and accepts both roles", () => {
    const parsed = createStaffSchema.parse({ nombre: " Laura ", email: " Laura@Spartacus.CO ", rol: "recepcion", password: "fuerte123" });
    expect(parsed).toEqual({ nombre: "Laura", email: "laura@spartacus.co", rol: "recepcion", password: "fuerte123" });
  });

  it("rejects short passwords and unknown roles", () => {
    expect(createStaffSchema.safeParse({ nombre: "Laura", email: "l@s.co", rol: "recepcion", password: "123" }).success).toBe(false);
    expect(createStaffSchema.safeParse({ nombre: "Laura", email: "l@s.co", rol: "dueño", password: "fuerte123" }).success).toBe(false);
  });
});
