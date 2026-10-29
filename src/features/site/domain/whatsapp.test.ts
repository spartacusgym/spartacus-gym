import { describe, expect, it } from "vitest";
import { ENROLL_MESSAGE, planInterestMessage, whatsappLink } from "./whatsapp";

describe("whatsappLink", () => {
  it("builds a wa.me link with the country code from a stored or typed number", () => {
    expect(whatsappLink("+573001234567")).toBe("https://wa.me/573001234567");
    expect(whatsappLink("300 123 4567")).toBe("https://wa.me/573001234567");
  });

  it("encodes the pre-written message", () => {
    expect(whatsappLink("+573001234567", planInterestMessage("Plan Full"))).toBe(
      "https://wa.me/573001234567?text=Hola%2C%20quiero%20informaci%C3%B3n%20del%20Plan%20Full",
    );
    expect(whatsappLink("+573001234567", ENROLL_MESSAGE)).toContain("?text=Hola%2C%20quiero%20inscribirme");
  });

  it("returns null when there is no usable number so the buttons can be hidden", () => {
    expect(whatsappLink(null)).toBeNull();
    expect(whatsappLink(undefined, "Hola")).toBeNull();
    expect(whatsappLink("")).toBeNull();
    expect(whatsappLink("12345")).toBeNull();
  });
});

describe("planInterestMessage", () => {
  it("names the plan", () => {
    expect(planInterestMessage("Plan 3 veces por semana")).toBe("Hola, quiero información del Plan 3 veces por semana");
  });
});
