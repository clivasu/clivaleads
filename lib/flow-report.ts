// Relatório completo de um funil (PDF): caminho real de cada pessoa, saída e
// conversão por etapa, respostas e contatos com mensagem pronta. Funções puras.
//
// Fontes, da mais exata para a menos exata:
//  1. eventos step_view (cada visita grava as etapas que viu, pelo id da etapa);
//  2. para leads sem eventos, o caminho é refeito pelas respostas, seguindo a
//     lógica do funil (opção → etapa de destino, convite do material, etc.).
import type { FlowStep, LeadAnswer } from "@/lib/types";
import { GOTO_EXIT, isNegativeAnswer, lastMainIndex, nextLinear, resolveGoto } from "@/lib/flow-logic";
import { blockLabel } from "@/lib/block-catalog";
import { answerTitle } from "@/lib/personalize";
import { instagramUrl } from "@/lib/funnel-form";
import { buildWhatsappUrl } from "@/lib/whatsapp";
import { isValidPhone, type CountryCode } from "@/lib/phone";

export interface ReportAppointment { starts_at: string; status: string; procedure: string | null }

export interface ReportLead {
  id: string;
  session_id: string | null;
  name: string | null;
  phone: string | null;
  email: string | null;
  procedure: string | null;
  created_at: string;
  score: number;
  status: string;
  whatsapp_clicked: boolean;
  final_cta_clicked?: boolean;
  answers: LeadAnswer[];
  appointment: ReportAppointment | null;
}

export interface ReportEvent { session_id: string | null; type: string; step_id: string | null; created_at: string }

export type Outcome = "agendou" | "interesse" | "material" | "whatsapp" | "concluiu" | "sem_interesse" | "parou";

export const OUTCOME_LABEL: Record<Outcome, string> = {
  agendou: "Agendou",
  interesse: "Tem interesse, ainda não agendou",
  material: "Recebeu o material",
  whatsapp: "Foi para o WhatsApp",
  concluiu: "Concluiu o funil",
  sem_interesse: "Sem interesse no momento",
  parou: "Parou no meio",
};

const OUTCOME_RANK: Outcome[] = ["agendou", "interesse", "material", "whatsapp", "concluiu", "sem_interesse", "parou"];
const FINISHED: Set<Outcome> = new Set(["agendou", "interesse", "material", "whatsapp", "concluiu", "sem_interesse"]);

export interface StepReport {
  index: number;
  id: string;
  type: string;
  label: string;          // "Escolha única", "Material grátis (PDF)"…
  title: string;          // texto principal da etapa
  viewers: number;        // pessoas que viram a etapa
  pctOfStart: number;     // % de quem abriu o funil
  continued: number;      // seguiram para outra etapa
  abandoned: number;      // pararam aqui sem concluir
  finished: number;       // terminaram aqui (material, agendamento, final…)
  dropPct: number;        // abandonaram / viram
  answers: { label: string; count: number; pct: number }[]; // escolhas (entre os leads)
  answeredBy: number;
}

export interface ReportEdge { from: number; to: number; count: number; kind: "next" | "branch" | "exit" }

export interface LeadView {
  id: string;
  name: string;
  firstName: string;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  created_at: string;
  score: number;
  outcome: Outcome;
  stopIndex: number;
  stopLabel: string;
  appointment: ReportAppointment | null;
  answers: { question: string; answer: string; long: boolean }[];
  message: string;
  whatsappUrl: string | null;
  emailUrl: string | null;
}

export interface FlowReport {
  flowName: string;
  clinic: string;
  generatedAt: string;
  periodFrom: string | null;
  periodTo: string | null;
  source: "events" | "leads";
  totals: {
    visitors: number; starts: number; people: number; leads: number; withContact: number;
    material: number; gotMaterial: number; interest: number; booked: number; whatsapp: number; noInterest: number; abandoned: number;
  };
  steps: StepReport[];
  edges: ReportEdge[];
  leads: LeadView[];
  anonymous: number;
  narrative: string[];
  tips: string[];
  worst: { index: number; abandoned: number; viewers: number; dropPct: number } | null;
}

