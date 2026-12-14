import { BRIDGE_SOURCE, NO_SOURCE, REASON_MSG, REASON_TIPS, RULE_META, defaultRules, fillMsg, firstName, normProc } from "./config";
import type { AiConv, FollowupLog, OfferKind, PlanConfig, PlanMember, RuleConfig, RuleKey, SalesData, SalesFunnel, SalesGoal, SalesPro, SalesSeller, SalesStep, StepKind } from "./types";

// Motor do ecossistema de funis: transforma agenda, ofertas, plano e envios
// em eventos por dia e calcula os números de qualquer período.
//
// Como a Cliva conta:
// - Entrada: atendimento (passado, não cancelado) cujo procedimento é a entrada
//   de um funil. A primeira vez da paciente no funil é entrada; as seguintes, retorno.
// - Oferta aceita é venda (valor do dia da oferta). O atendimento que executa a
//   oferta aceita não soma de novo. Atendimento de upsell/downsell sem oferta
//   aceita antes é venda direta.
// - Ponte: a paciente que já passou por um funil e entra em outro.
// - Plano: cada assinante gera a mensalidade todo mês, no dia em que entrou.
// Dias no fuso de Brasília (UTC-3, sem horário de verão).

export const DAY = 86400000;
const BR = 3 * 3600000;
export const dayOf = (iso: string) => Math.floor((Date.parse(iso) - BR) / DAY);
export const dayOfYmd = (ymd: string) => Math.floor(Date.parse(`${ymd}T00:00:00Z`) / DAY);
export const ymdOf = (d: number) => new Date(d * DAY).toISOString().slice(0, 10);
export const monthOf = (d: number) => { const s = ymdOf(d); return Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7)) - 1; };
export const monthStart = (mi: number) => dayOfYmd(`${Math.floor(mi / 12)}-${String((mi % 12) + 1).padStart(2, "0")}-01`);
export const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const dLab = (d: number) => { const s = ymdOf(d); return `${Number(s.slice(8, 10))} ${MONTHS[Number(s.slice(5, 7)) - 1].slice(0, 3)}`; };
export const mLab = (mi: number) => `${MONTHS[mi % 12].slice(0, 3)} ${String(Math.floor(mi / 12)).slice(2)}`;

// "deal": a IA fechou no WhatsApp (só em model.ai.deals; o faturamento vem da agenda e das ofertas).
export type EvKind = "entry" | "return" | "direct" | "visit" | "offer" | "reason" | "fu" | "bridge" | "planjoin" | "plan" | "planend" | "deal";
export interface Ev {
  d: number;
  t?: number;     // hora exata (ms), quando houver: usada para reviver o dia
  p: string;      // chave da paciente
  f: string;      // funil ('' = fora dos funis)
  k: EvKind;
  n: string;      // etapa/nó: entry, up, ds1, ds2, ret, reason, posfu…
  a?: boolean;    // oferta aceita / follow-up com volta
  v: number;      // faturamento
  c: number;      // custo
  m: number;      // minutos de cadeira
  s: string;      // origem
  r?: string;     // motivo do não
  to?: string;    // ponte: funil de destino
  via?: string;
  pr?: string;    // médico (profissional da Agenda)
  sl?: string;    // quem vendeu ou enviou (equipe de vendas)
}

export interface Person { key: string; id: string | null; name: string; phone: string; source: string }

export interface Model {
  now: number;
  today: number;
  firstDay: number;
  funnels: SalesFunnel[];
  byId: Map<string, SalesFunnel>;
  ev: Ev[];
  people: Map<string, Person>;
  visits: Map<string, number[]>;
  funnelsOf: Map<string, string[]>; // funis da paciente, em ordem de entrada
  lastFunnel: Map<string, string>;
  future: Map<string, number>;      // próximo horário marcado (dia)
  upcoming: { p: string; d: number; procedure: string }[];
  cancelled: { p: string; d: number; procedure: string }[];
  plan: PlanConfig;
  members: PlanMember[];
  rules: Record<RuleKey, RuleConfig>;
  logs: { p: string; rule: RuleKey; d: number }[];
  unmatched: { procedure: string; n: number }[];
  topSources: Map<string, string[]>; // origens mais comuns por funil
  team: SalesSeller[];
  pros: SalesPro[];
  goal: SalesGoal | null;
  books: { d: number; sl: string; p: string; pr: string }[]; // horários marcados pela equipe (dia em que marcou)
  ai: {
    on: boolean; ids: Set<string>; leads: number[]; help: number[]; // IA do WhatsApp (Elite)
    convs: AiConv[];       // conversas até agora (as que ainda não começaram ficam de fora)
    deals: Ev[];           // cada fechamento da IA, na hora em que fechou (fora de ev: não é faturamento)
    chatting: AiConv[];    // conversando agora
    best: { d: number; n: number } | null; // dia com mais fechamentos
  };
  // Agora na clínica: horário em atendimento e o card do funil onde a paciente está.
  inClinic: { p: string; node: string | null; procedure: string; f: string }[];
  booked: Map<number, number>; // mês → valor da agenda já marcada (atendimentos futuros)
  bookedN: Map<number, number>; // mês → horários futuros marcados
}

export const stepOf = (f: SalesFunnel, k: StepKind): SalesStep | undefined => f.steps.find((s) => s.kind === k);
export const keyOf = (id: string | null | undefined, name: string) => id || `n:${normProc(name)}`;

