import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN, FUNNEL_TEMPLATES, defaultRules } from "@/lib/sales/config";
import { buildModel, metrics, period } from "@/lib/sales/engine";
import { journeys, matchesOf } from "@/lib/sales/focus";
import { demoSalesData } from "@/lib/sales/demo";
import type { SalesData, SalesFunnel } from "@/lib/sales/types";

const NOW = "2026-12-03T15:00:00.000Z";
const day = (n: number, h = 10) => new Date(Date.parse("2026-12-03T00:00:00Z") + n * 86400000 + (h + 3) * 3600000).toISOString();
const funnels: SalesFunnel[] = FUNNEL_TEMPLATES.slice(0, 2).map((t, i) => ({ ...t.f, id: t.key, position: i, active: true, bridgeTo: t.f.bridgeKey ?? null }));
const data = (over: Partial<SalesData>): SalesData => ({
  available: true, demo: false, canEdit: true, orgName: "C", now: NOW, funnels, offers: [], appts: [], patients: [],
  plan: { ...DEFAULT_PLAN }, members: [], rules: defaultRules(), followups: [], procedures: [], ...over,
});
const appt = (id: string, p: string, proc: string, at: string, status = "done", isReturn = false) => ({ id, patientId: p, patientName: p, procedure: proc, at, status, isReturn });
const offer = (id: string, p: string, kind: "up" | "ds1", accepted: boolean, at: string) => ({
  id, funnelId: "pele", kind, appointmentId: null, patientId: p, patientName: p, accepted, price: 280, cost: 0, minutes: 30, reason: accepted ? null : "Preço", via: "agenda" as const, at,
});

describe("foco no funil: percurso de cada paciente", () => {
  const entry = funnels[0].steps.find((s) => s.kind === "entry")!.procedure;
  const m = buildModel(data({
    appts: [
      appt("a1", "ana", entry, day(-60)),     // ana: entrou antes, fechou upsell no período
      appt("b1", "bia", entry, day(-50)),     // bia: entrou antes, só voltou no período
      appt("b2", "bia", entry, day(-5)),
      appt("c1", "cris", entry, day(-4)),     // cris: só a primeira consulta
      appt("d1", "duda", entry, day(-3)),     // duda: recusou a oferta
      appt("e1", "eva", "Sessão de manutenção", day(-2), "done", true), // eva: visita de retorno fora dos funis
      appt("e0", "eva", entry, day(-90)),
      appt("c2", "cris", entry, day(4), "confirmed"), // próximo horário da cris
    ],
    offers: [offer("o1", "ana", "up", true, day(-6)), offer("o2", "duda", "up", false, day(-3, 11))],
  }));
  const p = period("mes", m.today);
  const j = journeys(m, "pele", p.from, p.to);
  const by = Object.fromEntries(j.map((x) => [x.p, x]));

  it("classifica quem fechou mais, só retorno, só a primeira consulta e quem disse não", () => {
    expect(by.ana.outcome).toBe("more");
    expect(by.ana.bought.length).toBe(1);
    expect(by.bia.outcome).toBe("ret");
    expect(by.cris.outcome).toBe("entry");
    expect(by.duda.outcome).toBe("no");
    expect(by.eva.outcome).toBe("ret");
  });

  it("guarda o percurso inteiro, conta o que é de antes do período e mostra o próximo horário", () => {
    expect(by.bia.ev.length).toBe(2);
    expect(by.bia.before).toBe(1);
    expect(by.cris.next).toBe(m.today + 4);
    expect(by.bia.next).toBeNull();
  });

  it("a exemplo tem percursos e funis que casam pela ponte", () => {
    const d = buildModel(demoSalesData(NOW));
    const pp = period("mes", d.today), mm = metrics(d, pp.from, pp.to);
    const f = d.funnels.find((x) => x.bridgeTo)!;
    expect(journeys(d, f.id, pp.from, pp.to).length).toBeGreaterThan(0);
    expect(matchesOf(d, mm, f.id).map((x) => x.id)).toContain(f.bridgeTo);
  });
});
