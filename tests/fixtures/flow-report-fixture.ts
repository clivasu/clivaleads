import type { FlowStep } from "@/lib/types";
import type { ReportEvent, ReportLead } from "@/lib/flow-report";

// Funil no formato do "Diagnóstico de carreira": perguntas, respostas longas,
// pergunta de interesse que ramifica para dois materiais e agendamento.
const st = (id: string, type: FlowStep["type"], config: FlowStep["config"]): FlowStep => ({ id, flow_id: "f1", position: 0, type, config });

export const STEPS: FlowStep[] = [
  st("s0", "start", { title: "Receba grátis o Checklist do Consultório 20K" }),
  st("s1", "form", { title: "Antes, me conte quem é você" }),
  st("s2", "question", { title: "Onde você atua hoje?", options: [
    { label: "Em hospital ou outra instituição", value: "hospital" }, { label: "Empreendo: consultório próprio", value: "empreende" },
  ] }),
  st("s3", "question", { title: "Quanto você fatura hoje?", options: [
    { label: "Até R$ 3 mil", value: "3" }, { label: "De R$ 3 mil a R$ 10 mil", value: "10" }, { label: "Acima de R$ 10 mil", value: "mais" },
  ] }),
  st("s4", "open_answer", { title: "{nome}, me conta um pouco da sua rotina", answer_kind: "long" }),
  st("s5", "question", { title: "Você quer a sessão gratuita de diagnóstico de carreira?", options: [
    { label: "Sim, tenho interesse", value: "sim", goto: "s7" },
    { label: "Agora não, quero só o checklist", value: "nao", goto: "s6" },
  ] }),
  st("s6", "gift", { title: "Seu Checklist do Consultório 20K", invite_label: "Mudei de ideia: quero a sessão", invite_goto: "s8" }),
  st("s7", "gift", { title: "Seu Checklist do Consultório 20K", invite_title: "Sua sessão gratuita", invite_label: "Quero agendar", invite_goto: "s8" }),
  st("s8", "booking", { title: "Escolha o horário da sua sessão" }),
];

const base = new Date("2026-11-27T13:00:00Z").getTime();
const at = (min: number) => new Date(base + min * 60_000).toISOString();

const people: { name: string; area: string; fat: string; interest: "sim" | "nao"; booked?: boolean; long?: string }[] = [
  { name: "Vanilce Soares", area: "Em hospital ou outra instituição", fat: "Até R$ 3 mil", interest: "nao" },
  { name: "Maura Alves", area: "Empreendo: consultório próprio", fat: "Acima de R$ 10 mil", interest: "sim", booked: true, long: "Atendo de manhã no hospital e à tarde no consultório, quero sair do hospital até o meio do ano que vem." },
  { name: "Marcelli Bilhar", area: "Empreendo: consultório próprio", fat: "De R$ 3 mil a R$ 10 mil", interest: "sim" },
  { name: "Melissa da Silva Terres", area: "Empreendo: consultório próprio", fat: "Acima de R$ 10 mil", interest: "sim", booked: true },
  { name: "Alane Sousa", area: "Em hospital ou outra instituição", fat: "De R$ 3 mil a R$ 10 mil", interest: "nao" },
  { name: "Ingrid Payne", area: "Empreendo: consultório próprio", fat: "De R$ 3 mil a R$ 10 mil", interest: "sim" },
  { name: "camila iza", area: "Em hospital ou outra instituição", fat: "Até R$ 3 mil", interest: "nao" },
];

export const LEADS: ReportLead[] = people.map((p, k) => ({
  id: `lead-${k}`, session_id: `sess-${k}`, name: p.name, phone: `619${String(81000000 + k * 1111).padStart(8, "0")}`,
  email: `${p.name.split(" ")[0].toLowerCase()}@email.com`, procedure: "Diagnóstico de carreira", created_at: at(k * 30),
  score: p.interest === "sim" ? 85 : 35, status: p.booked ? "scheduled" : "new", whatsapp_clicked: false,
  answers: [
    { question_title: "Instagram", answer_value: `@${p.name.split(" ")[0].toLowerCase()}`, answer_label: `@${p.name.split(" ")[0].toLowerCase()}`, score: 0 },
    { question_title: "Onde você atua hoje?", answer_value: "", answer_label: p.area, score: 0 },
    { question_title: "Quanto você fatura hoje?", answer_value: "", answer_label: p.fat, score: 0 },
    { question_title: "{nome}, me conta um pouco da sua rotina", answer_value: "", answer_label: p.long ?? "Trabalho seis dias por semana e quero organizar a agenda.", score: 0 },
    { question_title: "Você quer a sessão gratuita de diagnóstico de carreira?", answer_value: p.interest, answer_label: p.interest === "sim" ? "Sim, tenho interesse" : "Agora não, quero só o checklist", score: 0 },
  ],
  appointment: p.booked ? { starts_at: "2026-12-03T21:00:00Z", status: "confirmed", procedure: "Sessão de diagnóstico" } : null,
}));

// Visitas: leads com eventos completos + anônimos que saíram no começo.
export const EVENTS: ReportEvent[] = [];
const ev = (sid: string, type: string, step_id: string | null, min: number) => EVENTS.push({ session_id: sid, type, step_id, created_at: at(min) });
people.forEach((p, k) => {
  const sid = `sess-${k}`;
  const t = k * 30;
  ev(sid, "page_view", null, t); ev(sid, "step_view", "s0", t); ev(sid, "flow_started", null, t + 1);
  ["s1", "s2", "s3", "s4", "s5"].forEach((s, j) => ev(sid, "step_view", s, t + 2 + j));
  ev(sid, "step_view", p.interest === "sim" ? "s7" : "s6", t + 8);
  if (p.booked || (p.interest === "sim" && k === 5)) ev(sid, "step_view", "s8", t + 9);
});
for (let k = 0; k < 6; k++) { ev(`anon-${k}`, "page_view", null, 500 + k); ev(`anon-${k}`, "step_view", "s0", 500 + k); }
for (let k = 0; k < 4; k++) {
  const sid = `anon-form-${k}`;
  ev(sid, "page_view", null, 600 + k); ev(sid, "step_view", "s0", 600 + k); ev(sid, "flow_started", null, 601 + k); ev(sid, "step_view", "s1", 602 + k);
}
