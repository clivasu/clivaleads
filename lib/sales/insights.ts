import { dayOfYmd, emptySel, monthOf, monthStart, type Metrics, type Model, type ProStat, type SelStat } from "./engine";
import type { SalesFunnel, SalesPro, SalesSeller } from "./types";

// Leituras do painel feitas sobre o motor: equipe de vendas, médicos e meta.

/* --------------------------------- equipe --------------------------------- */

export interface SellerRow {
  t: SalesSeller; s: SelStat;
  touch: number;      // atendimentos: paciente atendida num dia (oferta, follow-up ou horário marcado)
  conv: number;       // aceitas ÷ ofertas
  commission: number; // comissão sobre o vendido no período
  cost: number;       // custo fixo proporcional ao período + comissão
  perTouch: number;   // custo por atendimento
}
export interface TeamView {
  rows: SellerRow[]; humans: SellerRow[]; ai: SellerRow[];
  best: SellerRow | null; worst: SellerRow | null; // entre as pessoas (precisa de 2 ou mais)
  humanPerTouch: number; // quanto custa um atendimento feito por uma pessoa
  aiTouch: number; aiCost: number; aiSold: number;
  aiSaved: number;       // atendimentos da IA × custo de um atendimento humano − custo da IA
  aiEquiv: number;       // a IA atende como quantas pessoas da equipe
  days: number;
  orphan: SelStat | null; // ofertas e envios sem responsável marcado
}

export function teamView(model: Model, m: Metrics): TeamView {
  const days = Math.max(1, m.to - m.from);
  const rows: SellerRow[] = model.team.map((t) => {
    const s = m.sel[t.id] ?? emptySel();
    const touch = s.touch.size;
    const commission = (s.sold * t.commissionPct) / 100;
    const cost = (t.monthlyCost * days) / 30 + commission;
    return { t, s, touch, conv: s.offers ? s.acc / s.offers : 0, commission, cost, perTouch: touch ? cost / touch : 0 };
  }).filter((r) => r.t.active || r.touch || r.s.offers);
  const humans = rows.filter((r) => r.t.kind === "human"), ai = rows.filter((r) => r.t.kind === "ai");
  const ranked = [...humans].sort((a, b) => b.s.sold - a.s.sold || b.s.acc - a.s.acc);
  const two = ranked.length >= 2 && ranked[0].s.sold > ranked[ranked.length - 1].s.sold;
  const hTouch = humans.reduce((a, r) => a + r.touch, 0), hCost = humans.reduce((a, r) => a + r.cost, 0);
  const humanPerTouch = hTouch ? hCost / hTouch : 0;
  const aiTouch = ai.reduce((a, r) => a + r.touch, 0), aiCost = ai.reduce((a, r) => a + r.cost, 0), aiSold = ai.reduce((a, r) => a + r.s.sold, 0);
  const avgHuman = humans.length ? hTouch / humans.length : 0;
  const o = m.sel[""];
  return {
    rows, humans, ai, best: two ? ranked[0] : null, worst: two ? ranked[ranked.length - 1] : null,
    humanPerTouch, aiTouch, aiCost, aiSold,
    aiSaved: humanPerTouch ? aiTouch * humanPerTouch - aiCost : 0,
    aiEquiv: avgHuman ? aiTouch / avgHuman : 0,
    days, orphan: o && (o.offers || o.fu) ? o : null,
  };
}

/* --------------------------------- médicos --------------------------------- */

export type Quad = "mm" | "lm" | "ml" | "ll"; // atende (m)ais/(l)menos · vende (m)ais/(l)menos
export const QUAD_LABEL: Record<Quad, string> = {
  mm: "Atende mais e vende mais",
  lm: "Atende menos e vende mais",
  ml: "Atende mais e vende menos",
  ll: "Atende menos e vende menos",
};
export interface ProRow { p: SalesPro; s: ProStat; funnels: SalesFunnel[]; profit: number; ph: number; ticket: number; conv: number; q: Quad | null }
export interface ProView { rows: ProRow[]; avgN: number; avgRev: number; topRev: ProRow | null; topN: ProRow | null; lowN: ProRow | null; topProfit: ProRow | null; topPh: ProRow | null }

const emptyPro = (): ProStat => ({ n: 0, pts: new Set(), rev: 0, cost: 0, min: 0, offers: 0, acc: 0, ent: 0 });

