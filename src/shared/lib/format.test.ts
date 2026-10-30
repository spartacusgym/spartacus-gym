import { describe, expect, it } from "vitest";
import { formatCOP, formatLongDate, formatTime } from "./format";

describe("formatCOP", () => {
  // Intl separates the symbol with a non-breaking space; compare with normal spaces.
  const plain = (value: number) => formatCOP(value).replace(/\s/g, " ");

  it("formats pesos with dot thousands and no decimals", () => {
    expect(plain(90000)).toBe("$ 90.000");
    expect(plain(350000)).toBe("$ 350.000");
    expect(plain(1250000)).toBe("$ 1.250.000");
  });

  it("formats zero", () => {
    expect(plain(0)).toBe("$ 0");
  });
});

describe("formatLongDate", () => {
  it("spells the date out in Spanish", () => {
    expect(formatLongDate("2026-11-10")).toBe("10 de noviembre de 2026");
    expect(formatLongDate("2027-01-01")).toBe("1 de enero de 2027");
  });

  it("ignores a time part", () => {
    expect(formatLongDate("2026-12-31T23:30:00-05:00")).toBe("31 de diciembre de 2026");
  });
});

describe("formatTime", () => {
  // Intl uses non-breaking spaces and may print "a. m." or "a.m."; compare on letters and digits only.
  const plain = (iso: string) => formatTime(iso).replace(/[^0-9:apm]/gi, "").toLowerCase();

  it("shows the hour in Colombia time (UTC-5), not UTC", () => {
    expect(plain("2026-10-30T10:42:00Z")).toBe("5:42am");
    expect(plain("2026-10-30T22:05:00Z")).toBe("5:05pm");
  });
});
