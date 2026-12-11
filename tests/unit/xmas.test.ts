import { describe, expect, it } from "vitest";
import { XMAS_SCRIPT } from "@/lib/xmas";

// Roda o mesmo script que vai na página, com a data que a gente escolher.
function xmasOn(iso: string): boolean {
  let on = false;
  class FakeDate extends Date { constructor() { super(iso); } }
  const doc = { documentElement: { setAttribute: (k: string) => { on = k === "data-xmas"; } } };
  new Function("Date", "document", XMAS_SCRIPT)(FakeDate, doc);
  return on;
}

describe("clima de Natal", () => {
  it("liga de 1º de dezembro a 6 de janeiro e desliga sozinho", () => {
    expect(xmasOn("2026-11-30T23:00:00")).toBe(false);
    expect(xmasOn("2026-12-01T00:30:00")).toBe(true);
    expect(xmasOn("2026-12-25T12:00:00")).toBe(true);
    expect(xmasOn("2027-01-06T23:00:00")).toBe(true);
    expect(xmasOn("2027-01-07T00:30:00")).toBe(false);
    expect(xmasOn("2027-07-01T12:00:00")).toBe(false);
  });
});
