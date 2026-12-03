import { describe, expect, it } from "vitest";
import { ALL_TEMPLATES, PROFESSIONS, bridgePlan, templatesOf } from "@/lib/sales/config";

// Os modelos precisam passar nas regras da tabela (migration 0021).
describe("modelos de ecossistema por profissão", () => {
  it("cada profissão tem 3 funis com pontes entre eles", () => {
    expect(PROFESSIONS.map((p) => p.label)).toEqual(["Esteticista", "Médicos", "Enfermagem", "Odontologia", "Psicólogo", "Nutricionista"]);
    for (const p of PROFESSIONS) {
      const list = templatesOf(p.key);
      expect(list).toHaveLength(3);
      const br = bridgePlan(list.map((t) => t.key));
      for (const t of list) { expect(p.templates).toContain(br[t.key]); expect(br[t.key]).not.toBe(t.key); }
    }
  });

  it("ponte sugerida vale só se o funil vizinho também foi escolhido", () => {
    expect(bridgePlan(["pele", "rejuv"])).toEqual({ pele: "rejuv", rejuv: "pele" });
    expect(bridgePlan(["pele", "facial", "corpo"])).toEqual({ pele: "facial", facial: "pele", corpo: "pele" });
    expect(bridgePlan(["pele"])).toEqual({ pele: null });
  });

  it("as chaves são únicas e os valores respeitam o banco", () => {
    expect(new Set(ALL_TEMPLATES.map((t) => t.key)).size).toBe(ALL_TEMPLATES.length);
    for (const t of ALL_TEMPLATES) {
      expect(t.f.code).toMatch(/^[A-Z]{2,4}$/);
      expect(t.f.color).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(t.f.returnDays).toBeGreaterThanOrEqual(7);
      expect(t.f.returnDays).toBeLessThanOrEqual(730);
      expect(t.f.steps.map((s) => s.kind)).toEqual(["entry", "up", "ds1", "ds2"]);
      for (const s of t.f.steps) {
        expect(s.procedure.length).toBeGreaterThan(0);
        expect(s.procedure.length).toBeLessThanOrEqual(120);
        expect(s.minutes).toBeLessThanOrEqual(6000);
        expect(s.cost).toBeLessThan(s.price);
      }
    }
  });
});
