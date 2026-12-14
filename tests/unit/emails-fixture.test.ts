import { describe, expect, it } from "vitest";
import emails from "../../data/emails.json";

// Comprobación de humo: los datos de partida tienen la forma que describe el enunciado.
describe("data/emails.json", () => {
  it("contiene 50 correos con ids únicos y todos los campos", () => {
    expect(emails).toHaveLength(50);
    expect(new Set(emails.map((e) => e.id)).size).toBe(50);
    for (const e of emails) {
      expect(e.id).toMatch(/^MAIL-\d{3}$/);
      expect(Number.isNaN(Date.parse(e.received_at))).toBe(false);
      expect(e.from_email).toContain("@");
      expect(e.subject.length).toBeGreaterThan(0);
      expect(e.body.length).toBeGreaterThan(0);
    }
  });
});
