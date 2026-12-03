import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN, FUNNEL_TEMPLATES, defaultRules } from "@/lib/sales/config";
import { buildModel, dayOf, followupQueue, metrics, period } from "@/lib/sales/engine";
import { demoSalesData } from "@/lib/sales/demo";
import type { SalesData, SalesFunnel } from "@/lib/sales/types";

const NOW = "2026-12-03T15:00:00.000Z"; // 12h em Brasília
const day = (n: number, h = 10) => new Date(Date.parse("2026-12-03T00:00:00Z") + n * 86400000 + (h + 3) * 3600000).toISOString();
const funnels: SalesFunnel[] = FUNNEL_TEMPLATES.slice(0, 2).map((t, i) => ({ ...t.f, id: t.key, position: i, active: true, bridgeTo: t.f.bridgeKey ?? null }));

function data(over: Partial<SalesData>): SalesData {
  return {
    available: true, demo: false, canEdit: true, orgName: "C", now: NOW, funnels, offers: [], appts: [], patients: [],
    plan: { ...DEFAULT_PLAN }, members: [], rules: defaultRules(), followups: [], procedures: [], ...over,
  };
}
const appt = (id: string, p: string, proc: string, at: string, status = "done") => ({ id, patientId: p, patientName: p, procedure: proc, at, status });
const offer = (id: string, p: string, f: string, kind: "up" | "ds1" | "ds2", accepted: boolean, at: string, reason: string | null = null) => ({
  id, funnelId: f, kind, appointmentId: null, patientId: p, patientName: p, accepted, price: kind === "up" ? 280 : kind === "ds1" ? 190 : 90, cost: 0, minutes: 30, reason, via: "agenda" as const, at,
});

describe("motor do ecossistema de funis", () => {
  it("entrada, oferta aceita, execução sem contar duas vezes e venda direta", () => {
    const m = buildModel(data({
      patients: [{ id: "ana", name: "Ana Souza", phone: "61999990000", source: "Instagram", createdAt: day(-20) }],
      appts: [
        appt("a1", "ana", "Limpeza de pele", day(-10)),
        appt("a2", "ana", "Peeling superficial", day(-5)), // executa o downsell aceito
        appt("b1", "bia", "Peeling químico", day(-4)),     // venda direta
        appt("c1", "cris", "Limpeza de pele", day(-3), "cancelled"),
        appt("d1", "ana", "Limpeza de pele", day(2), "confirmed"), // futuro
      ],
      offers: [offer("o1", "ana", "pele", "up", false, day(-10, 11)), offer("o2", "ana", "pele", "ds1", true, day(-10, 11))],
    }));
    const p = period("mes", m.today);
    const r = metrics(m, p.from, p.to);
    expect(r.rev).toBe(150 + 190 + 280);
    expect(r.F.pele.ent).toBe(1);
    expect(r.F.pele.steps.find((s) => s.kind === "up")).toMatchObject({ n: 1, a: 0 });
    expect(r.F.pele.steps.find((s) => s.kind === "ds1")).toMatchObject({ n: 1, a: 1 });
    expect(r.src.Instagram.n).toBe(1);
    expect(m.future.get("ana")).toBe(dayOf(day(2)));
    expect(m.cancelled).toHaveLength(1);
  });

  it("ponte entre funis, retorno e plano mensal", () => {
    const m = buildModel(data({
      patients: [{ id: "ana", name: "Ana", phone: "", source: "Indicação", createdAt: day(-100) }],
      appts: [
        appt("a1", "ana", "Limpeza de pele", day(-90)),
        appt("a2", "ana", "Limpeza de pele", day(-60)),          // retorno
        appt("a3", "ana", "Consulta de avaliação", day(-50)),    // entra no Rejuvenescimento pela ponte
      ],
      members: [{ id: "m1", patientId: "ana", fromFunnelId: "pele", price: 189, startedAt: "2026-10-15", endedAt: null }],
    }));
    const r = metrics(m, m.today - 120, m.today + 1);
    expect(r.br["pele>rejuv"]).toBe(1);
    expect(r.node["pele:ret"].n).toBe(1);
    expect(r.F.rejuv.ent).toBe(1);
    expect(r.src["Ponte entre funis"].n).toBe(1);
    expect(r.planRev).toBe(189 * 2); // 15/out e 15/nov
    expect(r.planActive).toBe(1);
    expect(r.mrr).toBe(189);
  });

  it("gargalo usa só etapas com 3 ofertas ou mais", () => {
    const offers = [
      ...[0, 1, 2, 3].map((i) => offer(`u${i}`, `p${i}`, "pele", "up", i === 0, day(-5))),
      offer("d", "p9", "pele", "ds2", false, day(-5)),
    ];
    const m = buildModel(data({ offers }));
    const r = metrics(m, m.today - 30, m.today + 1);
    expect(r.F.pele.hot).toBe("up");
  });

  it("fila de follow-up: pós-procedimento, reaquecer e retorno; envio registrado sai da fila", () => {
    const base = {
      patients: [
        { id: "ana", name: "Ana Souza", phone: "61999990000", source: "", createdAt: day(-60) },
        { id: "bia", name: "Bia Lima", phone: "", source: "", createdAt: day(-60) },
        { id: "cris", name: "Cris", phone: "", source: "", createdAt: day(-60) },
      ],
      appts: [appt("a1", "ana", "Limpeza de pele", day(-3)), appt("b1", "bia", "Limpeza de pele", day(-15)), appt("c1", "cris", "Limpeza de pele", day(-35))],
      offers: [offer("o1", "ana", "pele", "up", true, day(-3, 11)), offer("o2", "bia", "pele", "ds2", false, day(-15, 11), "Preço")],
    };
    const q = followupQueue(buildModel(data(base)));
    expect(q.find((x) => x.rule === "posfu")?.name).toBe("Ana Souza");
    expect(q.find((x) => x.rule === "posfu")?.message).toContain("Ana");
    const re = q.find((x) => x.rule === "reheat");
    expect(re?.name).toBe("Bia Lima");
    expect(re?.message).toContain("3 vezes sem juros"); // mensagem do motivo Preço
    expect(q.some((x) => x.rule === "ret" && x.name === "Cris")).toBe(true);

    const q2 = followupQueue(buildModel(data({ ...base, followups: [{ id: "f1", patientId: "ana", patientName: "Ana Souza", rule: "posfu", at: NOW }] })));
    expect(q2.some((x) => x.rule === "posfu")).toBe(false);
    const off = followupQueue(buildModel(data({ ...base, rules: defaultRules().map((r) => (r.rule === "reheat" ? { ...r, enabled: false } : r)) })));
    expect(off.some((x) => x.rule === "reheat")).toBe(false);
  });

  it("dados de exemplo geram números coerentes em todos os períodos", () => {
    const m = buildModel(demoSalesData(NOW));
    for (const k of ["hoje", "semana", "mes", "ano"] as const) {
      const p = period(k, m.today);
      const r = metrics(m, p.from, p.to);
      expect(Number.isFinite(r.rev) && Number.isFinite(r.ph) && Number.isFinite(r.ticket)).toBe(true);
      if (k !== "hoje") expect(r.rev).toBeGreaterThan(0);
    }
    const year = metrics(m, m.today - 364, m.today + 1);
    expect(year.planActive).toBeGreaterThan(0);
    expect(Object.keys(year.br).length).toBeGreaterThan(0);
    expect(year.single.length).toBeGreaterThan(0);
    expect(followupQueue(m).length).toBeGreaterThan(0);
  });
});
