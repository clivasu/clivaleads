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

// Modelos por profissão: cada uma traz 3 funis ligados por pontes.
// Os preços são exemplos; a clínica ajusta depois.
type Tpl = (typeof FUNNEL_TEMPLATES)[number];
type St = Tpl["f"]["steps"][number];
const st = (kind: St["kind"], procedure: string, price: number, cost: number, minutes: number): St => ({ kind, procedure, price, cost, minutes });
const tpl = (key: string, name: string, code: string, color: string, returnDays: number, bridgeKey: string, steps: St[]): Tpl =>
  ({ key, f: { name, code, color, returnDays, bridgeKey, steps } });

const MORE_TEMPLATES: Tpl[] = [
  // Esteticista (sem injetáveis)
  tpl("facial", "Funil Facial Anti-idade", "FAC", "#db2777", 45, "pele", [
    st("entry", "Avaliação facial", 80, 5, 30), st("up", "Radiofrequência facial (6 sessões)", 900, 150, 300),
    st("ds1", "Radiofrequência facial (3 sessões)", 480, 75, 150), st("ds2", "LED com hidratação", 120, 15, 40)]),
  // Médicos
  tpl("med-consulta", "Funil Consulta", "CON", "#0891b2", 90, "med-emag", [
    st("entry", "Consulta", 400, 20, 40), st("up", "Acompanhamento trimestral", 950, 60, 120),
    st("ds1", "Consulta com retorno", 600, 30, 70), st("ds2", "Teleconsulta de retorno", 250, 10, 25)]),
  tpl("med-emag", "Funil Emagrecimento", "EMG", "#ea580c", 30, "med-consulta", [
    st("entry", "Consulta de emagrecimento", 450, 25, 45), st("up", "Programa de 3 meses", 2400, 200, 240),
    st("ds1", "Programa de 1 mês", 900, 80, 90), st("ds2", "Consulta de retorno", 300, 15, 30)]),
  // Enfermagem
  tpl("enf-feridas", "Funil Feridas", "FER", "#0d9488", 15, "enf-pes", [
    st("entry", "Avaliação de ferida", 150, 20, 40), st("up", "Laserterapia (10 sessões)", 1500, 150, 300),
    st("ds1", "Laserterapia (5 sessões)", 800, 80, 150), st("ds2", "Curativo especial", 120, 35, 30)]),
  tpl("enf-pes", "Funil Pés", "PES", "#2563eb", 30, "enf-vacinas", [
    st("entry", "Avaliação dos pés", 100, 10, 30), st("up", "Laser para fungo na unha (6 sessões)", 900, 90, 180),
    st("ds1", "Laser para fungo na unha (3 sessões)", 480, 45, 90), st("ds2", "Podoprofilaxia", 120, 15, 40)]),
  tpl("enf-vacinas", "Funil Vacinas", "VAC", "#65a30d", 365, "enf-feridas", [
    st("entry", "Vacina da gripe", 120, 60, 15), st("up", "Vacinas da família (pacote)", 900, 520, 60),
    st("ds1", "Esquema adulto (2 vacinas)", 380, 220, 30), st("ds2", "Aplicação em domicílio", 60, 15, 40)]),
  // Odontologia
  tpl("odo-prev", "Funil Prevenção", "PRV", "#0d9488", 180, "odo-sorriso", [
    st("entry", "Avaliação com limpeza", 250, 30, 50), st("up", "Clareamento a laser", 1200, 150, 90),
    st("ds1", "Clareamento caseiro", 700, 120, 30), st("ds2", "Aplicação de flúor", 80, 8, 15)]),
  tpl("odo-sorriso", "Funil Estética do Sorriso", "SOR", "#7c3aed", 180, "odo-prev", [
    st("entry", "Avaliação do sorriso", 150, 10, 40), st("up", "Lentes de contato dental (6 dentes)", 7200, 2400, 360),
    st("ds1", "Facetas em resina (6 dentes)", 3000, 600, 240), st("ds2", "Clareamento caseiro", 700, 120, 30)]),
  tpl("odo-reab", "Funil Reabilitação", "REA", "#2563eb", 180, "odo-prev", [
    st("entry", "Avaliação com tomografia", 300, 80, 45), st("up", "Implante com coroa", 4500, 1500, 180),
    st("ds1", "Prótese fixa", 2800, 900, 150), st("ds2", "Prótese removível", 1500, 450, 90)]),
  // Psicólogo
  tpl("psi-ind", "Funil Terapia Individual", "TIN", "#7c3aed", 30, "psi-casal", [
    st("entry", "Sessão de acolhimento", 180, 5, 50), st("up", "Pacote mensal (4 sessões)", 640, 20, 200),
    st("ds1", "Pacote quinzenal (2 sessões)", 340, 10, 100), st("ds2", "Sessão on-line", 160, 3, 50)]),
  tpl("psi-casal", "Funil Casal e Família", "CAS", "#db2777", 30, "psi-ind", [
    st("entry", "Sessão inicial de casal", 250, 5, 60), st("up", "Pacote mensal de casal (4 sessões)", 900, 20, 240),
    st("ds1", "Casal (2 sessões)", 480, 10, 120), st("ds2", "Sessão individual de orientação", 180, 5, 50)]),
  tpl("psi-aval", "Funil Avaliação", "AVA", "#0891b2", 180, "psi-ind", [
    st("entry", "Entrevista inicial", 200, 5, 50), st("up", "Avaliação neuropsicológica completa", 2200, 120, 600),
    st("ds1", "Avaliação psicológica breve", 1100, 60, 300), st("ds2", "Orientação aos pais", 200, 5, 50)]),
  // Nutricionista
  tpl("nut-emag", "Funil Emagrecimento", "EMG", "#0d9488", 30, "nut-esporte", [
    st("entry", "Consulta com bioimpedância", 250, 15, 60), st("up", "Acompanhamento de 3 meses", 900, 45, 180),
    st("ds1", "Acompanhamento de 1 mês", 380, 20, 90), st("ds2", "Plano alimentar on-line", 150, 5, 30)]),
  tpl("nut-esporte", "Funil Esportivo", "ESP", "#ea580c", 30, "nut-emag", [
    st("entry", "Consulta esportiva", 280, 15, 60), st("up", "Acompanhamento esportivo de 3 meses", 1050, 50, 180),
    st("ds1", "Consulta com retorno", 420, 25, 90), st("ds2", "Avaliação de composição corporal", 120, 10, 30)]),
  tpl("nut-gestante", "Funil Gestante e Família", "GES", "#db2777", 45, "nut-emag", [
    st("entry", "Consulta da gestante", 250, 15, 60), st("up", "Acompanhamento da gestação (3 consultas)", 680, 40, 180),
    st("ds1", "Consulta com retorno", 420, 25, 90), st("ds2", "Cardápio da família on-line", 150, 5, 30)]),
];

