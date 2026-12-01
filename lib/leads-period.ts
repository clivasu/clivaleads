// Filtro de período da lista de Leads (fuso de Brasília, UTC-3).
// Intervalo meio-aberto [from, to) sobre lead_sessions.created_at.
import { brToday } from "@/lib/dashboard-period";

export type LeadPeriodKey = "todos" | "hoje" | "semana" | "mes" | "dia" | "personalizado";

export const LEAD_PERIODS: { key: LeadPeriodKey; label: string }[] = [
  { key: "todos", label: "Todos" },
  { key: "hoje", label: "Hoje" },
  { key: "semana", label: "Esta semana" },
  { key: "mes", label: "Este mês" },
  { key: "dia", label: "Escolher dia" },
  { key: "personalizado", label: "Personalizado" },
];

export interface LeadPeriod {
  key: LeadPeriodKey;
  label: string;      // "Hoje", "Esta semana (30/11 – 06/12)"…
  from: string | null; // ISO UTC (null = sem filtro)
  to: string | null;
  de: string;          // AAAA-MM-DD (primeiro dia, inclusive)
  ate: string;         // AAAA-MM-DD (último dia, inclusive)
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 366 * 5;

const midnight = (ymd: string) => new Date(`${ymd}T03:00:00.000Z`); // 00:00 em Brasília
function addDays(ymd: string, n: number) { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function addMonths(ymd: string, n: number) { const [y, m] = ymd.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1, 12)).toISOString().slice(0, 10); }
const short = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
const full = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}`;
const validYmd = (v: string) => YMD.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
const span = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000) + 1;

type SP = Record<string, string | string[] | undefined>;
const one = (sp: SP, k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""; };

export function resolveLeadPeriod(sp: SP, now: Date = new Date()): LeadPeriod {
  const today = brToday(now);
  const raw = one(sp, "periodo") as LeadPeriodKey;
  let key: LeadPeriodKey = LEAD_PERIODS.some((p) => p.key === raw) ? raw : "todos";
  let de = today, ate = today, label = "";

  if (key === "dia") {
    const d = one(sp, "de");
    if (validYmd(d)) { de = ate = d; label = d === today ? "Hoje" : full(d); }
    else key = "todos";
  }
  if (key === "personalizado") {
    let a = one(sp, "de"), b = one(sp, "ate");
    if (!validYmd(a) || !validYmd(b)) key = "todos";
    else {
      if (a > b) [a, b] = [b, a];
      if (span(a, b) > MAX_DAYS) a = addDays(b, -(MAX_DAYS - 1));
      de = a; ate = b;
      label = a === b ? full(a) : `${full(a)} – ${full(b)}`;
    }
  }
  if (key === "hoje") label = "Hoje";
  if (key === "semana") {
    // Semana de segunda a domingo.
    const dow = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = domingo
    de = addDays(today, -((dow + 6) % 7));
    ate = addDays(de, 6);
    label = `Esta semana (${short(de)} – ${short(ate)})`;
  }
  if (key === "mes") {
    de = `${today.slice(0, 7)}-01`;
    ate = addDays(addMonths(de, 1), -1);
    label = "Este mês";
  }
  if (key === "todos") return { key, label: "Todos", from: null, to: null, de: today, ate: today };

  return { key, label, from: midnight(de).toISOString(), to: midnight(addDays(ate, 1)).toISOString(), de, ate };
}

// Monta a query da URL preservando o período ao trocar de página.
export function leadsQuery(p: { periodo: LeadPeriodKey; de?: string; ate?: string; pagina?: number }): string {
  const q = new URLSearchParams();
  if (p.periodo !== "todos") q.set("periodo", p.periodo);
  if (p.periodo === "dia" && p.de) q.set("de", p.de);
  if (p.periodo === "personalizado" && p.de && p.ate) { q.set("de", p.de); q.set("ate", p.ate); }
  if (p.pagina && p.pagina > 1) q.set("pagina", String(p.pagina));
  return q.toString();
}
