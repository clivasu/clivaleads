import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { cleanAnamnesis, healthAlerts, type Anamnesis } from "@/lib/patients";
import type { ApptLite, PatientBase } from "@/lib/patient-insights";

// Fichas de pacientes (schedule_patients + 0019). RLS: membros da clínica.

export interface PatientRecord {
  id: string; name: string; phone: string | null; cpf: string | null; rg: string | null; birth_date: string | null;
  gender: string | null; email: string | null; occupation: string | null; source: string | null; notes: string | null;
  address: Record<string, string>; emergency_contact: Record<string, string>; anamnesis: Anamnesis;
  consent_at: string | null; created_at: string; updated_at: string | null; lead_session_id: string | null;
}

export interface PatientVisit {
  id: string; starts_at: string; ends_at: string; procedure: string; professional: string; status: string;
  is_return: boolean; price_cents: number | null; source: string | null;
}

export interface PatientLead {
  id: string; created_at: string; flow_name: string | null; procedure: string | null; score: number; status: string;
  utm_source: string | null; answers: { question_title: string; answer_label: string }[];
}

export interface PatientChartData {
  record: PatientRecord;
  visits: PatientVisit[];
  lead: PatientLead | null;
  extended: boolean; // false = banco sem a 0019 (só nome/telefone/observações)
}

export const PATIENTS_PAGE = 30;

export async function getPatientChart(orgId: string, id: string): Promise<PatientChartData | null> {
  if (!isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: p } = await supabase.from("schedule_patients").select("*").eq("organization_id", orgId).eq("id", id).maybeSingle();
  if (!p) return null;
  const r = p as Record<string, unknown>;
  const record: PatientRecord = {
    id: r.id as string, name: r.name as string, phone: (r.phone as string) ?? null, cpf: (r.cpf as string) ?? null,
    rg: (r.rg as string) ?? null, birth_date: (r.birth_date as string) ?? null, gender: (r.gender as string) ?? null,
    email: (r.email as string) ?? null, occupation: (r.occupation as string) ?? null, source: (r.source as string) ?? null,
    notes: (r.notes as string) ?? null, address: (r.address as Record<string, string>) ?? {},
    emergency_contact: (r.emergency_contact as Record<string, string>) ?? {}, anamnesis: cleanAnamnesis(r.anamnesis),
    consent_at: (r.consent_at as string) ?? null, created_at: r.created_at as string, updated_at: (r.updated_at as string) ?? null,
    lead_session_id: (r.lead_session_id as string) ?? null,
  };

  const [{ data: ap }, { data: pros }, { data: procs }] = await Promise.all([
    supabase.from("schedule_appointments").select("*").eq("organization_id", orgId).eq("patient_id", id).order("starts_at", { ascending: false }).limit(500),
    supabase.from("schedule_professionals").select("id, name").eq("organization_id", orgId),
    supabase.from("schedule_procedures").select("*").eq("organization_id", orgId),
  ]);
  const proName = new Map((pros ?? []).map((x) => [x.id as string, x.name as string]));
  const price = new Map((procs ?? []).map((x) => [String(x.name).toLowerCase(), (x as { price_cents?: number }).price_cents ?? null]));
  const visits: PatientVisit[] = ((ap ?? []) as Record<string, unknown>[]).map((a) => ({
    id: a.id as string, starts_at: a.starts_at as string, ends_at: a.ends_at as string, procedure: a.procedure_name as string,
    professional: proName.get(a.professional_id as string) ?? "—", status: a.status as string, is_return: Boolean(a.is_return),
    price_cents: price.get(String(a.procedure_name).toLowerCase()) ?? null, source: (a.source as string) ?? null,
  }));

  // Origem: lead ligado à ficha ou, na falta, o lead mais recente com o mesmo telefone.
  let leadRow: Record<string, unknown> | null = null;
  const cols = "id, created_at, procedure, score, status, utm_source, phone, flow:flows(name), answers:lead_answers(question_title, answer_label)";
  if (record.lead_session_id) {
    ({ data: leadRow } = await supabase.from("lead_sessions").select(cols).eq("id", record.lead_session_id).maybeSingle());
  }
  if (!leadRow && record.phone && record.phone.length >= 10) {
    const tail = record.phone.slice(-9);
    const { data } = await supabase.from("lead_sessions").select(cols).eq("organization_id", orgId).ilike("phone", `%${tail}`).order("created_at", { ascending: false }).limit(1);
    leadRow = (data?.[0] as Record<string, unknown>) ?? null;
  }
  const flow = leadRow ? (Array.isArray(leadRow.flow) ? leadRow.flow[0] : leadRow.flow) as { name?: string } | null : null;
  const lead: PatientLead | null = leadRow ? {
    id: leadRow.id as string, created_at: leadRow.created_at as string, flow_name: flow?.name ?? null,
    procedure: (leadRow.procedure as string) ?? null, score: Number(leadRow.score) || 0, status: leadRow.status as string,
    utm_source: (leadRow.utm_source as string) ?? null, answers: (leadRow.answers as PatientLead["answers"]) ?? [],
  } : null;

  return { record, visits, lead, extended: "anamnesis" in r };
}

// ── Lista com indicadores (filtros de Pacientes) ─────────────────────────────
// Lê todos os pacientes e horários da clínica em blocos de 1.000 (limite do
// PostgREST) e calcula os indicadores em memória. Cobre clínicas de até
// ~20 mil pacientes / 60 mil horários; acima disso a lista avisa que cortou.
const CHUNK = 1000;
const MAX_PATIENTS = 20_000;
const MAX_APPTS = 60_000;