// Todos os modelos (o servidor cria os funis a partir desta lista).
export const ALL_TEMPLATES: Tpl[] = [...FUNNEL_TEMPLATES, ...MORE_TEMPLATES];

export const PROFESSIONS: { key: string; label: string; templates: string[] }[] = [
  { key: "estetica", label: "Esteticista", templates: ["pele", "facial", "corpo"] },
  { key: "medicos", label: "Médicos", templates: ["med-consulta", "rejuv", "med-emag"] },
  { key: "enfermagem", label: "Enfermagem", templates: ["enf-feridas", "enf-pes", "enf-vacinas"] },
  { key: "odontologia", label: "Odontologia", templates: ["odo-prev", "odo-sorriso", "odo-reab"] },
  { key: "psicologia", label: "Psicólogo", templates: ["psi-ind", "psi-casal", "psi-aval"] },
  { key: "nutricao", label: "Nutricionista", templates: ["nut-emag", "nut-esporte", "nut-gestante"] },
];

// Pontes dos modelos escolhidos: a ponte sugerida, se esse funil também foi escolhido;
// senão, o próximo funil da lista (assim nenhum funil fica sem ponte).
export function bridgePlan(keys: string[]): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  keys.forEach((k, i) => {
    const b = ALL_TEMPLATES.find((t) => t.key === k)?.f.bridgeKey;
    out[k] = b && b !== k && keys.includes(b) ? b : keys.length > 1 ? keys[(i + 1) % keys.length] : null;
  });
  return out;
}

export const templatesOf = (profession: string): Tpl[] => {
  const p = PROFESSIONS.find((x) => x.key === profession) ?? PROFESSIONS[0];
  return p.templates.map((k) => ALL_TEMPLATES.find((t) => t.key === k)).filter((t): t is Tpl => !!t);
};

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