/* ------------------------------------------------------------------ util */

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);
const QUESTION_TYPES = new Set(["question", "multi_choice", "rating", "open_answer", "buttons", "spin_wheel"]);

export function stepTitle(s: FlowStep): string {
  const c = s.config ?? {};
  const raw = (c.title || c.subtitle || c.body || c.invite_title || "").toString();
  // Variáveis ({nome}) aparecem como [nome] no relatório.
  return raw.replace(/\{\s*([a-z0-9_]+)\s*\}/gi, "[$1]").replace(/\s+/g, " ").trim();
}

export function stepLabel(s: FlowStep): string {
  return blockLabel(s).replace(/[^\p{L}\p{N}\s().,:/-]/gu, "").replace(/\s+/g, " ").trim() || s.type;
}

function firstNameOf(name: string | null | undefined): string {
  const t = (name ?? "").trim();
  if (!t) return "";
  const f = t.split(/\s+/)[0];
  return f.charAt(0).toUpperCase() + f.slice(1).toLowerCase();
}

// "camila iza" vira "Camila Iza"; nomes já digitados com maiúsculas ficam como estão.
function displayName(name: string | null | undefined): string {
  const t = (name ?? "").trim().replace(/\s+/g, " ");
  if (!t) return "Sem nome";
  if (t !== t.toLowerCase()) return t;
  return t.split(" ").map((w) => (["da", "de", "do", "das", "dos", "e"].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
}

function findAnswer(step: FlowStep, answers: LeadAnswer[]): LeadAnswer | undefined {
  const t = norm(step.config?.title ?? "");
  if (!t) return undefined;
  return answers.find((a) => norm(a.question_title) === t);
}

// Destinos possíveis de uma etapa (para o mapa e para refazer o caminho).
export function stepTargets(steps: FlowStep[], i: number): { to: number; kind: ReportEdge["kind"] }[] {
  const s = steps[i];
  const out: { to: number; kind: ReportEdge["kind"] }[] = [];
  const add = (to: number | undefined, kind: ReportEdge["kind"]) => {
    if (typeof to !== "number" || to === i || to < 0 || to >= steps.length) return;
    const k: ReportEdge["kind"] = steps[to].type === "exit" ? "exit" : kind;
    if (!out.some((o) => o.to === to)) out.push({ to, kind: k });
  };
  const linear = () => { const n = nextLinear(steps, i); if (n !== i) add(n, "next"); };
  if (!s || s.type === "exit" || s.type === "whatsapp") return out;
  const c = s.config ?? {};
  if (s.type === "question" && c.options?.length) {
    let needsLinear = false;
    for (const o of c.options) {
      const r = resolveGoto(steps, o.goto, o.next);
      if (typeof r === "number") add(r, "branch"); else if (!o.href) needsLinear = true;
    }
    if (needsLinear) linear();
    return out;
  }
  if (s.type === "buttons" && c.buttons?.length) {
    let needsLinear = false;
    for (const b of c.buttons) {
      if (b.href) continue;
      const r = resolveGoto(steps, b.goto, b.next);
      if (typeof r === "number") add(r, "branch"); else needsLinear = true;
    }
    if (needsLinear) linear();
    return out;
  }
  if (s.type === "gift") {
    if (c.invite_label || c.invite_title || c.invite_goto) {
      const r = resolveGoto(steps, c.invite_goto);
      if (typeof r === "number") add(r, "branch"); else linear();
    }
    return out;
  }
  if (s.type === "booking" && i >= lastMainIndex(steps)) return out;
  linear();
  return out;
}

/* ------------------------------------------------- caminho pelas respostas */

function laterAnswered(steps: FlowStep[], i: number, answers: LeadAnswer[]): boolean {
  for (let j = i + 1; j < steps.length; j++) if (QUESTION_TYPES.has(steps[j].type) && findAnswer(steps[j], answers)) return true;
  return false;
}

function isBooked(lead: ReportLead): boolean {
  return Boolean(lead.appointment && lead.appointment.status !== "cancelled") || lead.status === "scheduled" || lead.status === "converted";
}

export function simulatePath(steps: FlowStep[], lead: ReportLead): number[] {
  if (steps.length === 0) return [];
  const path: number[] = [];
  const seen = new Set<number>();
  const hasContact = Boolean(lead.name || lead.phone || lead.email);
  const booked = isBooked(lead);
  let i = 0;
  for (let guard = 0; guard < steps.length * 2; guard++) {
    if (seen.has(i)) break;
    seen.add(i);
    path.push(i);
    const s = steps[i];
    const c = s.config ?? {};
    let dest: number | undefined;

    if (s.type === "exit" || s.type === "whatsapp") break;
    if (s.type === "booking") { if (!booked) break; dest = stepTargets(steps, i)[0]?.to; }
    else if (s.type === "gift") {
      // Do material segue para o convite só quem agendou.
      if (!booked) break;
      dest = stepTargets(steps, i)[0]?.to;
    } else if (s.type === "form") {
      if (!hasContact && !laterAnswered(steps, i, lead.answers)) break;
      dest = nextLinear(steps, i);
    } else if (s.type === "open_answer" && c.save_as === "name") {
      if (!lead.name && !laterAnswered(steps, i, lead.answers)) break;
      dest = nextLinear(steps, i);
    } else if (QUESTION_TYPES.has(s.type)) {
      const a = findAnswer(s, lead.answers);
      if (!a) {
        // Etapa criada depois que a pessoa respondeu: segue em frente.
        if (!laterAnswered(steps, i, lead.answers)) break;
        dest = nextLinear(steps, i);
      } else if (s.type === "question" && c.options?.length) {
        const opt = c.options.find((o) => norm(o.label) === norm(a.answer_label) || o.value === a.answer_value);
        const r = opt ? resolveGoto(steps, opt.goto, opt.next) : undefined;
        dest = typeof r === "number" ? r : nextLinear(steps, i);
      } else if (s.type === "buttons" && c.buttons?.length) {
        const b = c.buttons.find((x) => norm(x.label) === norm(a.answer_label));
        const r = b ? resolveGoto(steps, b.goto, b.next) : undefined;
        dest = typeof r === "number" ? r : nextLinear(steps, i);
      } else {
        dest = nextLinear(steps, i);
      }
    } else {
      dest = nextLinear(steps, i);
    }
    if (dest === undefined || dest === i) break;
    i = dest;
  }
  return path;
}

/* --------------------------------------------------------------- outcome */

function choseInterest(steps: FlowStep[], lead: ReportLead): boolean {
  // Pergunta que ramifica (opções com destinos diferentes): resposta positiva = interesse.
  for (const s of steps) {
    if (s.type !== "question" || !s.config?.options?.length) continue;
    const gotos = new Set(s.config.options.map((o) => o.goto ?? (typeof o.next === "number" ? String(o.next) : "")));
    if (gotos.size < 2) continue;
    const a = findAnswer(s, lead.answers);
    if (a && !isNegativeAnswer(a.answer_label, s.config.title ?? "") && a.answer_value !== GOTO_EXIT) return true;
  }
  return false;
}

export function leadOutcome(steps: FlowStep[], lead: ReportLead, path: number[]): Outcome {
  const hasBooking = steps.some((s) => s.type === "booking");
  if (isBooked(lead)) return "agendou";
  if (lead.status === "lost" || path.some((i) => steps[i]?.type === "exit")) return "sem_interesse";
  if (hasBooking && choseInterest(steps, lead)) return "interesse";
  if (path.some((i) => steps[i]?.type === "gift")) return "material";
  if (lead.whatsapp_clicked) return "whatsapp";
  const last = path[path.length - 1] ?? 0;
  if (lead.final_cta_clicked || last >= lastMainIndex(steps)) return "concluiu";
  return "parou";
}

function anonOutcome(steps: FlowStep[], path: number[]): Outcome {
  const last = steps[path[path.length - 1] ?? 0];
  if (!last) return "parou";
  if (last.type === "exit") return "sem_interesse";
  if (last.type === "gift") return "material";
  return "parou";
}

// Parar nesta etapa é um final (material, agendamento, final "sem interesse"…) ou abandono?
export function endsWell(steps: FlowStep[], i: number, outcome: Outcome): boolean {
  const t = steps[i]?.type;
  if (t === "gift" || t === "exit") return true;
  if (t === "booking") return outcome === "agendou";
  if (t === "whatsapp") return outcome === "whatsapp" || outcome === "agendou";
  return i >= lastMainIndex(steps) && FINISHED.has(outcome);
}

/* ---------------------------------------------------------- mensagens */

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

export function greeting(o: { firstName: string; outcome: Outcome; clinic: string; procedure: string | null; appointment: ReportAppointment | null }): string {
  const hi = `Oi${o.firstName ? `, ${o.firstName}` : ""}! Tudo bem? Aqui é da ${o.clinic}.`;
  const proc = (o.procedure ?? "").trim();
  switch (o.outcome) {
    case "agendou":
      return o.appointment
        ? `${hi} Passando para confirmar seu horário no dia ${fmtDate(o.appointment.starts_at)} às ${fmtTime(o.appointment.starts_at)}. Qualquer dúvida, é só me chamar por aqui.`
        : `${hi} Passando para confirmar o seu horário com a gente. Qualquer dúvida, é só me chamar por aqui.`;
    case "interesse":
      return `${hi} Vi que você respondeu o nosso questionário e tem interesse${proc ? ` em ${proc}` : ""}. Quer que eu te ajude a escolher um horário?`;
    case "material":
      return `${hi} Vi que você recebeu o nosso material gratuito. Conseguiu dar uma olhada? Se quiser conversar sobre ele, estou por aqui.`;
    case "sem_interesse":
      return `${hi} Agradeço por responder o nosso questionário. Quando fizer sentido para você, é só me chamar por aqui.`;
    case "parou":
      return `${hi} Vi que você começou a responder o nosso questionário. Posso te ajudar com alguma dúvida?`;
    default:
      return `${hi} Vi que você respondeu o nosso questionário. Posso te ajudar com alguma coisa?`;
  }
}

function emailUrl(email: string, subject: string, body: string): string | null {
  const e = email.trim();
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e) || e.length > 200) return null;
  return `mailto:${e}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/* ------------------------------------------------------------ relatório */

export interface BuildReportInput {
  flowName: string;
  clinic: string;
  procedure: string | null;
  steps: FlowStep[];
  leads: ReportLead[];
  events: ReportEvent[];
  now?: Date;
  country?: CountryCode; // país da clínica, para o link do WhatsApp (padrão Brasil)
}

export function buildFlowReport(input: BuildReportInput): FlowReport {
  const { steps, leads, events } = input;
  const idIndex = new Map(steps.map((s, i) => [s.id, i]));

  // 1) Caminhos pelas visitas registradas (step_view).
  const views = new Map<string, number[]>();
  const pageSessions = new Set<string>();
  const startSessions = new Set<string>();
  const sorted = events.filter((e) => e.session_id).slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const e of sorted) {
    const sid = e.session_id as string;
    if (e.type === "page_view") pageSessions.add(sid);
    else if (e.type === "flow_started") startSessions.add(sid);
    else if (e.type === "step_view" && e.step_id) {
      const i = idIndex.get(e.step_id);
      if (i === undefined) continue;
      const list = views.get(sid) ?? [];
      const at = list.indexOf(i);
      if (at >= 0) list.splice(at, 1); // voltou para trás: vale a última visita
      list.push(i);
      views.set(sid, list);
    }
  }
  // Etapa 0 aparece para toda visita que abriu o funil.
  for (const sid of pageSessions) if (!views.has(sid) && steps.length) views.set(sid, [0]);

  // 2) Pessoas: cada visita é uma pessoa; leads sem visita registrada viram pessoas pelo caminho das respostas.
  interface Person { path: number[]; leads: ReportLead[] }
  const people = new Map<string, Person>();
  for (const [sid, path] of views) people.set(`s:${sid}`, { path, leads: [] });
  for (const l of leads) {
    const key = l.session_id && views.has(l.session_id) ? `s:${l.session_id}` : `l:${l.id}`;
    const p = people.get(key);
    if (p) {
      p.leads.push(l);
      // Eventos incompletos (ex.: sem internet no meio): as respostas mostram um caminho maior.
      const sim = simulatePath(steps, l);
      if (sim.length > p.path.length) p.path = sim;
      const b = steps.findIndex((s) => s.type === "booking");
      if (isBooked(l) && b >= 0 && !p.path.includes(b)) p.path.push(b);
    } else {
      people.set(key, { path: simulatePath(steps, l), leads: [l] });
    }
  }

  const personOutcome = (p: Person): Outcome => {
    if (!p.leads.length) return anonOutcome(steps, p.path);
    let best: Outcome = "parou";
    for (const l of p.leads) {
      const o = leadOutcome(steps, l, p.path);
      if (OUTCOME_RANK.indexOf(o) < OUTCOME_RANK.indexOf(best)) best = o;
    }
    return best;
  };

  const persons = [...people.values()].filter((p) => p.path.length > 0);
  const outcomes = persons.map(personOutcome);

  // 3) Etapas.
  const stepsOut: StepReport[] = steps.map((s, i) => {
    let viewers = 0, abandoned = 0, finished = 0;
    persons.forEach((p, k) => {
      if (!p.path.includes(i)) return;
      viewers++;
      if (p.path[p.path.length - 1] === i) {
        if (endsWell(steps, i, outcomes[k])) finished++; else abandoned++;
      }
    });
    // Distribuição das respostas (entre os leads, que são os que gravam respostas).
    const answered = leads.map((l) => findAnswer(s, l.answers)).filter((a): a is LeadAnswer => Boolean(a));
    let answers: StepReport["answers"] = [];
    if ((s.type === "question" || s.type === "multi_choice" || s.type === "buttons") && answered.length) {
      const labels = s.type === "buttons" ? (s.config.buttons ?? []).filter((b) => !b.href).map((b) => b.label) : (s.config.options ?? []).map((o) => o.label);
      answers = labels.map((label) => {
        const count = answered.filter((a) => s.type === "multi_choice"
          ? a.answer_label.split(/\s*[,;]\s*/).map(norm).includes(norm(label)) || norm(a.answer_label).includes(norm(label))
          : norm(a.answer_label) === norm(label)).length;
        return { label, count, pct: pct(count, answered.length) };
      });
    } else if (s.type === "rating" && answered.length) {
      const m = new Map<string, number>();
      for (const a of answered) m.set(a.answer_label, (m.get(a.answer_label) ?? 0) + 1);
      answers = [...m].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count, pct: pct(count, answered.length) }));
    }
    return {
      index: i, id: s.id, type: s.type, label: stepLabel(s), title: stepTitle(s),
      viewers, pctOfStart: 0, continued: viewers - abandoned - finished, abandoned, finished,
      dropPct: pct(abandoned, viewers), answers, answeredBy: answered.length,
    };
  });
  const top = stepsOut[0]?.viewers || persons.length;
  for (const s of stepsOut) s.pctOfStart = pct(s.viewers, top);

  // 4) Ligações do mapa com quantas pessoas passaram por elas.
  const trans = new Map<string, number>();
  for (const p of persons) for (let k = 0; k < p.path.length - 1; k++) {
    const key = `${p.path[k]}>${p.path[k + 1]}`;
    trans.set(key, (trans.get(key) ?? 0) + 1);
  }
  const edges: ReportEdge[] = [];
  steps.forEach((_, i) => {
    for (const t of stepTargets(steps, i)) edges.push({ from: i, to: t.to, kind: t.kind, count: trans.get(`${i}>${t.to}`) ?? 0 });
  });

  // 5) Leads com contato.
  const pathByLead = new Map<string, number[]>();
  for (const p of persons) for (const l of p.leads) pathByLead.set(l.id, p.path);
  const leadViews: LeadView[] = leads
    .filter((l) => l.name || l.phone || l.email)
    .map((l) => {
      const path = pathByLead.get(l.id) ?? simulatePath(steps, l);
      const outcome = leadOutcome(steps, l, path);
      const stop = path[path.length - 1] ?? 0;
      const firstName = firstNameOf(l.name);
      const insta = l.answers.find((a) => /instagram/i.test(a.question_title));
      const message = greeting({ firstName, outcome, clinic: input.clinic, procedure: l.procedure ?? input.procedure, appointment: l.appointment });
      const phone = l.phone && isValidPhone(l.phone, input.country) ? l.phone : null;
      const longTypes = new Set(steps.filter((s) => s.type === "open_answer").map((s) => norm(s.config.title ?? "")));
      return {
        id: l.id, name: displayName(l.name), firstName, phone, email: l.email?.trim() || null,
        instagram: insta ? instagramUrl(insta.answer_label) : null,
        created_at: l.created_at, score: l.score, outcome, stopIndex: stop,
        stopLabel: steps[stop] ? `${stop + 1}. ${stepLabel(steps[stop])}` : "",
        appointment: l.appointment,
        answers: l.answers
          .filter((a) => !/instagram/i.test(a.question_title) && (a.answer_label ?? "").trim())
          .map((a) => ({ question: answerTitle(a.question_title, l.name) || "Resposta", answer: a.answer_label.trim(), long: longTypes.has(norm(a.question_title)) || a.answer_label.length > 80 })),
        message,
        whatsappUrl: phone ? buildWhatsappUrl(phone, message, input.country) : null,
        emailUrl: l.email ? emailUrl(l.email, input.flowName, message) : null,
      };
    })
    .sort((a, b) => OUTCOME_RANK.indexOf(a.outcome) - OUTCOME_RANK.indexOf(b.outcome) || b.score - a.score || b.created_at.localeCompare(a.created_at));

  // 6) Totais.
  const count = (o: Outcome) => outcomes.filter((x) => x === o).length;
  const withContact = leadViews.length;
  const visitors = Math.max(pageSessions.size, persons.length);
  const engaged = persons.filter((p) => p.path.length > 1 || p.leads.length).length;
  const starts = Math.min(visitors, Math.max(startSessions.size, engaged));
  const totals = {
    visitors, starts, people: persons.length, leads: leads.length, withContact,
    material: count("material"), interest: count("interesse"), booked: count("agendou"),
    gotMaterial: persons.filter((p) => p.path.some((i) => steps[i]?.type === "gift")).length,
    whatsapp: count("whatsapp"), noInterest: count("sem_interesse"), abandoned: count("parou"),
  };

  let worst: FlowReport["worst"] = null;
  for (const s of stepsOut) {
    if (s.abandoned > 0 && (!worst || s.abandoned > worst.abandoned)) worst = { index: s.index, abandoned: s.abandoned, viewers: s.viewers, dropPct: s.dropPct };
  }

  const dates = [...events.map((e) => e.created_at), ...leads.map((l) => l.created_at)].sort();
  const report: FlowReport = {
    flowName: input.flowName, clinic: input.clinic, generatedAt: (input.now ?? new Date()).toISOString(),
    periodFrom: dates[0] ?? null, periodTo: dates[dates.length - 1] ?? null,
    source: views.size ? "events" : "leads",
    totals, steps: stepsOut, edges, leads: leadViews, anonymous: Math.max(0, persons.length - persons.filter((p) => p.leads.some((l) => l.name || l.phone || l.email)).length),
    narrative: [], tips: [], worst,
  };
  report.narrative = buildNarrative(report, steps);
  report.tips = buildTips(report, steps);
  return report;
}

/* ------------------------------------------------------------- textos */

const quote = (s: string, max = 90) => { const t = s.length > max ? `${s.slice(0, max - 1).trim()}…` : s; return `“${t}”`; };
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;

function buildNarrative(r: FlowReport, steps: FlowStep[]): string[] {
  const t = r.totals;
  const out: string[] = [];
  if (r.source === "events") {
    out.push(`${plural(t.visitors, "pessoa abriu", "pessoas abriram")} o funil ${quote(r.flowName)} e ${plural(t.starts, "começou", "começaram")} a responder (${pct(t.starts, t.visitors)}% de quem abriu).`);
  } else {
    out.push(`O funil ${quote(r.flowName)} registrou ${plural(t.people, "pessoa", "pessoas")}. As visitas de quem não deixou contato não estão disponíveis neste período, então as taxas abaixo consideram só quem chegou a ser registrado.`);
  }
  out.push(`${plural(t.withContact, "pessoa deixou", "pessoas deixaram")} nome, WhatsApp ou e-mail: ${pct(t.withContact, t.visitors)}% de quem abriu o funil.`);
  if (r.worst) {
    const s = r.steps[r.worst.index];
    out.push(`A etapa com mais saída foi a ${s.index + 1}. ${s.label}${s.title ? ` (${quote(s.title, 70)})` : ""}: ${plural(r.worst.abandoned, "pessoa parou", "pessoas pararam")} ali, de ${r.worst.viewers} que chegaram (${r.worst.dropPct}%).`);
  } else if (t.people > 0) {
    out.push("Ninguém abandonou o funil no meio: todas as pessoas registradas chegaram a um final.");
  }
  for (const s of r.steps) {
    const st = steps[s.index];
    if (st.type !== "question" || s.answers.length < 2 || s.answeredBy === 0) continue;
    const branches = new Set((st.config.options ?? []).map((o) => o.goto ?? ""));
    if (branches.size < 2) continue;
    const parts = s.answers.map((a) => `${plural(a.count, "pessoa", "pessoas")} (${a.pct}%) ${a.count === 1 ? "escolheu" : "escolheram"} ${quote(a.label, 60)}`);
    out.push(`Na pergunta ${quote(s.title, 80)}, ${parts.join(" e ")}.`);
  }
  const finals: string[] = [];
  if (t.material) finals.push(`${plural(t.material, "pessoa recebeu", "pessoas receberam")} o material`);
  if (t.interest) finals.push(`${plural(t.interest, "disse", "disseram")} ter interesse e ainda não ${t.interest === 1 ? "agendou" : "agendaram"}`);
  if (t.booked) finals.push(`${plural(t.booked, "agendou", "agendaram")} um horário`);
  if (t.whatsapp) finals.push(`${plural(t.whatsapp, "foi", "foram")} para o WhatsApp`);
  if (t.noInterest) finals.push(`${plural(t.noInterest, "terminou", "terminaram")} no final “sem interesse”`);
  if (finals.length) out.push(`No fim do funil, ${finals.join(", ")}.`);
  if (steps.some((s) => s.type === "booking")) {
    out.push(`Conversão em agendamento: ${pct(t.booked, t.visitors)}% de quem abriu o funil e ${pct(t.booked, t.withContact)}% de quem deixou contato.`);
  }
  return out;
}

function buildTips(r: FlowReport, steps: FlowStep[]): string[] {
  const tips: string[] = [];
  const t = r.totals;
  if (t.booked) tips.push(`Confirme primeiro ${t.booked === 1 ? "a pessoa que agendou" : `as ${t.booked} pessoas que agendaram`}: a lista abaixo começa por elas, com a mensagem de confirmação pronta.`);
  if (t.interest) tips.push(`${t.interest === 1 ? "Uma pessoa disse" : `${t.interest} pessoas disseram`} ter interesse e não ${t.interest === 1 ? "marcou" : "marcaram"} horário. São os contatos com mais chance de virar agendamento: fale com ${t.interest === 1 ? "ela" : "elas"} logo depois das confirmações.`);
  if (r.worst) {
    const s = steps[r.worst.index];
    if (s.type === "form") tips.push("Muita gente sai no formulário de contato. Pedir menos campos (por exemplo, só nome e WhatsApp) costuma aumentar o número de contatos.");
    else if (s.type === "open_answer") tips.push("A maior saída é numa pergunta de resposta escrita. Deixar a resposta opcional ou levar a pergunta para depois do contato costuma reduzir a saída.");
    else if (r.worst.index === 0) tips.push("A maior saída é logo na primeira tela. Deixe mais clara a promessa (o que a pessoa ganha e em quanto tempo) e o botão para começar.");
    else if (r.worst.dropPct >= 30) tips.push(`A etapa ${r.worst.index + 1} perde ${r.worst.dropPct}% de quem chega. Vale revisar o texto e as opções dela.`);
  }
  if (r.source === "events" && t.visitors >= 10 && pct(t.starts, t.visitors) < 50) tips.push("Menos da metade de quem abre o funil começa a responder. Teste outro título ou imagem na primeira tela.");
  if (t.material && !t.booked && steps.some((s) => s.type === "booking")) tips.push("Quem recebeu o material ainda não agendou. Um contato curto perguntando o que achou do material abre a conversa para o agendamento.");
  return tips;
}

export const __test = { findAnswer, firstNameOf, choseInterest };
