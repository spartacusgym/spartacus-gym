import { describe, expect, it } from "vitest";
import { classifyLoginIdentifier, loginIdentifierSchema, optionalUsernameSchema } from "./login-identifier";

describe("classifyLoginIdentifier", () => {
  it("recognizes a username, ignoring case and spaces", () => {
    expect(classifyLoginIdentifier("spartacus_gym")).toEqual({ kind: "username", value: "spartacus_gym" });
    expect(classifyLoginIdentifier("  Spartacus_Gym ")).toEqual({ kind: "username", value: "spartacus_gym" });
    expect(classifyLoginIdentifier("ana.perez-2")).toEqual({ kind: "username", value: "ana.perez-2" });
  });

  it("recognizes an email, lowercased", () => {
    expect(classifyLoginIdentifier(" Dueno@SpartacusGym.co ")).toEqual({ kind: "email", value: "dueno@spartacusgym.co" });
  });

  it("rejects usernames that are too short, too long or use other characters", () => {
    for (const bad of ["ab", "a".repeat(31), "_inicio", "con espacio", "ñandú", "a/b", "", "   "]) {
      expect(classifyLoginIdentifier(bad)).toBeNull();
    }
    expect(classifyLoginIdentifier("abc")).not.toBeNull();
    expect(classifyLoginIdentifier("a".repeat(30))).not.toBeNull();
  });

  it("rejects malformed emails", () => {
    for (const bad of ["@spartacus.co", "ana@", "ana@@spartacus.co", "ana @spartacus.co"]) {
      expect(classifyLoginIdentifier(bad)).toBeNull();
    }
  });
});

describe("loginIdentifierSchema", () => {
  it("outputs the classified identifier", () => {
    expect(loginIdentifierSchema.parse("Spartacus_Gym")).toEqual({ kind: "username", value: "spartacus_gym" });
    expect(loginIdentifierSchema.parse("dueno@spartacusgym.co")).toEqual({ kind: "email", value: "dueno@spartacusgym.co" });
  });

  it("reports an empty field and an invalid one with their own message", () => {
    const empty = loginIdentifierSchema.safeParse("   ");
    const invalid = loginIdentifierSchema.safeParse("no válido!");
    expect(empty.error?.issues[0]?.message).toBe("Escribe tu usuario o correo.");
    expect(invalid.error?.issues[0]?.message).toBe("Escribe tu usuario o un correo válido.");
  });
});

describe("optionalUsernameSchema", () => {
  it("treats an empty value as no username and lowercases the rest", () => {
    expect(optionalUsernameSchema.parse("   ")).toBeUndefined();
    expect(optionalUsernameSchema.parse("")).toBeUndefined();
    expect(optionalUsernameSchema.parse(" Recepcion1 ")).toBe("recepcion1");
  });

  it("rejects values outside the pattern", () => {
    for (const bad of ["ab", "con espacio", "a".repeat(31), "-inicio"]) {
      expect(optionalUsernameSchema.safeParse(bad).success).toBe(false);
    }
  });
});