export function buildModel(data: SalesData): Model {
  const now = Date.parse(data.now);
  const today = dayOf(data.now);
  const funnels = data.funnels.filter((f) => f.active).sort((a, b) => a.position - b.position);
  const byId = new Map(funnels.map((f) => [f.id, f]));
  const ev: Ev[] = [];

  // procedimento → etapa (entrada tem prioridade quando o nome se repete)
  const pm = new Map<string, { f: string; k: StepKind }>();
  for (const f of funnels) { const e = stepOf(f, "entry"); if (e && !pm.has(normProc(e.procedure))) pm.set(normProc(e.procedure), { f: f.id, k: "entry" }); }
  for (const f of funnels) for (const s of f.steps) if (s.kind !== "entry" && !pm.has(normProc(s.procedure))) pm.set(normProc(s.procedure), { f: f.id, k: s.kind });

  const people = new Map<string, Person>();
  for (const p of data.patients) people.set(p.id, { key: p.id, id: p.id, name: p.name, phone: p.phone, source: p.source || NO_SOURCE });
  const person = (id: string | null, name: string) => {
    const key = keyOf(id, name);
    if (!people.has(key)) people.set(key, { key, id, name, phone: "", source: NO_SOURCE });
    return key;
  };

  // ofertas aceitas, para não somar duas vezes o atendimento que as executa
  const acc = new Map<string, { d: number; used: boolean }[]>();
  for (const o of data.offers) {
    if (!o.accepted || !byId.has(o.funnelId)) continue;
    const k = `${keyOf(o.patientId, o.patientName)}|${o.funnelId}|${o.kind}`;
    const l = acc.get(k) ?? []; l.push({ d: dayOf(o.at), used: false }); acc.set(k, l);
  }
  for (const l of acc.values()) l.sort((a, b) => a.d - b.d);

  const visits = new Map<string, number[]>();
  const funnelsOf = new Map<string, string[]>();
  const lastFunnel = new Map<string, string>();
  const entrySrc = new Map<string, string>();
  const future = new Map<string, number>();
  const upcoming: Model["upcoming"] = [];
  const cancelled: Model["cancelled"] = [];
  const unmatched = new Map<string, number>();
  let firstDay = today;

  const appts = [...data.appts].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const apptPro = new Map<string, string>();
  const books: Model["books"] = [];
  const inClinic: Model["inClinic"] = [];
  const booked = new Map<number, number>(), bookedN = new Map<number, number>();
  for (const a of appts) {
    const t = Date.parse(a.at), d = dayOf(a.at), p = person(a.patientId, a.patientName), pr = a.professionalId ?? "", sl = a.bookedBy ?? "";
    if (pr) apptPro.set(a.id, pr);
    if (a.status === "cancelled") { if (t <= now && d >= today - 3) cancelled.push({ p, d, procedure: a.procedure }); continue; }
    // na clínica agora: começou e ainda não terminou (sem o fim, vale o "em atendimento")
    const end = a.end ? Date.parse(a.end) : NaN;
    if (d === today && t <= now && a.status !== "done" && (Number.isFinite(end) ? now < end : a.status === "in_progress")) {
      const fm = pm.get(normProc(a.procedure));
      inClinic.push({ p, node: fm ? `${fm.f}:${fm.k}` : null, procedure: a.procedure, f: fm?.f ?? "" });
    }
    if (a.bookedBy && a.createdAt) { const bd = dayOf(a.createdAt); if (bd <= today) books.push({ d: bd, sl: a.bookedBy, p, pr }); }
    if (t > now) {
      if (!future.has(p)) future.set(p, d);
      if (d <= today + 7) upcoming.push({ p, d, procedure: a.procedure });
      bookedN.set(monthOf(d), (bookedN.get(monthOf(d)) ?? 0) + 1);
      const fm = pm.get(normProc(a.procedure));
      if (fm && !a.isReturn) { const st = stepOf(byId.get(fm.f)!, fm.k); if (st) booked.set(monthOf(d), (booked.get(monthOf(d)) ?? 0) + st.price); }
      continue;
    }
    firstDay = Math.min(firstDay, d);
    const vs = visits.get(p) ?? []; vs.push(d); visits.set(p, vs);
    const src = people.get(p)!.source;
    const m = pm.get(normProc(a.procedure));
    if (!m) {
      // Retorno ou sessão de pacote fora dos funis é visita normal, sem aviso.
      if (!a.isReturn) unmatched.set(a.procedure, (unmatched.get(a.procedure) ?? 0) + 1);
      ev.push({ d, t, p, f: lastFunnel.get(p) ?? "", k: "visit", n: "visit", v: 0, c: 0, m: 0, s: src, pr });
      continue;
    }
    const f = byId.get(m.f)!, st = stepOf(f, m.k)!;
    const fs = funnelsOf.get(p) ?? [];
    if (m.k === "entry") {
      if (!fs.includes(f.id)) {
        const prev = lastFunnel.get(p);
        const bridged = fs.length > 0 && !!prev && prev !== f.id;
        if (bridged) ev.push({ d, t, p, f: prev!, k: "bridge", n: "bridge", to: f.id, v: 0, c: 0, m: 0, s: src });
        fs.push(f.id); funnelsOf.set(p, fs);
        const s = bridged ? BRIDGE_SOURCE : src;
        entrySrc.set(`${p}|${f.id}`, s);
        ev.push({ d, t, p, f: f.id, k: "entry", n: "entry", v: st.price, c: st.cost, m: st.minutes, s, pr, sl });
      } else {
        ev.push({ d, t, p, f: f.id, k: "return", n: "ret", v: st.price, c: st.cost, m: st.minutes, s: entrySrc.get(`${p}|${f.id}`) ?? src, pr, sl });
      }
    } else {
      const hit = acc.get(`${p}|${f.id}|${m.k}`)?.find((x) => !x.used && x.d <= d && x.d >= d - 180);
      // Execução marcada como retorno (venda feita antes do período registrado) é visita, sem receita.
      if (hit || a.isReturn) { if (hit) hit.used = true; ev.push({ d, t, p, f: f.id, k: "visit", n: "visit", v: 0, c: 0, m: 0, s: src, pr }); }
      else {
        if (!fs.includes(f.id)) { fs.push(f.id); funnelsOf.set(p, fs); entrySrc.set(`${p}|${f.id}`, src); }
        ev.push({ d, t, p, f: f.id, k: "direct", n: m.k, a: true, v: st.price, c: st.cost, m: st.minutes, s: entrySrc.get(`${p}|${f.id}`) ?? src, pr, sl });
      }
    }
    lastFunnel.set(p, f.id);
  }

  for (const o of data.offers) {
    if (!byId.has(o.funnelId) || Date.parse(o.at) > now) continue; // oferta com data futura aparece quando chegar a hora
    const p = person(o.patientId, o.patientName), d = dayOf(o.at), t = Date.parse(o.at);
    const s = entrySrc.get(`${p}|${o.funnelId}`) ?? people.get(p)!.source;
    firstDay = Math.min(firstDay, d);
    const pr = (o.appointmentId && apptPro.get(o.appointmentId)) || byId.get(o.funnelId)!.professionalId || "";
    ev.push({ d, t, p, f: o.funnelId, k: "offer", n: o.kind, a: o.accepted, v: o.accepted ? o.price : 0, c: o.accepted ? o.cost : 0, m: o.accepted ? o.minutes : 0, s, via: o.via, pr, sl: o.sellerId ?? "" });
    if (o.reason) ev.push({ d, t, p, f: o.funnelId, k: "reason", n: "reason", r: o.reason, v: 0, c: 0, m: 0, s });
    if (!funnelsOf.get(p)?.length) { funnelsOf.set(p, [o.funnelId]); lastFunnel.set(p, o.funnelId); }
  }

  const rules = Object.fromEntries(defaultRules().map((r) => [r.rule, r])) as Record<RuleKey, RuleConfig>;
  for (const r of data.rules) rules[r.rule] = r;

  const logs: Model["logs"] = [];
  for (const l of data.followups as FollowupLog[]) {
    const p = person(l.patientId, l.patientName), d = dayOf(l.at), t = Date.parse(l.at);
    if (Date.parse(l.at) > now) continue; // envio agendado para depois
    if (l.rule !== "ia") logs.push({ p, rule: l.rule, d }); // o follow-up da IA não entra nas regras da clínica
    const back = (visits.get(p) ?? []).some((v) => v > d && v <= d + 30);
    ev.push({ d, t, p, f: lastFunnel.get(p) ?? funnelsOf.get(p)?.[0] ?? "", k: "fu", n: l.rule, a: back, v: 0, c: 0, m: 0, s: people.get(p)!.source, sl: l.sellerId ?? "" });
  }

  const plan = data.plan;
  for (const mb of data.members) {
    const p = person(mb.patientId, people.get(mb.patientId)?.name ?? "Paciente");
    const f = mb.fromFunnelId && byId.has(mb.fromFunnelId) ? mb.fromFunnelId : funnelsOf.get(p)?.[0] ?? "";
    const d0 = dayOfYmd(mb.startedAt), end = mb.endedAt ? dayOfYmd(mb.endedAt) : Infinity;
    if (d0 > today) continue;
    const s = people.get(p)!.source;
    ev.push({ d: d0, p, f, k: "planjoin", n: "plan", v: 0, c: 0, m: 0, s });
    const [y, mo, dd] = mb.startedAt.split("-").map(Number);
    for (let k = 0; k < 600; k++) {
      const last = new Date(Date.UTC(y, mo - 1 + k + 1, 0)).getUTCDate();
      const d = Math.floor(Date.UTC(y, mo - 1 + k, Math.min(dd, last)) / DAY);
      if (d > today || d >= end) break;
      ev.push({ d, p, f, k: "plan", n: "plan", v: mb.price, c: plan.cost, m: plan.minutes, s });
    }
    if (end <= today) ev.push({ d: end, p, f, k: "planend", n: "plan", v: 0, c: 0, m: 0, s });
    firstDay = Math.min(firstDay, d0);
  }

  ev.sort((a, b) => a.d - b.d);

  const top = new Map<string, Map<string, number>>();
  for (const e of ev) if (e.k === "entry") { const t = top.get(e.f) ?? new Map<string, number>(); t.set(e.s, (t.get(e.s) ?? 0) + 1); top.set(e.f, t); }
  const topSources = new Map<string, string[]>();
  for (const f of funnels) {
    const t = [...(top.get(f.id) ?? new Map<string, number>()).entries()].filter(([s]) => s !== BRIDGE_SOURCE).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s]) => s);
    topSources.set(f.id, t.length ? t : [NO_SOURCE]);
  }

  return {
    now, today, firstDay: Math.min(firstDay, today - 30), funnels, byId, ev, people, visits, funnelsOf, lastFunnel, future, upcoming, cancelled,
    plan, members: data.members, rules, logs,
    unmatched: [...unmatched.entries()].map(([procedure, n]) => ({ procedure, n })).sort((a, b) => b.n - a.n),
    topSources,
    team: data.team ?? [], pros: data.pros ?? [], goal: data.goal ?? null, books, booked, bookedN,
    ai: aiOf(data, now, today, person, lastFunnel, funnelsOf, byId),
    inClinic,
  };
}

