import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getFlowById } from "@/lib/data/flows";
import { listLeadsByFlow } from "@/lib/data/leads";
import { normalizeTheme } from "@/lib/theme";
import { toCountry } from "@/lib/phone";
import { buildFlowReport, type FlowReport, type ReportAppointment, type ReportEvent, type ReportLead } from "@/lib/flow-report";

// Dados do relatório em PDF de um funil. Lê em blocos de 1.000 linhas (limite
// da API) com teto para não travar funis enormes; RLS garante que só membros
// da clínica leem leads e eventos.
const CHUNK = 1000;
const MAX_LEADS = 5_000;
const MAX_EVENTS = 60_000;

async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { code?: string; message?: string } | null }>, cap: number) {
  const rows: T[] = [];
  for (let from = 0; from < cap; from += CHUNK) {
    const { data, error } = await page(from, from + CHUNK - 1);
    if (error) return { rows, error, truncated: false };
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < CHUNK) return { rows, error: null, truncated: false };
  }
  return { rows, error: null, truncated: true };
}

export interface FlowReportData { report: FlowReport; accent: string; fileName: string; truncated: boolean }

const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "funil";

export async function loadFlowReport(flowId: string, orgId: string): Promise<FlowReportData | null> {
  const flow = await getFlowById(flowId);
  if (!flow || flow.organization_id !== orgId) return null;
  const accent = normalizeTheme((flow.settings as { theme?: unknown } | null)?.theme).primaryColor ?? "#059669";
  const clinic = flow.organization?.name?.trim() || "nossa clínica";
  let leads: ReportLead[] = [];
  let events: ReportEvent[] = [];
  let truncated = false;

  if (!isSupabaseConfigured) {
    leads = (await listLeadsByFlow(flowId)).map((l) => ({
      id: l.id, session_id: l.session_id ?? null, name: l.name ?? null, phone: l.phone ?? null, email: l.email ?? null,
      procedure: l.procedure, created_at: l.created_at, score: l.score, status: l.status, whatsapp_clicked: l.whatsapp_clicked,
      answers: l.answers ?? [], appointment: null,
    }));
  } else {
    const supabase = await createClient();
    const cols = "id, session_id, name, phone, email, procedure, created_at, score, status, whatsapp_clicked, final_cta_clicked, answers:lead_answers(question_title, answer_value, answer_label, score)";
    type Rows = { data: Record<string, unknown>[] | null; error: { code?: string; message?: string } | null };
    const page = (select: string) => (a: number, b: number) =>
      supabase.from("lead_sessions").select(select).eq("flow_id", flowId).order("created_at").order("id").range(a, b) as unknown as PromiseLike<Rows>;
    let res = await readAll<Record<string, unknown>>(page(cols), MAX_LEADS);
    // Banco sem a 0013 (sem final_cta_clicked): lê sem a coluna.
    if (res.error) res = await readAll<Record<string, unknown>>(page(cols.replace(" final_cta_clicked,", "")), MAX_LEADS);
    truncated ||= res.truncated;

    const appts = new Map<string, ReportAppointment>();
    const ids = res.rows.map((r) => r.id as string);
    for (let k = 0; k < ids.length; k += 150) {
      const { data, error } = await supabase.from("schedule_appointments")
        .select("lead_session_id, starts_at, status, procedure_name")
        .in("lead_session_id", ids.slice(k, k + 150)).neq("status", "cancelled").order("starts_at");
      if (error) break; // banco sem a 0018: sem agendamentos ligados ao lead
      for (const a of data ?? []) appts.set(a.lead_session_id as string, { starts_at: a.starts_at as string, status: a.status as string, procedure: (a.procedure_name as string) ?? null });
    }

    leads = res.rows.map((r) => ({
      id: r.id as string, session_id: (r.session_id as string) ?? null, name: (r.name as string) ?? null,
      phone: (r.phone as string) ?? null, email: (r.email as string) ?? null, procedure: (r.procedure as string) ?? null,
      created_at: r.created_at as string, score: Number(r.score) || 0, status: (r.status as string) ?? "new",
      whatsapp_clicked: Boolean(r.whatsapp_clicked), final_cta_clicked: Boolean(r.final_cta_clicked),
      answers: ((r.answers as ReportLead["answers"]) ?? []), appointment: appts.get(r.id as string) ?? null,
    }));

    const ev = await readAll<ReportEvent>((a, b) => supabase.from("events")
      .select("session_id, type, step_id, created_at").eq("flow_id", flowId)
      .in("type", ["page_view", "flow_started", "step_view"]).order("created_at").order("id").range(a, b), MAX_EVENTS);
    if (ev.error) {
      // Banco sem a coluna step_id (antes da 0013): fica só com visitas e inícios.
      const old = await readAll<Omit<ReportEvent, "step_id">>((a, b) => supabase.from("events")
        .select("session_id, type, created_at").eq("flow_id", flowId)
        .in("type", ["page_view", "flow_started"]).order("created_at").order("id").range(a, b), MAX_EVENTS);
      events = old.rows.map((e) => ({ ...e, step_id: null }));
    } else {
      events = ev.rows;
      truncated ||= ev.truncated;
    }
  }

  const report = buildFlowReport({ flowName: flow.name, clinic, procedure: flow.procedure, steps: flow.steps, leads, events, country: toCountry(flow.organization?.country) });
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return { report, accent, fileName: `relatorio-${slugify(flow.name)}-${day}.pdf`, truncated };
}
