import "server-only";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/data/paged";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_PLAN, defaultRules } from "@/lib/sales/config";
import { demoSalesData } from "@/lib/sales/demo";
import type { AiConv, AiOutcome, OfferKind, PlanMember, RuleConfig, RuleKey, SalesAppt, SalesData, SalesFunnel, SalesOffer, SalesPatient, SalesSeller, StepKind } from "@/lib/sales/types";

// Ecossistema de funis (0021). Lê com o cliente do usuário: a RLS limita à clínica.
// Sem Supabase: dados de exemplo. Migration pendente: available = false.

const missing = (code?: string) => code === "42P01" || code === "PGRST205";
const MAX_ROWS = 30000;

type Q = { range: (a: number, b: number) => PromiseLike<{ data: unknown[] | null; error: { code?: string; message: string } | null }> };

// O PostgREST devolve no máximo 1000 linhas por pedido: lê em páginas.
// Lê tudo em páginas de 1.000: a primeira com a contagem e as outras em paralelo
// (antes ia uma página de cada vez, e agendas cheias passam de 20 páginas).
function all<T>(make: (withCount: boolean) => Q) {
  return fetchAll<T>(make as never, MAX_ROWS);
}

const n = (v: unknown) => Number(v ?? 0) || 0;

export function mapFunnels(rows: Record<string, unknown>[], steps: Record<string, unknown>[]): SalesFunnel[] {
  const order: StepKind[] = ["entry", "up", "ds1", "ds2"];
  return rows.map((f) => ({
    id: f.id as string, name: f.name as string, code: f.code as string, color: f.color as string,
    returnDays: n(f.return_days) || 30, bridgeTo: (f.bridge_to as string) ?? null, position: n(f.position), active: Boolean(f.active),
    steps: steps.filter((s) => s.funnel_id === f.id)
      .map((s) => ({ kind: s.kind as StepKind, procedure: s.procedure_name as string, price: n(s.price), cost: n(s.cost), minutes: n(s.minutes) }))
      .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)),
    professionalId: (f.professional_id as string) ?? null,
  }));
}

export function mapSeller(t: Record<string, unknown>): SalesSeller {
  return {
    id: t.id as string, name: t.name as string, kind: t.kind === "ai" ? "ai" : "human", role: (t.role as string) ?? "",
    commissionPct: n(t.commission_pct), monthlyCost: n(t.monthly_cost), color: (t.color as string) || "#0d9488", active: t.active !== false,
  };
}

export function mapOffer(o: Record<string, unknown>): SalesOffer {
  return {
    id: o.id as string, funnelId: o.funnel_id as string, kind: o.step_kind as OfferKind, appointmentId: (o.appointment_id as string) ?? null,
    patientId: (o.patient_id as string) ?? null, patientName: o.patient_name as string, accepted: Boolean(o.accepted),
    price: n(o.price), cost: n(o.cost), minutes: n(o.minutes), reason: (o.reason as string) ?? null, via: (o.via as SalesOffer["via"]) ?? "agenda", at: o.offered_at as string,
    sellerId: (o.seller_id as string) ?? null,
  };
}