// Conversas da IA: o que já começou, quem está conversando agora e cada fechamento na hora certa.
function aiOf(data: SalesData, now: number, today: number, person: (id: string | null, name: string) => string,
  lastFunnel: Map<string, string>, funnelsOf: Map<string, string[]>, byId: Map<string, SalesFunnel>): Model["ai"] {
  const team = data.team ?? [];
  const ids = new Set(team.filter((x) => x.kind === "ai").map((x) => x.id));
  const seller = team.find((x) => x.kind === "ai" && x.active)?.id ?? [...ids][0] ?? "";
  const convs = (data.ai?.convs ?? []).filter((c) => Date.parse(c.start) <= now).map((c): AiConv => {
    if (c.end && Date.parse(c.end) <= now) return c;
    // ainda conversando: sem desfecho nem valor até fechar
    return { ...c, outcome: "open", end: null, deal: null, value: 0, messages: c.messages?.filter((m) => Date.parse(m.t) <= now) };
  }).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const deals: Ev[] = [];
  const perDay = new Map<number, number>();
  for (const c of convs) {
    if (c.outcome !== "closed" || !c.end) continue;
    const p = person(c.patientId, c.patientName), d = dayOf(c.end);
    const f = c.funnelId && byId.has(c.funnelId) ? c.funnelId : lastFunnel.get(p) ?? funnelsOf.get(p)?.[0] ?? "";
    deals.push({ d, t: Date.parse(c.end), p, f, k: "deal", n: c.kind ?? "single", v: c.value, c: 0, m: 0, s: c.channel ?? "", sl: seller, r: c.deal ?? undefined });
    perDay.set(d, (perDay.get(d) ?? 0) + 1);
  }
  let best: Model["ai"]["best"] = null;
  for (const [d, n] of perDay) if (!best || n > best.n || (n === best.n && d > best.d)) best = { d, n };
  return {
    on: Boolean(data.ai?.on), ids,
    leads: (data.ai?.leads ?? []).map(dayOf).filter((d) => d <= today), help: (data.ai?.help ?? []).map(dayOf).filter((d) => d <= today),
    convs, deals, chatting: convs.filter((c) => c.outcome === "open"), best,
  };
}

