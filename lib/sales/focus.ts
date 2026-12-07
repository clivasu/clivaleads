import { stepOf, type Ev, type Metrics, type Model } from "./engine";
import type { StepKind } from "./types";

// Foco num funil: o percurso de cada paciente que passou por ele no período
// e o que aconteceu com ela (fechou mais procedimento, só retorno, só a
// primeira consulta, disse não ou só recebeu mensagem).

export type Outcome = "more" | "ret" | "entry" | "no" | "touch";
export const OUTCOMES: Outcome[] = ["more", "ret", "entry", "no", "touch"];

export interface Journey {
  p: string;
  name: string;
  outcome: Outcome;
  ev: Ev[];          // percurso inteiro na clínica até o fim do período (sem as mensalidades do plano)
  before: number;    // quantos passos são de antes do período
  bought: string[];  // o que fechou no período, além da primeira consulta deste funil
  next: number | null; // próximo horário marcado (dia)
  spent: number;     // total gasto na clínica até o fim do período
  last: number;      // último dia com algo no período
}

// Procedimento de um evento (porta de entrada, retorno, oferta ou venda direta).
export function procOf(model: Model, e: Pick<Ev, "f" | "k" | "n">): string {
  const f = model.byId.get(e.f);
  if (!f) return "";
  if (e.k === "entry" || e.k === "return") return stepOf(f, "entry")?.procedure ?? "";
  if (e.k === "offer" || e.k === "direct") return stepOf(f, e.n as StepKind)?.procedure ?? "";
  return "";
}

export function journeys(model: Model, fid: string, from: number, to: number): Journey[] {
  const touched = new Set<string>();
  for (const e of model.ev) {
    if (e.d >= to) break;
    if (e.d >= from && (e.f === fid || (e.k === "bridge" && e.to === fid))) touched.add(e.p);
  }
  const by = new Map<string, Ev[]>();
  const spent = new Map<string, number>();
  for (const e of model.ev) {
    if (e.d >= to) break;
    if (!touched.has(e.p)) continue;
    if (e.v) spent.set(e.p, (spent.get(e.p) ?? 0) + e.v);
    if (e.k === "plan") continue; // mensalidade: entra no total, não no percurso
    const l = by.get(e.p) ?? [];
    l.push(e);
    by.set(e.p, l);
  }
  const out: Journey[] = [];
  for (const [p, all] of by) {
    const ev = [...all].sort((a, b) => a.d - b.d || (a.t ?? 0) - (b.t ?? 0));
    const inP = ev.filter((e) => e.d >= from);
    const bought: string[] = [];
    for (const e of inP) {
      if ((e.k === "offer" && e.a) || e.k === "direct" || (e.k === "entry" && e.f !== fid)) { const x = procOf(model, e); if (x) bought.push(x); }
      else if (e.k === "planjoin") bought.push(model.plan.name);
    }
    const has = (fn: (e: Ev) => boolean) => inP.some(fn);
    const outcome: Outcome = bought.length ? "more"
      : has((e) => e.k === "offer" && !e.a) ? "no"
      : has((e) => e.k === "return" || e.k === "visit") ? "ret"
      : has((e) => e.k === "entry") ? "entry"
      : "touch";
    out.push({
      p, name: model.people.get(p)?.name ?? "", outcome, ev, before: ev.length - inP.length,
      bought: [...new Set(bought)], next: model.future.get(p) ?? null, spent: spent.get(p) ?? 0,
      last: inP.reduce((a, e) => Math.max(a, e.d), -Infinity),
    });
  }
  return out.sort((a, b) => b.last - a.last || a.name.localeCompare(b.name));
}

// Funis que casam com este: ponte de um para o outro (configurada ou feita no período).
export function matchesOf(model: Model, m: Metrics | null, fid: string): { id: string; n: number }[] {
  const ids = new Set<string>();
  const f = model.byId.get(fid);
  if (f?.bridgeTo && model.byId.has(f.bridgeTo)) ids.add(f.bridgeTo);
  for (const x of model.funnels) if (x.bridgeTo === fid) ids.add(x.id);
  const n = (id: string) => (m?.br[`${fid}>${id}`] ?? 0) + (m?.br[`${id}>${fid}`] ?? 0);
  if (m) for (const k of Object.keys(m.br)) { const [a, b] = k.split(">"); if (a === fid && model.byId.has(b)) ids.add(b); if (b === fid && model.byId.has(a)) ids.add(a); }
  ids.delete(fid);
  return [...ids].map((id) => ({ id, n: n(id) })).sort((a, b) => b.n - a.n);
}
