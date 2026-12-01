// Indicadores de cada paciente a partir da agenda, para filtrar e ordenar a
// lista de Pacientes (mais atendidos, sumidos, sem resposta…). Funções puras.
import { brToday } from "@/lib/dashboard-period";
import { onlyDigits } from "@/lib/patients";

export interface ApptLite {
  patient_id: string;
  starts_at: string;     // ISO
  status: string;        // registered | confirmed | in_progress | done | cancelled
  procedure_name: string;
  price_cents: number | null;
}

export interface PatientBase {
  id: string; name: string; phone: string | null; cpf: string | null; email: string | null;
  birth_date: string | null; created_at: string; source: string | null; alerts: string[];
}

export type Situation = "agendado" | "ativo" | "sumido" | "sem_resposta" | "nunca";

export const SITUATIONS: { key: Situation; label: string; hint: string }[] = [
  { key: "agendado", label: "Com horário marcado", hint: "Tem um agendamento futuro." },
  { key: "ativo", label: "Em dia", hint: "Foi atendido dentro do prazo escolhido e não tem pendência." },
  { key: "sumido", label: "Muito tempo sem vir", hint: "Já foi atendido, mas está há mais tempo que o prazo escolhido sem atendimento e sem horário marcado." },
  { key: "sem_resposta", label: "Não respondeu mais", hint: "O último horário foi cancelado ou não teve atendimento concluído, e não remarcou." },
  { key: "nunca", label: "Nunca atendido", hint: "Tem ficha, mas nenhum atendimento concluído e nenhum horário marcado." },
];

export interface PatientInsight extends PatientBase {
  visits: number;          // atendimentos concluídos
  days: number;            // dias diferentes com atendimento concluído
  missed: number;          // horários passados sem atendimento concluído (faltas)
  cancelled: number;
  scheduled_total: number; // todos os horários já marcados (inclusive futuros)
  first_visit: string | null;
  last_visit: string | null;   // último atendimento concluído
  last_appt: string | null;    // último horário passado (qualquer status)
  last_appt_status: "done" | "missed" | "cancelled" | null;
  next_visit: string | null;
  days_since: number | null;   // dias desde o último atendimento concluído
  avg_gap_days: number | null; // intervalo médio entre atendimentos
  top_procedure: string | null;
  procedures: number;          // procedimentos diferentes já feitos
  spent_cents: number;         // soma dos preços dos procedimentos concluídos
  situation: Situation;
}

export type PatientSort =
  | "nome" | "mais_atendidos" | "menos_atendidos" | "mais_dias" | "mais_tempo_sem_vir"
  | "atendido_recente" | "proximo" | "mais_faltas" | "maior_gasto" | "cadastro_recente";

export const PATIENT_SORTS: { key: PatientSort; label: string }[] = [
  { key: "nome", label: "Nome (A–Z)" },
  { key: "mais_atendidos", label: "Mais atendidos" },
  { key: "menos_atendidos", label: "Menos atendidos" },
  { key: "mais_dias", label: "Mais dias de atendimento" },
  { key: "mais_tempo_sem_vir", label: "Mais tempo sem vir" },
  { key: "atendido_recente", label: "Atendido mais recentemente" },
  { key: "proximo", label: "Próximo horário" },
  { key: "mais_faltas", label: "Mais faltas e cancelamentos" },
  { key: "maior_gasto", label: "Maior valor gasto" },
  { key: "cadastro_recente", label: "Cadastro mais recente" },
];

export const AWAY_OPTIONS = [30, 60, 90, 180, 365] as const;
export const DEFAULT_AWAY = 90;

export interface PatientFilters {
  q: string;
  situacao: Situation | "todos";
  ordem: PatientSort;
  min: number | null;  // atendimentos mín.
  max: number | null;  // atendimentos máx.
  dias: number | null; // dias de atendimento mín.
  sem: number;         // prazo (dias) para "muito tempo sem vir"
}

const DAY = 86_400_000;
const brDay = (iso: string) => brToday(new Date(iso));