/* ------------------------------- períodos -------------------------------- */

export interface Buckets { n: number; u: "dia" | "semana" | "mês"; ix: (d: number) => number; lab: string[] }
export function buckets(from: number, to: number): Buckets {
  const len = to - from;
  if (len <= 1) return { n: 1, u: "dia", ix: () => 0, lab: [dLab(from)] };
  if (len <= 62) return { n: len, u: "dia", ix: (d) => d - from, lab: Array.from({ length: len }, (_, i) => dLab(from + i)) };
  if (len <= 210) { const n = Math.ceil(len / 7); return { n, u: "semana", ix: (d) => Math.floor((d - from) / 7), lab: Array.from({ length: n }, (_, i) => dLab(from + i * 7)) }; }
  const m0 = monthOf(from), n = monthOf(to - 1) - m0 + 1;
  return { n, u: "mês", ix: (d) => monthOf(d) - m0, lab: Array.from({ length: n }, (_, i) => mLab(m0 + i)) };
}

export type PeriodKey = "hoje" | "semana" | "mes" | "ano" | "custom";
export interface Period { key: PeriodKey; from: number; to: number; prev: [number, number] | null; lab: string; inl: string; cmp: string }
export function period(key: PeriodKey, today: number, custom?: [number, number]): Period {
  const end = today + 1;
  switch (key) {
    case "hoje": return { key, from: today, to: end, prev: [today - 7, today - 6], lab: "Hoje", inl: "hoje", cmp: "do mesmo dia na semana passada" };
    case "semana": return { key, from: end - 7, to: end, prev: [end - 14, end - 7], lab: "Últimos 7 dias", inl: "nos últimos 7 dias", cmp: "dos 7 dias anteriores" };
    case "ano": return { key, from: end - 365, to: end, prev: [end - 730, end - 365], lab: "Últimos 12 meses", inl: "nos últimos 12 meses", cmp: "dos 12 meses anteriores" };
    case "custom": {
      const [a, b] = custom ?? [end - 30, end];
      const lab = `${dLab(a)} a ${dLab(b - 1)}`;
      return { key, from: a, to: b, prev: [a - (b - a), a], lab, inl: `de ${lab}`, cmp: "do período anterior" };
    }
    default: return { key: "mes", from: end - 30, to: end, prev: [end - 60, end - 30], lab: "Últimos 30 dias", inl: "nos últimos 30 dias", cmp: "dos 30 dias anteriores" };
  }
}

/* -------------------------------- métricas -------------------------------- */

export interface NodeStat { n: number; a: number; v: number; ser: number[]; rec: { p: string; d: number; a?: boolean; r?: string }[]; rs: Record<string, number> }
export interface StepStat { kind: OfferKind; n: number; a: number; r: number }
export interface FunnelStat {
  rev: number; cost: number; min: number; profit: number; ph: number; np: number; ticket: number; ent: number;
  ser: number[]; steps: StepStat[]; hot: OfferKind | null; nos: number; pts: Set<string>;
}
// Por médico: atendimentos (cada horário atendido), faturamento e lucro dos funis.
export interface ProStat { n: number; pts: Set<string>; rev: number; cost: number; min: number; offers: number; acc: number; ent: number }
// Por pessoa da equipe: ofertas, vendas, follow-ups, horários marcados e pacientes atendidas.
export interface SelStat { offers: number; acc: number; sold: number; soldCost: number; viaFu: number; fu: number; fuBack: number; books: number; touch: Set<string> }
export const emptySel = (): SelStat => ({ offers: 0, acc: 0, sold: 0, soldCost: 0, viaFu: 0, fu: 0, fuBack: 0, books: 0, touch: new Set() });
// Quem vendeu cada etapa: a IA do WhatsApp, uma pessoa da equipe ou sem registro (o paciente marcou sozinho).
export interface ByStat { ia: number; iaV: number; eq: number; eqV: number }
// A IA do WhatsApp no período: conversas novas, horários marcados, vendas e follow-ups.
export interface AiStat { leads: number; books: number; n: number; v: number; fu: number; fuBack: number; help: number; byF: Record<string, { n: number; v: number }>; closed: number; closedV: number; full: number; bridge: number; lost: number }

export interface Life { p: string; first: number; last: number; prod: Set<string>; spent: number; days: Set<number>; plan: boolean; f: string; reason: string | null }
export interface Metrics {
  from: number; to: number; B: Buckets;
  rev: number; cost: number; min: number; profit: number; ph: number; ticket: number; pts: number; newp: number;
  ret: number; retRate: number; retp: Set<string>; act: Set<string>;
  node: Record<string, NodeStat>;
  F: Record<string, FunnelStat>;
  reasons: Record<string, number>;
  src: Record<string, { n: number; v: number; c: number }>;
  br: Record<string, number>;
  pjf: Record<string, number>;
  planJoin: number; planRev: number; planC: number; planM: number; planPh: number; planActive: number; mrr: number;
  ser: { rev: number[]; profit: number[]; min: number[]; plan: number[]; pts: number[] };
  life: Map<string, Life>;
  single: Life[]; gone: Life[]; elig: Life[]; opp: number;
  pro: Record<string, ProStat>;
  sel: Record<string, SelStat>;
  by: Record<string, ByStat>; // por card (f:entry, f:up…)
  ai: AiStat;
}

