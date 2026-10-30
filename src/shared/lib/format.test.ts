import { describe, expect, it } from "vitest";
import { formatCOP, formatLongDate } from "./format";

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