async function readAll<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, cap: number,
): Promise<{ rows: T[]; truncated: boolean; error: boolean }> {
  const rows: T[] = [];
  for (let from = 0; from < cap; from += CHUNK) {
    const { data, error } = await fetchPage(from, from + CHUNK - 1);
    if (error) return { rows, truncated: false, error: true };
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < CHUNK) return { rows, truncated: false, error: false };
  }
  return { rows, truncated: true, error: false };
}

export interface PatientInsightsResult {
  patients: PatientBase[];
  appts: ApptLite[];
  truncated: boolean;
  demo: boolean;
}

export async function loadPatientInsights(orgId: string): Promise<PatientInsightsResult> {
  if (!isSupabaseConfigured) return { ...demoPatientInsights(), truncated: false, demo: true };
  const supabase = await createClient();
  const [pats, aps, { data: procs }] = await Promise.all([
    readAll<Record<string, unknown>>((a, b) => supabase.from("schedule_patients").select("*").eq("organization_id", orgId).order("id").range(a, b), MAX_PATIENTS),
    readAll<Record<string, unknown>>((a, b) => supabase.from("schedule_appointments").select("id, patient_id, starts_at, status, procedure_name")
      .eq("organization_id", orgId).not("patient_id", "is", null).order("id").range(a, b), MAX_APPTS),
    supabase.from("schedule_procedures").select("*").eq("organization_id", orgId),
  ]);
  const price = new Map((procs ?? []).map((x) => [String(x.name).toLowerCase(), (x as { price_cents?: number | null }).price_cents ?? null]));
  const patients: PatientBase[] = pats.rows.map((x) => ({
    id: x.id as string, name: (x.name as string) ?? "", phone: (x.phone as string) ?? null, cpf: (x.cpf as string) ?? null,
    email: (x.email as string) ?? null, birth_date: (x.birth_date as string) ?? null, created_at: x.created_at as string,
    source: (x.source as string) ?? null, alerts: healthAlerts(cleanAnamnesis(x.anamnesis)),
  }));
  const appts: ApptLite[] = aps.rows.map((a) => ({
    patient_id: a.patient_id as string, starts_at: a.starts_at as string, status: a.status as string,
    procedure_name: (a.procedure_name as string) ?? "", price_cents: price.get(String(a.procedure_name ?? "").toLowerCase()) ?? null,
  }));
  return { patients, appts, truncated: pats.truncated || aps.truncated, demo: false };
}

// Dados de exemplo para o modo demonstração (sem Supabase): históricos variados.
function demoPatientInsights(): { patients: PatientBase[]; appts: ApptLite[] } {
  const now = Date.now();
  const at = (days: number, hour = 13) => new Date(Math.floor((now + days * 86_400_000) / 86_400_000) * 86_400_000 + hour * 3_600_000).toISOString();
  const base = (id: string, name: string, phone: string, createdDays: number, source: string | null = null): PatientBase => ({
    id, name, phone, cpf: null, email: null, birth_date: null, created_at: at(createdDays), source, alerts: [],
  });
  const patients = [
    base("demo-p1", "Alane Sousa", "11957941289", -400, "Funil"),
    base("demo-p2", "Aline Campos Lima", "61986740517", -300),
    base("demo-p3", "Aline Gomes Siqueira", "61988959708", -200, "Instagram"),
    base("demo-p4", "Aline Leal Martins", "61989754437", -20, "Funil"),
    base("demo-p5", "Aline Oliveira Castro", "61984062054", -250),
    base("demo-p6", "Amanda Costa Araújo", "61989191423", -60),
    base("demo-p7", "Amanda Fontes Farias", "61983908307", -500, "Indicação"),
    base("demo-p8", "Ana Castro Cardoso", "61987015619", -180),
  ];
  const A = (patient_id: string, days: number, status: string, procedure_name: string, price = 35000): ApptLite =>
    ({ patient_id, starts_at: at(days), status, procedure_name, price_cents: price });
  const appts: ApptLite[] = [
    A("demo-p1", -380, "done", "Botox"), A("demo-p1", -200, "done", "Botox"), A("demo-p1", -120, "done", "Preenchimento", 120000),
    A("demo-p1", -45, "done", "Botox"), A("demo-p1", -44, "done", "Retorno", 0), A("demo-p1", 6, "confirmed", "Botox"),
    A("demo-p2", -260, "done", "Limpeza de pele", 18000), A("demo-p2", -190, "done", "Limpeza de pele", 18000), A("demo-p2", -150, "done", "Peeling", 25000),
    A("demo-p3", -95, "done", "Bioestimulador", 150000), A("demo-p3", -30, "cancelled", "Bioestimulador", 150000),
    A("demo-p4", -5, "registered", "Avaliação", 0),
    A("demo-p5", -210, "done", "Avaliação", 0), A("demo-p5", -12, "done", "Skinbooster", 90000),
    A("demo-p7", -480, "done", "Harmonização", 300000), A("demo-p7", -300, "done", "Botox"), A("demo-p7", -100, "done", "Botox"),
    A("demo-p7", -40, "done", "Botox"), A("demo-p7", -10, "done", "Preenchimento", 120000),
    A("demo-p8", -175, "done", "Limpeza de pele", 18000),
  ];
  return { patients, appts };
}