const Z = (n: number) => new Array<number>(n).fill(0);

export function metrics(model: Model, from: number, to: number): Metrics {
  const B = buckets(from, to);
  const r: Metrics = {
    from, to, B, rev: 0, cost: 0, min: 0, profit: 0, ph: 0, ticket: 0, pts: 0, newp: 0, ret: 0, retRate: 0, retp: new Set(), act: new Set(),
    node: {}, F: {}, reasons: {}, src: {}, br: {}, pjf: {}, planJoin: 0, planRev: 0, planC: 0, planM: 0, planPh: 0, planActive: 0, mrr: 0,
    ser: { rev: Z(B.n), profit: Z(B.n), min: Z(B.n), plan: Z(B.n), pts: [] }, life: new Map(), single: [], gone: [], elig: [], opp: 0,
    pro: {}, sel: {}, by: {},
    ai: { leads: 0, books: 0, n: 0, v: 0, fu: 0, fuBack: 0, help: 0, byF: {}, closed: 0, closedV: 0, full: 0, bridge: 0, lost: 0 },
  };
  const isAi = (sl?: string) => !!sl && model.ai.ids.has(sl);
  // Venda feita: entrada, venda direta ou oferta aceita. Marca no card quem vendeu.
  const sold = (e: Ev) => {
    if (!e.sl || !e.f) return;
    const k = `${e.f}:${e.k === "entry" ? "entry" : e.n}`, B = r.by[k] ?? (r.by[k] = { ia: 0, iaV: 0, eq: 0, eqV: 0 });
    if (isAi(e.sl)) {
      B.ia++; B.iaV += e.v; r.ai.n++; r.ai.v += e.v;
      const x = r.ai.byF[e.f] ?? (r.ai.byF[e.f] = { n: 0, v: 0 }); x.n++; x.v += e.v;
    } else { B.eq++; B.eqV += e.v; }
  };
  const proS = (k: string) => r.pro[k] ?? (r.pro[k] = { n: 0, pts: new Set(), rev: 0, cost: 0, min: 0, offers: 0, acc: 0, ent: 0 });
  const selS = (k: string) => r.sel[k] ?? (r.sel[k] = emptySel());
  for (const f of model.funnels) {
    r.F[f.id] = { rev: 0, cost: 0, min: 0, profit: 0, ph: 0, np: 0, ticket: 0, ent: 0, ser: Z(B.n), steps: [], hot: null, nos: 0, pts: new Set() };
    r.pjf[f.id] = 0;
  }
  const nd = (k: string) => r.node[k] ?? (r.node[k] = { n: 0, a: 0, v: 0, ser: Z(B.n), rec: [], rs: {} });
  const rec = (x: NodeStat, e: Ev) => { x.rec.push({ p: e.p, d: e.d, a: e.a, r: e.r }); if (x.rec.length > 8) x.rec.shift(); };
  const srcO = (s: string) => r.src[s] ?? (r.src[s] = { n: 0, v: 0, c: 0 });
  const ptsB = Array.from({ length: B.n }, () => new Set<string>());

  for (const e of model.ev) {
    if (e.d >= to) break;
    let L = r.life.get(e.p);
    if (!L) { L = { p: e.p, first: e.d, last: e.d, prod: new Set(), spent: 0, days: new Set(), plan: false, f: e.f, reason: null }; r.life.set(e.p, L); }
    if (!L.f && e.f) L.f = e.f;
    if (e.k === "entry" || e.k === "return" || e.k === "direct" || e.k === "visit" || e.k === "offer" || e.k === "plan") { L.last = Math.max(L.last, e.d); if (e.k !== "offer" && e.k !== "plan") L.days.add(e.d); }
    if (e.v) L.spent += e.v;
    if (e.k === "entry") L.prod.add(`${e.f}:entry`);
    if ((e.k === "offer" && e.a) || e.k === "direct") L.prod.add(`${e.f}:${e.n}`);
    if (e.k === "planjoin") { L.plan = true; L.prod.add("plan"); }
    if (e.k === "planend") L.plan = false;
    if (e.k === "reason") L.reason = e.r ?? null;
    if (e.d < from) continue;
    const b = B.ix(e.d);
    const F = e.f ? r.F[e.f] : undefined;
    if (e.pr) {
      const P = proS(e.pr);
      if (e.k === "entry" || e.k === "return" || e.k === "direct" || e.k === "visit") { P.n++; P.pts.add(e.p); if (e.k === "entry") P.ent++; }
      if (e.v && e.k !== "plan") { P.rev += e.v; P.cost += e.c; P.min += e.m; }
      if (e.k === "offer") { P.offers++; if (e.a) P.acc++; }
    }
    if (e.sl !== undefined && (e.k === "offer" || e.k === "fu")) {
      const S = selS(e.sl);
      S.touch.add(`${e.p}|${e.d}`);
      if (e.k === "offer") { S.offers++; if (e.a) { S.acc++; S.sold += e.v; S.soldCost += e.c; if (e.via === "followup") S.viaFu += e.v; } }
      else { S.fu++; if (e.a) S.fuBack++; }
    }
    if (e.v) {
      r.rev += e.v; r.cost += e.c; r.min += e.m;
      r.ser.rev[b] += e.v; r.ser.profit[b] += e.v - e.c; r.ser.min[b] += e.m;
      if (e.k === "plan") { r.planRev += e.v; r.planC += e.c; r.planM += e.m; r.ser.plan[b] += e.v; }
      else if (F) { F.rev += e.v; F.cost += e.c; F.min += e.m; F.ser[b] += e.v; F.pts.add(e.p); }
      if (e.f) nd(`${e.f}:src:${e.s}`).v += e.v - e.c;
      const so = srcO(e.s); so.v += e.v; so.c += e.c;
      r.act.add(e.p); ptsB[b].add(e.p);
    }
    if (e.k === "entry" || e.k === "direct" || (e.k === "offer" && e.a)) sold(e);
    if (e.k === "fu" && e.n === "ia") { r.ai.fu++; if (e.a) r.ai.fuBack++; continue; }
    switch (e.k) {
      case "entry": {
        if (F) F.ent++;
        const x = nd(`${e.f}:entry`); x.n++; x.v += e.v; x.ser[b]++; rec(x, e);
        nd(`${e.f}:src:${e.s}`).n++; srcO(e.s).n++;
        if (L.first === e.d && e.s !== BRIDGE_SOURCE) r.newp++; else r.retp.add(e.p);
        break;
      }
      case "return": { const x = nd(`${e.f}:ret`); x.n++; x.v += e.v; x.ser[b]++; rec(x, e); r.retp.add(e.p); break; }
      case "direct": { const x = nd(`${e.f}:${e.n}`); x.v += e.v; rec(x, e); r.retp.add(e.p); break; }
      case "visit": { r.act.add(e.p); ptsB[b].add(e.p); if (L.first < e.d) r.retp.add(e.p); break; }
      case "offer": {
        if (e.via === "followup") { nd(`${e.f}:reheat`).v += e.v; if (e.a) nd(`${e.f}:reheat`).a++; }
        const x = nd(`${e.f}:${e.n}`); x.n++; if (e.a) { x.a++; x.v += e.v; x.ser[b]++; } rec(x, e);
        break;
      }
      case "reason": { const x = nd(`${e.f}:reason`); x.n++; x.ser[b]++; x.rs[e.r ?? "Outro"] = (x.rs[e.r ?? "Outro"] ?? 0) + 1; rec(x, e); r.reasons[e.r ?? "Outro"] = (r.reasons[e.r ?? "Outro"] ?? 0) + 1; nd(`${e.f}:tag`).n++; break; }
      case "fu": { const x = nd(`${e.f}:${e.n}`); x.n++; if (e.a) x.a++; x.ser[b]++; rec(x, e); if (e.n === "reheat") nd(`${e.f}:wait`).n++; nd(`rule:${e.n}`).n++; if (e.a) nd(`rule:${e.n}`).a++; break; }
      case "bridge": { const x = nd(`${e.f}:bridge`); x.n++; x.ser[b]++; rec(x, e); r.br[`${e.f}>${e.to}`] = (r.br[`${e.f}>${e.to}`] ?? 0) + 1; r.retp.add(e.p); break; }
      case "planjoin": { const x = nd("plan"); x.n++; rec(x, e); r.planJoin++; if (e.f && e.f in r.pjf) r.pjf[e.f]++; break; }
      case "plan": r.retp.add(e.p); break;
    }
  }
  for (const bk of model.books) if (bk.d >= from && bk.d < to) { const S = selS(bk.sl); S.books++; S.touch.add(`${bk.p}|${bk.d}`); if (isAi(bk.sl)) r.ai.books++; }
  for (const d of model.ai.leads) if (d >= from && d < to) r.ai.leads++;
  for (const e of model.ai.deals) if (e.d >= from && e.d < to) { r.ai.closed++; r.ai.closedV += e.v; if (e.n === "full") r.ai.full++; if (e.n === "bridge") r.ai.bridge++; }
  for (const c of model.ai.convs) if (c.outcome === "lost" && c.end) { const d = dayOf(c.end); if (d >= from && d < to) r.ai.lost++; }
  for (const d of model.ai.help) if (d >= from && d < to) r.ai.help++;
  r.ser.pts = ptsB.map((s) => s.size);
  r.profit = r.rev - r.cost; r.pts = r.act.size; r.ph = r.min ? r.profit / (r.min / 60) : 0; r.ticket = r.pts ? r.rev / r.pts : 0;
  for (const f of model.funnels) {
    const F = r.F[f.id];
    F.profit = F.rev - F.cost; F.ph = F.min ? F.profit / (F.min / 60) : 0; F.np = F.pts.size; F.ticket = F.np ? F.rev / F.np : 0;
    F.steps = f.steps.filter((s) => s.kind !== "entry").map((s) => { const x = nd(`${f.id}:${s.kind}`); return { kind: s.kind as OfferKind, n: x.n, a: x.a, r: x.n ? x.a / x.n : 0 }; });
    // gargalo: menor aceite entre as etapas com pelo menos 3 ofertas (senão, com 1)
    const min = F.steps.some((s) => s.n >= 3) ? 3 : 1;
    let hot: StepStat | null = null;
    for (const s of F.steps) if (s.n >= min && (!hot || s.r < hot.r)) hot = s;
    F.hot = hot?.kind ?? null;
    F.nos = nd(`${f.id}:reason`).n;
  }
  r.planPh = r.planM ? (r.planRev - r.planC) / (r.planM / 60) : 0;
  let ret = 0;
  for (const p of r.act) { const L = r.life.get(p)!; if (r.retp.has(p) || L.first < from) ret++; }
  r.ret = ret; r.retRate = r.pts ? ret / r.pts : 0;
  let pa = 0, mrr = 0;
  const activeMembers = new Map<string, number>();
  for (const mb of model.members) {
    const d0 = dayOfYmd(mb.startedAt), end = mb.endedAt ? dayOfYmd(mb.endedAt) : Infinity;
    if (d0 < to && end >= to) activeMembers.set(keyOf(mb.patientId, ""), mb.price);
  }
  for (const v of activeMembers.values()) { pa++; mrr += v; }
  for (const L of r.life.values()) {
    if (!L.plan && L.prod.size === 1 && L.last >= to - 121 && [...L.prod][0].endsWith(":entry") && model.byId.has(L.f)) r.single.push(L);
    if (!L.plan && L.spent > 0 && L.last < to - 91) r.gone.push(L);
    if (!L.plan && L.days.size >= 2 && L.last >= to - 61) r.elig.push(L);
  }
  r.single.sort((a, b) => b.last - a.last); r.gone.sort((a, b) => b.spent - a.spent); r.elig.sort((a, b) => b.days.size - a.days.size);
  r.planActive = pa; r.mrr = mrr;
  r.opp = r.single.reduce((a, L) => { const f = model.byId.get(L.f); return a + (f ? (stepOf(f, "up")?.price ?? 0) * 0.25 : 0); }, 0);
  return r;
}

