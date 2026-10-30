import { describe, expect, it } from "vitest";
import { normalizeDocument, normalizeName, normalizePhone, normalizeRh, parseDecimal, parseYesNo } from "./normalize";

describe("normalizePhone", () => {
  it.each([
    ["3001234567", "+573001234567"],
    ["300 123 4567", "+573001234567"],
    ["300-123-4567", "+573001234567"],
    ["+57 300 123 4567", "+573001234567"],
    ["573001234567", "+573001234567"],
    ["0057 3001234567", "+573001234567"],
    [3001234567, "+573001234567"],
    ["6068851234", "+576068851234"],
  ])("%s → %s", (raw, expected) => {
    expect(normalizePhone(raw)).toBe(expected);
  });

  it.each(["", "12345", "30012345678", null, undefined, "abc"])("rejects %s", (raw) => {
    expect(normalizePhone(raw)).toBeNull();
  });
});

describe("normalizeDocument", () => {
  it.each([
    ["1032456789", "1032456789"],
    ["1.032.456.789", "1032456789"],
    ["1 032 456 789", "1032456789"],
    ["10324-56789", "1032456789"],
    [1032456789, "1032456789"],
    ["12345", "12345"],
    ["123456789012", "123456789012"],
  ])("%s → %s", (raw, expected) => {
    expect(normalizeDocument(raw)).toBe(expected);
  });

  it.each(["", "1234", "1234567890123", "abc123456", "123456a", null, undefined])("rejects %s", (raw) => {
    expect(normalizeDocument(raw)).toBeNull();
  });
});

describe("normalizeRh", () => {
  it.each([
    ["O+", "O+"],
    ["o+", "O+"],
    ["0+", "O+"],
    ["O positivo", "O+"],
    ["ab negativo", "AB-"],
    ["A -", "A-"],
    ["B pos", "B+"],
  ])("%s → %s", (raw, expected) => {
    expect(normalizeRh(raw)).toBe(expected);
  });

  it.each(["", "C+", "positivo", null])("rejects %s", (raw) => {
    expect(normalizeRh(raw)).toBeNull();
  });
});

describe("parseYesNo", () => {
  it("understands common spellings", () => {
    expect(parseYesNo("Sí")).toBe(true);
    expect(parseYesNo("x")).toBe(true);
    expect(parseYesNo("NO")).toBe(false);
    expect(parseYesNo("")).toBe(false);
    expect(parseYesNo("tal vez")).toBeNull();
  });
});

describe("parseDecimal", () => {
  it("accepts comma decimals and a kg suffix", () => {
    expect(parseDecimal("72,5")).toBe(72.5);
    expect(parseDecimal("80 kg")).toBe(80);
    expect(parseDecimal(65)).toBe(65);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("pesado")).toBeNull();
  });
});

describe("normalizeName", () => {
  it("trims, collapses spaces and capitalizes words", () => {
    expect(normalizeName("  juan   PÉREZ ")).toBe("Juan Pérez");
    expect(normalizeName("maría-josé ñañez")).toBe("María-José Ñañez");
  });
});
