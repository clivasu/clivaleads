import type { PlanConfig, RuleConfig, RuleKey, SalesFunnel, StepKind } from "./types";

// Textos, regras padrão e modelos do ecossistema de funis.

export const STEP_LABEL: Record<StepKind, string> = { entry: "Entrada", up: "Upsell", ds1: "Downsell 1", ds2: "Downsell 2" };
export const STEP_CODE: Record<StepKind, string> = { entry: "E", up: "U", ds1: "D1", ds2: "D2" };

export const REASONS = ["Vai pensar", "Preço", "Medo ou dor", "Tempo", "Já faz em outro lugar", "Família ou parceiro", "Outro"];

// O que fazer com cada motivo (painel e apresentação).
export const REASON_TIPS: Record<string, string> = {
  "Preço": "mostrar parcelamento e o valor do tratamento completo antes do preço",
  "Vai pensar": "dar prazo e prova: antes e depois real e condição com data",
  "Medo ou dor": "conteúdo mostrando o procedimento por dentro, com a sensação real",
  "Tempo": "sessões mais curtas ou horário estendido no fim do dia",
  "Já faz em outro lugar": "explicar o que o protocolo da clínica faz de diferente",
  "Família ou parceiro": "material curto para a paciente mostrar em casa",
};

// Mensagem de reaquecimento conforme o motivo do não.
export const REASON_MSG: Record<string, string> = {
  "Preço": "Oi {nome}, consegui o {oferta} em 3 vezes sem juros. Quer que eu reserve um horário?",
  "Vai pensar": "Oi {nome}, separei um antes e depois de uma paciente com o caso parecido com o seu. Posso te mandar?",
  "Medo ou dor": "Oi {nome}, gravamos um vídeo curto mostrando como é o {oferta} por dentro. É bem mais tranquilo do que parece. Quer ver?",
  "Tempo": "Oi {nome}, abrimos horários depois das 18h. Quer que eu reserve um para o {oferta}?",
  "Já faz em outro lugar": "Oi {nome}, posso te explicar em dois minutos o que o nosso protocolo faz de diferente?",
  "Família ou parceiro": "Oi {nome}, preparei um resumo curto do {oferta} para você mostrar em casa.",
};

export interface RuleMeta {
  name: string;
  when: string;
  channel: string;
  wa: boolean; // vira mensagem de WhatsApp; senão é tarefa da equipe
  wait: number;
  waitLabel: string;
  message: string;
}

export const RULE_META: Record<RuleKey, RuleMeta> = {
  posfu: { name: "Pós-procedimento", when: "Fechou qualquer oferta", channel: "WhatsApp", wa: true, wait: 3, waitLabel: "dias depois",
    message: "Oi {nome}, como você está depois do {proc}? Se puder, me manda uma foto para a Dra. acompanhar." },
  reheat: { name: "Reaquecer quem disse não", when: "Recusou as ofertas e ganhou a etiqueta #reaquecer", channel: "WhatsApp", wa: true, wait: 15, waitLabel: "dias depois",
    message: "Oi {nome}! Separei um antes e depois de uma paciente com o caso parecido com o seu. Ainda tenho a condição do {oferta} até sábado." },
  ret: { name: "Convite de retorno", when: "Passou o prazo de retorno do funil sem nova visita", channel: "WhatsApp", wa: true, wait: 0, waitLabel: "prazo definido em cada funil",
    message: "Oi {nome}, já está na hora da manutenção do {proc}. Posso reservar um horário para você esta semana?" },
  bridge: { name: "Ponte para o funil vizinho", when: "Paciente de um funil só tem horário marcado", channel: "Na consulta", wa: false, wait: 0, waitLabel: "no dia da consulta",
    message: "Avaliar a paciente para o {oferta} durante a consulta." },
  plan: { name: "Convite para o plano", when: "Voltou duas vezes nos últimos 60 dias", channel: "Na recepção", wa: false, wait: 0, waitLabel: "na próxima visita",
    message: "Oi {nome}, você já é de casa! Temos o {plano}: uma sessão de manutenção por mês e prioridade na agenda. Quer saber mais?" },
  indic: { name: "Indicação premiada", when: "Tempo de casa no plano", channel: "WhatsApp", wa: true, wait: 180, waitLabel: "dias no plano",
    message: "Oi {nome}, obrigada por estar com a gente há 6 meses! Você ganhou uma sessão para presentear uma amiga." },
  resgate: { name: "Resgate de sumidas", when: "Sem visita há muito tempo", channel: "WhatsApp", wa: true, wait: 90, waitLabel: "dias sem visita",
    message: "Oi {nome}, sentimos sua falta por aqui. Quer marcar uma avaliação sem custo para ver como está a sua pele?" },
  falta: { name: "Cancelou ou faltou", when: "Agendamento cancelado e sem nova data", channel: "WhatsApp", wa: true, wait: 0, waitLabel: "no mesmo dia",
    message: "Oi {nome}, vi que você não conseguiu vir. Quer remarcar? Tenho horário amanhã." },
};