export function computeInsights(patients: PatientBase[], appts: ApptLite[], opts: { now?: Date; awayDays?: number } = {}): PatientInsight[] {
  const now = opts.now ?? new Date();
  const away = opts.awayDays ?? DEFAULT_AWAY;
  const nowMs = now.getTime();
  const today = brToday(now);
  const byPatient = new Map<string, ApptLite[]>();
  for (const a of appts) {
    const list = byPatient.get(a.patient_id);
    if (list) list.push(a); else byPatient.set(a.patient_id, [a]);
  }

  return patients.map((p) => {
    const list = (byPatient.get(p.id) ?? []).slice().sort((x, y) => x.starts_at.localeCompare(y.starts_at));
    let visits = 0, missed = 0, cancelled = 0, spent = 0;
    let firstVisit: string | null = null, lastVisit: string | null = null, lastAppt: string | null = null, next: string | null = null;
    let lastStatus: PatientInsight["last_appt_status"] = null;
    const doneDays = new Set<string>();
    const procCount = new Map<string, number>();

    for (const a of list) {
      const t = Date.parse(a.starts_at);
      if (Number.isNaN(t)) continue;
      if (t >= nowMs) {
        if (a.status !== "cancelled" && !next) next = a.starts_at;
        continue;
      }
      // Horário de hoje ainda não baixado não conta como falta.
      const pendingToday = a.status !== "done" && a.status !== "cancelled" && brDay(a.starts_at) === today;
      if (pendingToday) continue;
      lastAppt = a.starts_at;
      if (a.status === "done") {
        visits++;
        doneDays.add(brDay(a.starts_at));
        firstVisit ??= a.starts_at;
        lastVisit = a.starts_at;
        spent += a.price_cents ?? 0;
        const key = a.procedure_name.trim();
        if (key) procCount.set(key, (procCount.get(key) ?? 0) + 1);
        lastStatus = "done";
      } else if (a.status === "cancelled") {
        cancelled++;
        lastStatus = "cancelled";
      } else {
        missed++;
        lastStatus = "missed";
      }
    }

    const daysSince = lastVisit ? Math.max(0, Math.floor((nowMs - Date.parse(lastVisit)) / DAY)) : null;
    const dayList = [...doneDays].sort();
    const avgGap = dayList.length >= 2
      ? Math.round((Date.parse(`${dayList[dayList.length - 1]}T12:00:00Z`) - Date.parse(`${dayList[0]}T12:00:00Z`)) / DAY / (dayList.length - 1))
      : null;
    let top: string | null = null, topN = 0;
    for (const [k, n] of procCount) if (n > topN) { top = k; topN = n; }

    let situation: Situation;
    if (next) situation = "agendado";
    else if (lastStatus === "missed" || lastStatus === "cancelled") situation = "sem_resposta";
    else if (visits === 0) situation = "nunca";
    else if ((daysSince ?? 0) > away) situation = "sumido";
    else situation = "ativo";

    return {
      ...p,
      visits, days: doneDays.size, missed, cancelled,
      scheduled_total: list.filter((a) => a.status !== "cancelled").length,
      first_visit: firstVisit, last_visit: lastVisit, last_appt: lastAppt, last_appt_status: lastStatus,
      next_visit: next, days_since: daysSince, avg_gap_days: avgGap,
      top_procedure: top, procedures: procCount.size, spent_cents: spent, situation,
    };
  });
}

type SP = Record<string, string | string[] | undefined>;
const one = (sp: SP, k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""; };
const intOrNull = (v: string, max = 10_000) => {
  if (!/^\d{1,6}$/.test(v)) return null;
  return Math.min(max, Number(v));
};

export function parsePatientFilters(sp: SP): PatientFilters {
  const sit = one(sp, "situacao");
  const ordem = one(sp, "ordem");
  const sem = Number(one(sp, "sem"));
  let min = intOrNull(one(sp, "min"));
  let max = intOrNull(one(sp, "max"));
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  return {
    q: one(sp, "q").slice(0, 80),
    situacao: SITUATIONS.some((s) => s.key === sit) ? (sit as Situation) : "todos",
    ordem: PATIENT_SORTS.some((s) => s.key === ordem) ? (ordem as PatientSort) : "nome",
    min, max,
    dias: intOrNull(one(sp, "dias")),
    sem: (AWAY_OPTIONS as readonly number[]).includes(sem) ? sem : DEFAULT_AWAY,
  };
}

