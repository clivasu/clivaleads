import type { FlowStep } from "@/lib/types";
import { endsWell, leadOutcome, simulatePath, type ReportLead } from "@/lib/flow-report";

// Formato mínimo de lead usado para reconstruir a jornada no fluxo.
export interface JourneyLead {
  id: string;
  name?: string | null;
  has_contact?: boolean;
  whatsapp_clicked?: boolean;
  status?: string;
  answers?: { question_title: string; answer_label?: string; answer_value?: string }[];
}

export interface LeadJourney {
  id: string;
  name: string;
  path: number[];     // índices de etapa percorridos, em ordem (0..stop)
  stop: number;       // índice da etapa onde parou
  completed: boolean; // terminou num final (material, agendamento, WhatsApp, fim do funil)
}

export interface StepJourneyStat {
  reached: number;                       // quantos chegaram nesta etapa
  exits: { id: string; name: string }[]; // quem parou aqui (sem completar)
  completed: { id: string; name: string }[]; // quem terminou o funil aqui
  dropPct: number;
  returns: number;
  time: number;
}

export interface FlowMetrics {
  total: number;
  completed: number;
  interactionPct: number;
  perStep: StepJourneyStat[];
  worstExit: { i: number; exit: number; dropPct: number } | null;
}

function firstName(name?: string | null): string {
  const t = (name ?? "").trim();
  if (!t) return "Anônimo";
  return t.split(/\s+/)[0];
}

function toReportLead(l: JourneyLead): ReportLead {
  return {
    id: l.id, session_id: null, name: l.name ?? null,
    // Só importa se deixou contato (o mapa não precisa dos dados em si).
    phone: l.has_contact ? "contato" : null, email: null, procedure: null, created_at: "", score: 0,
    status: l.status ?? "new", whatsapp_clicked: Boolean(l.whatsapp_clicked), appointment: null,
    answers: (l.answers ?? []).map((a) => ({ question_title: a.question_title, answer_label: a.answer_label ?? "", answer_value: a.answer_value ?? "", score: 0 })),
  };
}

// Jornada de cada lead seguindo a lógica do funil: a opção escolhida leva à
// etapa de destino (ramificações), o material grátis é um final e não saída.
// Mesma regra do relatório em PDF (lib/flow-report.ts).
export function buildJourneys(steps: FlowStep[], leads: JourneyLead[]): LeadJourney[] {
  if (steps.length === 0) return [];
  return leads.map((lead) => {
    const rl = toReportLead(lead);
    const path = simulatePath(steps, rl);
    const stop = path[path.length - 1] ?? 0;
    const outcome = leadOutcome(steps, rl, path);
    return { id: lead.id, name: firstName(lead.name), path, stop, completed: endsWell(steps, stop, outcome) };
  });
}

// Tempo médio estimado (s) por tipo — usado só para o card "mais demorou".
const TIM: Partial<Record<string, number>> = {
  text: 22, news: 26, video: 30, question: 9, multi_choice: 11, rating: 12, form: 25, loading: 3, gift: 20,
  before_after: 14, carousel: 16, faq: 18, hero: 8, timer: 15, stats: 12, testimonial: 16,
};

export function computeFlowMetrics(steps: FlowStep[], leads: JourneyLead[]): FlowMetrics {
  const journeys = buildJourneys(steps, leads);
  const total = journeys.length;

  const perStep: StepJourneyStat[] = steps.map((s, i) => {
    const reached = journeys.filter((j) => j.path.includes(i)).length;
    const stoppedHere = journeys.filter((j) => j.stop === i);
    const exits = stoppedHere.filter((j) => !j.completed).map((j) => ({ id: j.id, name: j.name }));
    const completed = stoppedHere.filter((j) => j.completed).map((j) => ({ id: j.id, name: j.name }));
    return {
      reached,
      exits,
      completed,
      dropPct: reached ? Math.round((exits.length / reached) * 100) : 0,
      returns: 0,
      time: TIM[s.type] ?? 10,
    };
  });

  const completedTotal = journeys.filter((j) => j.completed).length;
  // "Interagiram" = passaram da primeira etapa.
  const interacted = total > 0 ? journeys.filter((j) => j.stop >= 1).length : 0;
  const interactionPct = total > 0 ? Math.round((interacted / total) * 100) : 0;

  let worstExit: FlowMetrics["worstExit"] = null;
  perStep.forEach((st, i) => {
    if (st.exits.length > 0 && (!worstExit || st.exits.length > worstExit.exit)) {
      worstExit = { i, exit: st.exits.length, dropPct: st.dropPct };
    }
  });

  return { total, completed: completedTotal, interactionPct, perStep, worstExit };
}