export function defaultRules(): RuleConfig[] {
  return (Object.keys(RULE_META) as RuleKey[]).map((rule) => ({ rule, enabled: true, waitDays: RULE_META[rule].wait, message: RULE_META[rule].message }));
}

export const DEFAULT_PLAN: PlanConfig = { name: "Plano Manutenção", price: 189, cost: 40, minutes: 40, enabled: true };

export function fillMsg(t: string, v: { nome?: string; proc?: string; oferta?: string; plano?: string }): string {
  return String(t)
    .replace(/\{nome\}/g, v.nome ?? "")
    .replace(/\{proc\}/g, v.proc ?? "procedimento")
    .replace(/\{oferta\}/g, v.oferta ?? v.proc ?? "procedimento")
    .replace(/\{plano\}/g, v.plano ?? "Plano Manutenção");
}

export const FUNNEL_COLORS = ["#0d9488", "#7c3aed", "#2563eb", "#db2777", "#ea580c", "#0891b2", "#65a30d", "#9333ea"];

// Modelos para começar (preços de exemplo; a clínica ajusta).
export const FUNNEL_TEMPLATES: { key: string; f: Omit<SalesFunnel, "id" | "position" | "active" | "bridgeTo"> & { bridgeKey?: string } }[] = [
  { key: "pele", f: { name: "Funil Pele", code: "PEL", color: "#0d9488", returnDays: 30, bridgeKey: "rejuv", steps: [
    { kind: "entry", procedure: "Limpeza de pele", price: 150, cost: 35, minutes: 60 },
    { kind: "up", procedure: "Peeling químico", price: 280, cost: 60, minutes: 40 },
    { kind: "ds1", procedure: "Peeling superficial", price: 190, cost: 40, minutes: 30 },
    { kind: "ds2", procedure: "Máscara de LED", price: 90, cost: 12, minutes: 20 }] } },
  { key: "rejuv", f: { name: "Funil Rejuvenescimento", code: "RJV", color: "#7c3aed", returnDays: 120, bridgeKey: "pele", steps: [
    { kind: "entry", procedure: "Consulta de avaliação", price: 250, cost: 10, minutes: 40 },
    { kind: "up", procedure: "Botox full face", price: 1400, cost: 520, minutes: 40 },
    { kind: "ds1", procedure: "Botox terço superior", price: 900, cost: 320, minutes: 30 },
    { kind: "ds2", procedure: "Skinbooster", price: 650, cost: 240, minutes: 40 }] } },
  { key: "corpo", f: { name: "Funil Corporal", code: "CRP", color: "#2563eb", returnDays: 30, bridgeKey: "pele", steps: [
    { kind: "entry", procedure: "Drenagem linfática", price: 140, cost: 20, minutes: 60 },
    { kind: "up", procedure: "Pacote 10 drenagens", price: 1100, cost: 200, minutes: 600 },
    { kind: "ds1", procedure: "Pacote 5 drenagens", price: 600, cost: 100, minutes: 300 },
    { kind: "ds2", procedure: "Radiofrequência avulsa", price: 180, cost: 25, minutes: 40 }] } },
];

export const PLAN_COLOR = "#d97706";

// Origem da paciente (campo "origem" da ficha) → visual do card.
export const BRIDGE_SOURCE = "Ponte entre funis";
export const NO_SOURCE = "Sem origem";
export interface SourceStyle { code: string; glyph: "meta" | "camera" | "G" | "people" | "chat" | "spark" | "walk" | "bridge" | "dot"; bg: string; fg: string; border?: string }
export function sourceStyle(name: string): SourceStyle {
  const n = name.toLowerCase();
  if (n.includes("instagram")) return { code: "IG", glyph: "camera", bg: "linear-gradient(45deg,#f59e0b,#db2777 55%,#7c3aed)", fg: "#fff" };
  if (n.includes("facebook") || n.includes("meta")) return { code: "MT", glyph: "meta", bg: "linear-gradient(135deg,#1d4ed8,#6366f1)", fg: "#fff" };
  if (n.includes("google")) return { code: "GG", glyph: "G", bg: "#fff", fg: "#2563eb", border: "#e2e7ed" };
  if (n.includes("indica")) return { code: "ID", glyph: "people", bg: "#10b981", fg: "#fff" };
  if (n.includes("whatsapp")) return { code: "WA", glyph: "chat", bg: "#16a34a", fg: "#fff" };
  if (n.includes("cliva") || n.includes("funil")) return { code: "CL", glyph: "spark", bg: "#0f766e", fg: "#fff" };
  if (n.includes("passou")) return { code: "PF", glyph: "walk", bg: "#475569", fg: "#fff" };
  if (n === BRIDGE_SOURCE.toLowerCase()) return { code: "PT", glyph: "bridge", bg: "#0d9488", fg: "#fff" };
  return { code: name.slice(0, 2).toUpperCase() || "SO", glyph: "dot", bg: "#94a3b8", fg: "#fff" };
}

export const normProc = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
export const firstName = (s: string) => s.trim().split(/\s+/)[0] ?? s;
export const initials = (s: string) => s.trim().split(/\s+/).slice(0, 2).map((x) => x[0] ?? "").join("").toUpperCase();