export function patientsQuery(f: Partial<PatientFilters> & { pagina?: number }): string {
  const q = new URLSearchParams();
  if (f.q) q.set("q", f.q);
  if (f.situacao && f.situacao !== "todos") q.set("situacao", f.situacao);
  if (f.ordem && f.ordem !== "nome") q.set("ordem", f.ordem);
  if (f.min != null) q.set("min", String(f.min));
  if (f.max != null) q.set("max", String(f.max));
  if (f.dias != null) q.set("dias", String(f.dias));
  if (f.sem && f.sem !== DEFAULT_AWAY) q.set("sem", String(f.sem));
  if (f.pagina && f.pagina > 1) q.set("pagina", String(f.pagina));
  return q.toString();
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function matchesSearch(p: PatientBase, q: string): boolean {
  const term = q.trim();
  if (!term) return true;
  const digits = onlyDigits(term);
  if (digits.length >= 3 && (onlyDigits(p.phone ?? "").includes(digits) || onlyDigits(p.cpf ?? "").includes(digits))) return true;
  return fold(p.name).includes(fold(term)) || (!!p.email && fold(p.email).includes(fold(term)));
}

const byName = (a: PatientInsight, b: PatientInsight) => a.name.localeCompare(b.name, "pt-BR");
const desc = (a: number, b: number) => b - a;

export function sortInsights(list: PatientInsight[], ordem: PatientSort): PatientInsight[] {
  const out = list.slice();
  const tie = (n: number, a: PatientInsight, b: PatientInsight) => n || byName(a, b);
  const nullLast = (a: string | null, b: string | null, dir: 1 | -1) => {
    if (a === b) return 0;
    if (!a) return 1;
    if (!b) return -1;
    return a < b ? -dir : dir;
  };
  switch (ordem) {
    case "mais_atendidos": return out.sort((a, b) => tie(desc(a.visits, b.visits) || desc(a.days, b.days), a, b));
    case "menos_atendidos": return out.sort((a, b) => tie(a.visits - b.visits || a.days - b.days, a, b));
    case "mais_dias": return out.sort((a, b) => tie(desc(a.days, b.days) || desc(a.visits, b.visits), a, b));
    // Quem nunca veio vai para o fim: "sem vir" só faz sentido para quem já veio.
    case "mais_tempo_sem_vir": return out.sort((a, b) => tie(nullLast(a.last_visit, b.last_visit, 1), a, b));
    case "atendido_recente": return out.sort((a, b) => tie(nullLast(a.last_visit, b.last_visit, -1), a, b));
    case "proximo": return out.sort((a, b) => tie(nullLast(a.next_visit, b.next_visit, 1), a, b));
    case "mais_faltas": return out.sort((a, b) => tie(desc(a.missed + a.cancelled, b.missed + b.cancelled), a, b));
    case "maior_gasto": return out.sort((a, b) => tie(desc(a.spent_cents, b.spent_cents), a, b));
    case "cadastro_recente": return out.sort((a, b) => tie(b.created_at.localeCompare(a.created_at), a, b));
    default: return out.sort(byName);
  }
}

// Filtros fora da situação (busca, quantas vezes, quantos dias).
export function baseFilter(list: PatientInsight[], f: PatientFilters): PatientInsight[] {
  return list.filter((p) =>
    matchesSearch(p, f.q)
    && (f.min === null || p.visits >= f.min)
    && (f.max === null || p.visits <= f.max)
    && (f.dias === null || p.days >= f.dias));
}

export function countBySituation(list: PatientInsight[]): Record<Situation | "todos", number> {
  const c: Record<Situation | "todos", number> = { todos: list.length, agendado: 0, ativo: 0, sumido: 0, sem_resposta: 0, nunca: 0 };
  for (const p of list) c[p.situation]++;
  return c;
}

export function applyPatientFilters(list: PatientInsight[], f: PatientFilters): PatientInsight[] {
  const base = baseFilter(list, f);
  const sit = f.situacao === "todos" ? base : base.filter((p) => p.situation === f.situacao);
  return sortInsights(sit, f.ordem);
}

// Mensagem de WhatsApp de acordo com a situação do paciente.
export function patientMessage(p: Pick<PatientInsight, "name" | "situation" | "top_procedure">, clinic: string): string {
  const first = p.name.trim().split(/\s+/)[0] ?? "";
  const hi = `Oi, ${first}! Tudo bem? Aqui é da ${clinic}.`;
  switch (p.situation) {
    case "sumido":
      return `${hi} Faz um tempinho que você não vem${p.top_procedure ? ` fazer ${p.top_procedure}` : ""}. Quer que eu veja um horário para você?`;
    case "sem_resposta":
      return `${hi} Vi que seu último horário não aconteceu. Quer que eu remarque para um dia melhor para você?`;
    case "nunca":
      return `${hi} Você ainda tem interesse em agendar seu primeiro atendimento? Posso ver um horário para você.`;
    case "agendado":
      return `${hi} Passando para confirmar seu próximo horário com a gente.`;
    default:
      return `${hi} Como você está depois do último atendimento?`;
  }
}

export function relativeDays(n: number | null): string {
  if (n === null) return "";
  if (n === 0) return "hoje";
  if (n === 1) return "há 1 dia";
  if (n < 60) return `há ${n} dias`;
  if (n < 365) return `há ${Math.round(n / 30)} meses`;
  const y = Math.floor(n / 365);
  return y === 1 ? "há 1 ano" : `há ${y} anos`;
}