export async function getSalesData(orgId: string, orgName: string): Promise<SalesData> {
  if (!isSupabaseConfigured) return demoSalesData();
  const supabase = await createClient();
  const now = new Date();
  const since = new Date(now.getTime() - 400 * 86400000).toISOString();
  const until = new Date(now.getTime() + 185 * 86400000).toISOString(); // agenda reservada até a meta

  // Equipe e meta (0022). Sem a migration, o resto funciona sem essas colunas.
  const [funnels, user, team] = await Promise.all([
    supabase.from("sales_funnels").select("*").eq("organization_id", orgId).order("position"),
    getAuthUser(),
    supabase.from("sales_team").select("*").eq("organization_id", orgId).order("position"),
  ]);
  if (funnels.error && missing(funnels.error.code)) return { ...demoSalesData(), available: false, demo: true, canEdit: false, orgName };
  const v22 = !team.error;
  const apptCols = `id, patient_id, patient_name, procedure_name, starts_at, ends_at, status, professional_id, is_return, created_at${v22 ? ", booked_by" : ""}`;
  const [steps, role, plan, rules, procs, members, offers, followups, appts, patients, pros, goal] = await Promise.all([
    supabase.from("sales_funnel_steps").select("*").eq("organization_id", orgId),
    supabase.from("organization_members").select("role").eq("organization_id", orgId).eq("user_id", user?.id ?? "").maybeSingle(),
    supabase.from("sales_plan").select("*").eq("organization_id", orgId).maybeSingle(),
    supabase.from("sales_rules").select("*").eq("organization_id", orgId),
    supabase.from("schedule_procedures").select("name").eq("organization_id", orgId).order("name"),
    supabase.from("sales_plan_members").select("*").eq("organization_id", orgId).order("started_at"),
    all<Record<string, unknown>>((c) => supabase.from("sales_offers").select("*", c ? { count: "exact" } : undefined).eq("organization_id", orgId).gte("offered_at", since).order("offered_at").order("id") as unknown as Q),
    all<Record<string, unknown>>((c) => supabase.from("sales_followups").select(`id, patient_id, patient_name, rule, sent_at${v22 ? ", seller_id" : ""}`, c ? { count: "exact" } : undefined).eq("organization_id", orgId).gte("sent_at", since).order("sent_at").order("id") as unknown as Q),
    all<Record<string, unknown>>((c) => supabase.from("schedule_appointments").select(apptCols, c ? { count: "exact" } : undefined)
      .eq("organization_id", orgId).gte("starts_at", since).lte("starts_at", until).order("starts_at").order("id") as unknown as Q),
    all<Record<string, unknown>>((c) => supabase.from("schedule_patients").select("id, name, phone, source, created_at", c ? { count: "exact" } : undefined).eq("organization_id", orgId).order("created_at").order("id") as unknown as Q),
    supabase.from("schedule_professionals").select("id, name").eq("organization_id", orgId).eq("active", true).order("created_at"),
    v22 ? supabase.from("sales_goals").select("monthly_target, target_month").eq("organization_id", orgId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const g = goal.data as { monthly_target: unknown; target_month: string } | null;
  const teamRows = (team.data ?? []) as Record<string, unknown>[];
  const ai = await loadAi(supabase, orgId, since, now, teamRows);

  const ruleRows = (rules.data ?? []) as Record<string, unknown>[];
  const ruleList: RuleConfig[] = defaultRules().map((d) => {
    const r = ruleRows.find((x) => x.rule === d.rule);
    return r ? { rule: d.rule as RuleKey, enabled: Boolean(r.enabled), waitDays: n(r.wait_days), message: (r.message as string) || d.message } : d;
  });
  const pl = plan.data as Record<string, unknown> | null;

  return {
    available: true,
    demo: false,
    canEdit: role.data?.role === "owner" || role.data?.role === "admin",
    orgName,
    now: now.toISOString(),
    funnels: mapFunnels((funnels.data ?? []) as Record<string, unknown>[], (steps.data ?? []) as Record<string, unknown>[]),
    offers: offers.rows.map(mapOffer),
    appts: appts.rows.map((a): SalesAppt => ({
      id: a.id as string, patientId: (a.patient_id as string) ?? null, patientName: a.patient_name as string,
      procedure: a.procedure_name as string, at: a.starts_at as string, end: (a.ends_at as string) ?? undefined, status: a.status as string,
      professionalId: (a.professional_id as string) ?? null, bookedBy: (a.booked_by as string) ?? null,
      createdAt: (a.created_at as string) ?? undefined, isReturn: Boolean(a.is_return),
    })),
    patients: patients.rows.map((p): SalesPatient => ({
      id: p.id as string, name: p.name as string, phone: (p.phone as string) ?? "", source: (p.source as string) ?? "", createdAt: p.created_at as string,
    })),
    plan: pl ? { name: pl.name as string, price: n(pl.price), cost: n(pl.cost), minutes: n(pl.minutes), enabled: Boolean(pl.enabled) } : { ...DEFAULT_PLAN },
    members: ((members.data ?? []) as Record<string, unknown>[]).map((m): PlanMember => ({
      id: m.id as string, patientId: m.patient_id as string, fromFunnelId: (m.from_funnel_id as string) ?? null,
      price: n(m.price), startedAt: m.started_at as string, endedAt: (m.ended_at as string) ?? null,
    })),
    rules: ruleList,
    followups: followups.rows.map((f) => ({
      id: f.id as string, patientId: (f.patient_id as string) ?? null, patientName: f.patient_name as string, rule: f.rule as RuleKey, at: f.sent_at as string,
      sellerId: (f.seller_id as string) ?? null,
    })),
    procedures: ((procs.data ?? []) as { name: string }[]).map((p) => p.name),
    teamReady: v22,
    team: v22 ? teamRows.map(mapSeller) : [],
    pros: ((pros.data ?? []) as { id: string; name: string }[]).map((p) => ({ id: p.id, name: p.name })),
    goal: g ? { target: n(g.monthly_target), month: String(g.target_month).slice(0, 10) } : null,
    ai,
  };
}

// IA do WhatsApp: aparece no quadro quando a IA está na equipe de vendas ou já tem conversas (0028).
// Vêm só os dados de cada conversa; as mensagens chegam quando a conversa é aberta.
type Db = Awaited<ReturnType<typeof createClient>>;
async function loadAi(supabase: Db, orgId: string, since: string, now: Date, team: Record<string, unknown>[]): Promise<SalesData["ai"]> {
  const hasSeller = team.some((x) => x.kind === "ai" && x.active !== false);
  const res = await all<Record<string, unknown>>((c) => supabase.from("ai_conversations")
    .select("id, patient_id, patient_name, channel, funnel_id, kind, outcome, deal, value, started_at, ended_at", c ? { count: "exact" } : undefined)
    .eq("organization_id", orgId).gte("started_at", since).lte("started_at", now.toISOString()).order("started_at").order("id") as unknown as Q).catch(() => ({ rows: [] as Record<string, unknown>[] }));
  const rows = res.rows;
  if (!hasSeller && !rows.length) return null;
  const convs: AiConv[] = rows.map((c) => ({
    id: c.id as string, patientId: (c.patient_id as string) ?? null, patientName: c.patient_name as string, channel: (c.channel as string) ?? null,
    funnelId: (c.funnel_id as string) ?? null, kind: (c.kind as AiConv["kind"]) ?? null, outcome: (c.outcome as AiOutcome) ?? "open",
    deal: (c.deal as string) ?? null, value: n(c.value), start: c.started_at as string, end: (c.ended_at as string) ?? null,
  }));
  return { on: true, leads: convs.map((c) => c.start), help: convs.filter((c) => c.outcome === "team" && c.end).map((c) => c.end!), convs };
}

// Para a Agenda: funis ativos e as ofertas já marcadas nos atendimentos recentes.
export interface AgendaSales { available: boolean; funnels: SalesFunnel[]; offers: SalesOffer[]; team?: SalesSeller[] }

export async function getAgendaSales(orgId: string): Promise<AgendaSales> {
  if (!isSupabaseConfigured) return { available: false, funnels: [], offers: [] };
  const supabase = await createClient();
  const funnels = await supabase.from("sales_funnels").select("*").eq("organization_id", orgId).eq("active", true).order("position");
  if (funnels.error) return { available: false, funnels: [], offers: [] };
  const since = new Date(Date.now() - 120 * 86400000).toISOString();
  const [steps, offers, team] = await Promise.all([
    supabase.from("sales_funnel_steps").select("*").eq("organization_id", orgId),
    supabase.from("sales_offers").select("*").eq("organization_id", orgId).not("appointment_id", "is", null).gte("offered_at", since).limit(5000),
    supabase.from("sales_team").select("*").eq("organization_id", orgId).eq("active", true).order("position"), // 0022: quem ofereceu
  ]);
  return {
    available: true,
    funnels: mapFunnels((funnels.data ?? []) as Record<string, unknown>[], (steps.data ?? []) as Record<string, unknown>[]),
    offers: ((offers.data ?? []) as Record<string, unknown>[]).map(mapOffer),
    team: team.error ? [] : ((team.data ?? []) as Record<string, unknown>[]).map(mapSeller),
  };
}