export const nodeStat = (m: Metrics | null, id: string): NodeStat => m?.node[id] ?? { n: 0, a: 0, v: 0, ser: [], rec: [], rs: {} };

// Retenção: parte de cada mês de entrada que voltou nos meses seguintes.
export function cohort(m: Metrics) {
  const last = monthOf(m.to - 1), rows: { mi: number; n: number; c: (number | null)[] }[] = [];
  const ls = [...m.life.values()].filter((l) => l.days.size > 0);
  for (let mi = last - 7; mi <= last; mi++) {
    const L = ls.filter((l) => monthOf(Math.min(...l.days)) === mi);
    if (!L.length) continue;
    const c = [1, 2, 3, 4, 5].map((k) => (mi + k > last ? null : L.filter((l) => [...l.days].some((d) => monthOf(d) === mi + k)).length / L.length));
    rows.push({ mi, n: L.length, c });
  }
  return rows;
}

/* --------------------------- fila de follow-up --------------------------- */

export interface QueueItem {
  key: string;
  rule: RuleKey;
  p: string;
  patientId: string | null;
  name: string;
  phone: string;
  f: string;
  sub: string;
  message: string;
  wa: boolean;
}

export function followupQueue(model: Model): QueueItem[] {
  const out: QueueItem[] = [];
  const { today, rules } = model;
  const lastLog = (p: string, rule: RuleKey) => { let d = -Infinity; for (const l of model.logs) if (l.p === p && l.rule === rule && l.d > d) d = l.d; return d; };
  const memberActive = new Set(model.members.filter((m) => !m.endedAt || dayOfYmd(m.endedAt) > today).map((m) => m.patientId));
  const seen = new Set<string>();
  const push = (rule: RuleKey, p: string, f: string, sub: string, vars: { proc?: string; oferta?: string }, override?: string) => {
    const k = `${rule}|${p}`;
    if (seen.has(k) || out.filter((x) => x.rule === rule).length >= 40) return;
    seen.add(k);
    const who = model.people.get(p)!;
    const msg = fillMsg(override ?? rules[rule].message, { nome: firstName(who.name), plano: model.plan.name, ...vars });
    out.push({ key: k, rule, p, patientId: who.id, name: who.name, phone: who.phone, f, sub, message: msg, wa: RULE_META[rule].wa });
  };
  const on = (r: RuleKey) => rules[r]?.enabled !== false;
  const lastVisit = (p: string) => { const v = model.visits.get(p); return v?.length ? v[v.length - 1] : -Infinity; };
  const ago = (d: number) => (today - d <= 0 ? "hoje" : today - d === 1 ? "ontem" : `há ${today - d} dias`);

  if (on("posfu")) {
    const w = rules.posfu.waitDays;
    for (let i = model.ev.length - 1; i >= 0; i--) {
      const e = model.ev[i];
      if (e.d + w > today) continue;
      if (e.d + w < today - 7) break;
      if (!((e.k === "offer" && e.a) || e.k === "direct")) continue;
      if (lastLog(e.p, "posfu") >= e.d) continue;
      const f = model.byId.get(e.f); const st = f && stepOf(f, e.n as StepKind);
      push("posfu", e.p, e.f, `Fechou ${st?.procedure ?? "procedimento"} ${ago(e.d)}`, { proc: st?.procedure });
    }
  }
  if (on("reheat")) {
    const w = rules.reheat.waitDays, custom = rules.reheat.message !== RULE_META.reheat.message;
    for (const e of model.ev) {
      if (e.k !== "reason" || e.d + w > today || e.d + w < today - 14) continue;
      if (lastVisit(e.p) > e.d || lastLog(e.p, "reheat") >= e.d) continue;
      const f = model.byId.get(e.f); if (!f) continue;
      const of = (stepOf(f, "ds1") ?? stepOf(f, "up"))?.procedure;
      push("reheat", e.p, e.f, `Disse não ${ago(e.d)} · motivo: ${e.r}`, { oferta: of, proc: of }, !custom && e.r && REASON_MSG[e.r] ? REASON_MSG[e.r] : undefined);
    }
  }
  const retDone = new Set<string>();
  for (const [p, vs] of model.visits) {
    const last = vs[vs.length - 1], f = model.byId.get(model.lastFunnel.get(p) ?? "");
    if (model.future.has(p) || memberActive.has(model.people.get(p)?.id ?? "")) continue;
    const gap = today - last;
    if (on("ret") && f && gap >= f.returnDays && gap < f.returnDays + 60 && lastLog(p, "ret") < last) {
      retDone.add(p);
      push("ret", p, f.id, `Última visita ${ago(last)} · retorno a cada ${f.returnDays} dias`, { proc: stepOf(f, "entry")?.procedure });
    }
    if (on("resgate") && !retDone.has(p) && gap >= rules.resgate.waitDays && gap <= 365 && lastLog(p, "resgate") < last) {
      push("resgate", p, f?.id ?? "", `Sem visita ${ago(last)}`, { proc: f ? stepOf(f, "entry")?.procedure : undefined });
    }
  }
  if (on("bridge")) {
    for (const u of model.upcoming) {
      const fs = model.funnelsOf.get(u.p) ?? [];
      if (fs.length !== 1) continue;
      const f = model.byId.get(fs[0]), g = f?.bridgeTo ? model.byId.get(f.bridgeTo) : undefined;
      if (!f || !g || lastLog(u.p, "bridge") >= today - 30) continue;
      const of = stepOf(g, "entry")?.procedure;
      push("bridge", u.p, f.id, `Vem ${u.d === today ? "hoje" : u.d === today + 1 ? "amanhã" : `em ${u.d - today} dias`} para ${u.procedure} · só conhece o ${f.name}`, { oferta: of, proc: of });
    }
  }
  if (on("plan") && model.plan.enabled) {
    for (const [p, vs] of model.visits) {
      if (memberActive.has(model.people.get(p)?.id ?? "") || lastLog(p, "plan") >= today - 60) continue;
      const recent = vs.filter((d) => d >= today - 60);
      if (new Set(recent).size < 2) continue;
      push("plan", p, model.lastFunnel.get(p) ?? "", `${new Set(recent).size} visitas nos últimos 60 dias`, {});
    }
  }
  if (on("indic")) {
    for (const mb of model.members) {
      if (mb.endedAt && dayOfYmd(mb.endedAt) <= today) continue;
      const d0 = dayOfYmd(mb.startedAt), p = keyOf(mb.patientId, "");
      if (d0 + rules.indic.waitDays > today || lastLog(p, "indic") >= d0) continue;
      if (!model.people.has(p)) continue;
      push("indic", p, mb.fromFunnelId ?? "", `No plano desde ${dLab(d0)}`, {});
    }
  }
  if (on("falta")) {
    for (const c of model.cancelled) {
      if (model.future.has(c.p) || lastLog(c.p, "falta") >= c.d) continue;
      push("falta", c.p, model.lastFunnel.get(c.p) ?? "", `${c.procedure} cancelado ${ago(c.d)}, sem nova data`, { proc: c.procedure });
    }
  }
  return out;
}

