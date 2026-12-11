import type { FlowStep, LeadAnswer, StepConfig } from "@/lib/types";
import { varKey } from "@/lib/personalize";

// Números da prévia da clínica (bloco "clinic_preview"): saem só do que a
// pessoa respondeu no quiz. Sem resposta, usa um exemplo e a tela avisa.

export const PREVIEW_KEYS = { clinic: "clinica", leads: "contatos", rate: "marcam", ticket: "ticket", pains: "vazamentos" } as const;
const SAMPLE = { leads: 55, rate: 3.5, ticket: 350 };

// De cada 10 contatos que hoje não marcam, quantos voltam na simulação.
export const RECOVER_OPTIONS = [1, 2, 3] as const;
export const RECOVER_DEFAULT = 2;
export const DAYS = 30;

function flatten(steps: FlowStep[]): FlowStep[] {
  return steps.flatMap((s) => [s, ...flatten(s.children ?? [])]);
}

// Resposta mais recente da pergunta com essa variável.
export function answerByKey(steps: FlowStep[], answers: LeadAnswer[], key: string): LeadAnswer | undefined {
  const k = varKey(key);
  const step = flatten(steps).find((s) => varKey(s.config.key) === k);
  const title = (step?.config.title ?? "").trim();
  if (!step || !title) return undefined;
  for (let i = answers.length - 1; i >= 0; i--) if (answers[i].question_title.trim() === title) return answers[i];
  return undefined;
}

export interface ClinicNumbers {
  clinic: string; // nome da clínica ("" = não disse)
  leads: number; // contatos por mês
  booked: number; // marcam hoje
  lost: number; // não marcam
  ticket: number; // valor médio da primeira vez
  revenue: number; // faturamento de novos pacientes hoje
  sample: boolean; // falta alguma resposta: número de exemplo
}

const positive = (v: string | undefined): number | null => {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function clinicNumbers(steps: FlowStep[], answers: LeadAnswer[], keys: StepConfig["preview_keys"] = {}): ClinicNumbers {
  const get = (k: keyof typeof PREVIEW_KEYS) => answerByKey(steps, answers, keys?.[k] || PREVIEW_KEYS[k]);
  const l = positive(get("leads")?.answer_value);
  const r = positive(get("rate")?.answer_value);
  const t = positive(get("ticket")?.answer_value);
  const leads = Math.round(l ?? SAMPLE.leads);
  const booked = Math.min(leads, Math.max(1, Math.round((leads * Math.min(10, r ?? SAMPLE.rate)) / 10)));
  const ticket = t ?? SAMPLE.ticket;
  return {
    clinic: (get("clinic")?.answer_label ?? "").trim().replace(/\s+/g, " ").slice(0, 40),
    leads, booked, lost: leads - booked, ticket, revenue: booked * ticket,
    sample: l === null || r === null || t === null,
  };
}

// Simulação: `outOf10` de cada 10 contatos perdidos voltam e marcam.
export function recover(n: ClinicNumbers, outOf10: number): { patients: number; money: number; total: number } {
  const patients = Math.round((n.lost * Math.max(0, Math.min(10, outOf10))) / 10);
  const money = patients * n.ticket;
  return { patients, money, total: n.revenue + money };
}

// Respostas marcadas (na ordem em que aparecem na lista) com o que a Cliva faz.
export function matchesFor<T extends { value: string }>(list: T[], picked: string | undefined): T[] {
  const set = new Set(String(picked ?? "").split(",").map((x) => x.trim()).filter(Boolean));
  return list.filter((m) => set.has(m.value));
}

/* ---------------- Mapa: pacientes andando pelo Ecossistema ---------------- */

export type MapNode = "ads" | "quiz" | "wa" | "agenda" | "consult" | "back" | "money";
export type MapMode = "today" | "cliva";

// Centro de cada parte no desenho (360 x 440).
export const MAP_W = 360;
export const MAP_H = 440;
export const MAP_POS: Record<MapNode, [number, number]> = {
  ads: [80, 42], quiz: [280, 42],
  agenda: [80, 164], wa: [280, 164],
  consult: [80, 286], back: [280, 286],
  money: [80, 400],
};

const ROUTES: Record<MapMode, { ok: MapNode[]; back: MapNode[]; lost: MapNode[] }> = {
  // Hoje: sem pré-atendimento e sem fila de retorno.
  today: { ok: ["ads", "wa", "agenda", "consult", "money"], back: ["ads", "wa", "back"], lost: ["ads", "wa", "back"] },
  cliva: { ok: ["ads", "quiz", "wa", "agenda", "consult", "money"], back: ["ads", "quiz", "wa", "back", "agenda", "consult", "money"], lost: ["ads", "quiz", "wa", "back"] },
};

export interface Traveler { id: number; route: MapNode[]; start: number; kind: "ok" | "back" | "lost" }

export const MAP_SECONDS = 24; // um mês em 24 segundos
const TRAVELERS = 22;

// Distribui os bonequinhos na mesma proporção dos números da pessoa.
export function travelers(n: ClinicNumbers, mode: MapMode, outOf10 = RECOVER_DEFAULT): Traveler[] {
  const share = n.booked / Math.max(1, n.leads);
  const ok = Math.max(1, Math.min(TRAVELERS - 3, Math.round(TRAVELERS * share)));
  const rest = TRAVELERS - ok;
  const back = mode === "cliva" ? Math.max(1, Math.round((rest * outOf10) / 10)) : 0;
  // Intercala para não saírem todos os "ok" primeiro.
  const kinds: Traveler["kind"][] = [];
  const left = { ok, back, lost: rest - back };
  const total = { ...left };
  for (let i = 0; i < TRAVELERS; i++) {
    const next = (["back", "ok", "lost"] as const)
      .filter((k) => left[k] > 0)
      .sort((a, b) => left[b] / total[b] - left[a] / total[a])[0];
    kinds.push(next);
    left[next]--;
  }
  return kinds.map((kind, id) => ({ id, kind, start: 0.3 + (id * (MAP_SECONDS - 9)) / (TRAVELERS - 1), route: ROUTES[mode][kind] }));
}

const HOP = 1.15; // segundos entre duas partes
const REST = 0.15; // pausa dentro de cada parte

// Onde o bonequinho está no segundo `t`. null = ainda não saiu ou já chegou.
export function travelerAt(tr: Traveler, t: number): { x: number; y: number; from: MapNode; to: MapNode; resting: MapNode | null } | null {
  const local = t - tr.start;
  if (local < 0) return null;
  const leg = HOP + REST;
  const i = Math.floor(local / leg);
  if (i >= tr.route.length - 1) return null;
  const from = tr.route[i];
  const to = tr.route[i + 1];
  const into = local - i * leg;
  const raw = Math.max(0, Math.min(1, (into - REST) / HOP));
  // Devagar no meio do caminho (onde o bonequinho aparece) e rápido atrás das partes.
  const c = raw - 0.5;
  const u = 0.5 + 0.4 * c + 2.4 * c * c * c;
  const [x0, y0] = MAP_POS[from];
  const [x1, y1] = MAP_POS[to];
  return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u, from, to, resting: into < REST ? from : null };
}
