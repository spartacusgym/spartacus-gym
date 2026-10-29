import { describe, expect, it } from "vitest";
import { formatCOP } from "./format";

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