/* ----------------------------- textos prontos ----------------------------- */

export const brl = (v: number) => `R$ ${Math.round(v || 0).toLocaleString("pt-BR")}`;
export const num = (v: number) => Math.round(v || 0).toLocaleString("pt-BR");
export const pct = (v: number) => `${Math.round((v || 0) * 100)}%`;
export const kbrl = (v: number) => (v >= 1000 ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: v >= 100000 ? 0 : 1 })} mil` : brl(v));
export const delta = (a: number, b: number | undefined | null) => (b ? (a - b) / b : null);
// ", 12% acima dos 30 dias anteriores" (vazio sem base de comparação).
export const vs = (d: number | null, cmp: string) => {
  if (d == null || !Number.isFinite(d)) return "";
  const r = Math.round(d * 100);
  return r === 0 ? `, no mesmo nível ${cmp}` : `, ${Math.abs(r)}% ${r > 0 ? "acima" : "abaixo"} ${cmp}`;
};

export function nextOffer(model: Model, L: Life) {
  const f = model.byId.get(L.f);
  return f ? stepOf(f, "up") : undefined;
}

export function singleMessage(model: Model, L: Life, to: number) {
  const f = model.byId.get(L.f)!, o = stepOf(f, "up"), e = stepOf(f, "entry"), who = model.people.get(L.p)!;
  const nm = firstName(who.name), days = to - 1 - L.last;
  if (L.reason && REASON_MSG[L.reason]) return fillMsg(REASON_MSG[L.reason], { nome: nm, oferta: o?.procedure });
  return `Oi ${nm}, tudo bem? Faz ${days} dias da sua ${e?.procedure ?? "visita"}. Para manter o resultado, a Dra. indicou o ${o?.procedure ?? "próximo passo"}. Tenho horário esta semana, quer que eu reserve?`;
}

// Uma ação = trechos de texto; { b } sai em negrito.
export type Action = (string | { b: string })[];
export const actionText = (a: Action) => a.map((p) => (typeof p === "string" ? p : p.b)).join("");
export function actions(model: Model, m: Metrics): Action[] {
  const o: Action[] = [];
  const add = (parts: Action) => o.push(parts);
  const Fs = model.funnels.map((f) => ({ f, F: m.F[f.id] })).filter((x) => x.F.rev > 0);
  const rank = [...Fs].sort((a, b) => b.F.ph - a.F.ph), best = rank[0], worst = rank[rank.length - 1];
  const srcs = Object.entries(m.src).filter(([s]) => s !== BRIDGE_SOURCE && s !== NO_SOURCE).map(([s, x]) => ({ s, pf: x.v - x.c, n: x.n })).sort((a, b) => b.pf - a.pf);
  if (best) add(["Apontar anúncios e conteúdo para o ", { b: best.f.name }, `, que rende ${brl(best.F.ph)} por hora de cadeira`, ...(srcs[0] ? [". A origem que mais dá lucro é ", { b: srcs[0].s }, "."] : ["."])]);
  let ws: { f: SalesFunnel; s: StepStat } | null = null;
  for (const { f, F } of model.funnels.map((f) => ({ f, F: m.F[f.id] }))) for (const s of F.steps) if (s.n >= 3 && (!ws || s.r < ws.s.r)) ws = { f, s };
  if (ws) add(["Treinar a oferta de ", { b: stepOf(ws.f, ws.s.kind)?.procedure ?? "" }, ` (${ws.f.name}): só ${pct(ws.s.r)} aceitam. Ensaiar a apresentação com a doutora e a recepção.`]);
  if (m.single.length) add(["Chamar as ", { b: `${num(m.single.length)} pacientes` }, ` que compraram só um procedimento. Se 1 em cada 4 aceitar a próxima oferta, entram ${brl(m.opp)}.`]);
  const rs = Object.entries(m.reasons).sort((a, b) => b[1] - a[1]);
  if (rs[0]) add(["Responder ao motivo ", { b: rs[0][0] }, ` (${rs[0][1]} recusas): ${REASON_TIPS[rs[0][0]] ?? "criar uma resposta para esse motivo"}.`]);
  if (m.elig.length && model.plan.enabled) add(["Oferecer o ", { b: model.plan.name }, ` para ${num(m.elig.length)} pacientes que já voltaram duas vezes.`]);
  if (m.gone.length) add(["Rodar o resgate de sumidas para ", { b: `${num(m.gone.length)} pacientes` }, " sem visita há mais de 90 dias."]);
  if (worst && best && worst.f.id !== best.f.id) add(["Rever preço, pacote ou duração do ", { b: worst.f.name }, `: ${brl(worst.F.ph)} por hora de cadeira, o menor da clínica.`]);
  return o;
}