export function proView(model: Model, m: Metrics): ProView {
  const rows: ProRow[] = model.pros.map((p) => {
    const s = m.pro[p.id] ?? emptyPro(), profit = s.rev - s.cost;
    return { p, s, funnels: model.funnels.filter((f) => f.professionalId === p.id), profit, ph: s.min ? profit / (s.min / 60) : 0, ticket: s.n ? s.rev / s.n : 0, conv: s.offers ? s.acc / s.offers : 0, q: null };
  }).filter((r) => r.s.n > 0 || r.s.rev > 0 || r.funnels.length);
  const act = rows.filter((r) => r.s.n > 0 || r.s.rev > 0);
  const avgN = act.length ? act.reduce((a, r) => a + r.s.n, 0) / act.length : 0;
  const avgRev = act.length ? act.reduce((a, r) => a + r.s.rev, 0) / act.length : 0;
  if (act.length >= 2) for (const r of act) r.q = `${r.s.n >= avgN ? "m" : "l"}${r.s.rev >= avgRev ? "m" : "l"}` as Quad;
  const by = (f: (r: ProRow) => number, dir = 1) => (act.length >= 2 ? [...act].sort((a, b) => dir * (f(b) - f(a)))[0] : null);
  rows.sort((a, b) => b.s.rev - a.s.rev);
  return { rows, avgN, avgRev, topRev: by((r) => r.s.rev), topN: by((r) => r.s.n), lowN: by((r) => r.s.n, -1), topProfit: by((r) => r.profit), topPh: by((r) => r.ph) };
}

/* ---------------------------------- meta ---------------------------------- */

export interface GoalView {
  target: number; targetMi: number; curMi: number;
  run: number;          // faturamento dos últimos 30 dias (ritmo atual)
  progress: number;     // run ÷ meta
  monthsLeft: number;   // meses até o mês da meta (0 = é este mês)
  needGrowth: number | null; // crescimento por mês necessário a partir do ritmo atual
  months: { mi: number; v: number; partial: boolean }[]; // realizado por mês (até 8)
  slope: number | null; // tendência por mês (mínimos quadrados nos meses fechados)
  projected: number | null; // tendência no mês da meta
  ahead: number;        // horários já marcados daqui até o fim do mês da meta
}

export function goalView(model: Model): GoalView | null {
  const g = model.goal;
  if (!g || !(g.target > 0)) return null;
  const today = model.today, curMi = monthOf(today), targetMi = monthOf(dayOfYmd(g.month));
  const byMonth = new Map<number, number>();
  let run = 0;
  for (const e of model.ev) {
    if (e.d > today) break;
    if (!e.v) continue;
    const mi = monthOf(e.d);
    byMonth.set(mi, (byMonth.get(mi) ?? 0) + e.v);
    if (e.d >= today - 29) run += e.v;
  }
  const first = Math.max(monthOf(model.firstDay), curMi - 7);
  const months: GoalView["months"] = [];
  for (let mi = first; mi <= curMi; mi++) if (byMonth.has(mi) || mi === curMi) months.push({ mi, v: byMonth.get(mi) ?? 0, partial: mi === curMi });
  // o primeiro mês com dado pode estar incompleto: fica de fora da tendência
  const full = months.filter((x) => !x.partial && monthStart(x.mi) >= model.firstDay).slice(-6);
  let slope: number | null = null, projected: number | null = null;
  if (full.length >= 3) {
    const n = full.length, mx = full.reduce((a, x) => a + x.mi, 0) / n, my = full.reduce((a, x) => a + x.v, 0) / n;
    const sxx = full.reduce((a, x) => a + (x.mi - mx) ** 2, 0), sxy = full.reduce((a, x) => a + (x.mi - mx) * (x.v - my), 0);
    slope = sxx ? sxy / sxx : 0;
    projected = Math.max(0, my + slope * (targetMi - mx));
  }
  const monthsLeft = targetMi - curMi;
  let ahead = 0;
  for (const [mi, n] of model.bookedN) if (mi <= targetMi) ahead += n;
  return {
    target: g.target, targetMi, curMi, run, progress: run / g.target, monthsLeft,
    needGrowth: monthsLeft > 0 && run > 0 ? (g.target / run) ** (1 / monthsLeft) - 1 : null,
    months, slope, projected, ahead,
  };
}
