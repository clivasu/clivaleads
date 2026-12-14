"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentOrg } from "@/lib/data/org";
import { mapOffer } from "@/lib/data/sales";
import { ALL_TEMPLATES, DEFAULT_PLAN, bridgePlan } from "@/lib/sales/config";
import type { AiMsg, SalesOffer } from "@/lib/sales/types";
import { brToday } from "@/lib/dashboard-period";

// Ecossistema de funis (0021). Tudo pelo cliente do usuário: a RLS garante
// que só membros da clínica leem e marcam, e só dono/admin configuram.

export interface SalesResult<T = undefined> { ok: boolean; error?: string; data?: T }

const uuid = z.guid();
const money = z.number().min(0).max(1000000);
const RULES = ["posfu", "reheat", "ret", "bridge", "plan", "indic", "resgate", "falta"] as const;

function friendly(e: { code?: string; message: string }): string {
  if (e.code === "42501" || /row-level security/i.test(e.message)) return "Só o dono ou um admin da clínica pode alterar isso.";
  if (e.code === "23505") return "Essa resposta já foi marcada.";
  if (e.code === "23503") return "Este funil tem ofertas marcadas. Ele foi arquivado em vez de apagado.";
  if (e.code === "23514") return "Dados inválidos. Confira os campos.";
  if (e.code === "42P01" || e.code === "PGRST205") return "O módulo de funis ainda não foi ativado no banco (migration 0021).";
  return "Não foi possível salvar. Tente de novo.";
}

async function ctx() {
  if (!isSupabaseConfigured) return null;
  const org = await getCurrentOrg();
  if (!org) return null;
  return { org, supabase: await createClient() };
}

const done = <T,>(data?: T): SalesResult<T> => {
  revalidatePath("/sales");
  revalidatePath("/schedule");
  return { ok: true, data };
};

/* --------------------------------- funis --------------------------------- */
const stepSchema = z.object({
  kind: z.enum(["entry", "up", "ds1", "ds2"]),
  procedure: z.string().trim().min(1).max(120),
  price: money, cost: money,
  minutes: z.number().int().min(0).max(6000),
});
const funnelSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1).max(80),
  code: z.string().trim().regex(/^[A-Z]{2,4}$/),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  returnDays: z.number().int().min(7).max(730),
  bridgeTo: uuid.nullable(),
  professionalId: uuid.nullable().optional(), // médico responsável (0022); ausente = não mexe
  steps: z.array(stepSchema).min(2).max(4),
});
export type FunnelInput = z.infer<typeof funnelSchema>;

export async function saveFunnel(input: FunnelInput): Promise<SalesResult<{ id: string }>> {
  const v = funnelSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Confira o nome, o código (2 a 4 letras) e as etapas: entrada e upsell são obrigatórios." };
  const kinds = v.data.steps.map((s) => s.kind);
  if (!kinds.includes("entry") || !kinds.includes("up") || new Set(kinds).size !== kinds.length) return { ok: false, error: "O funil precisa de uma entrada e um upsell." };
  if (v.data.bridgeTo && v.data.bridgeTo === v.data.id) return { ok: false, error: "A ponte precisa levar para outro funil." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const row = {
    organization_id: c.org.id, name: v.data.name, code: v.data.code, color: v.data.color, return_days: v.data.returnDays, bridge_to: v.data.bridgeTo,
    ...(v.data.professionalId !== undefined ? { professional_id: v.data.professionalId } : {}),
  };
  let id = v.data.id;
  if (id) {
    const { data, error } = await c.supabase.from("sales_funnels").update(row).eq("id", id).select("id");
    if (error) return { ok: false, error: friendly(error) };
    if (!data?.length) return { ok: false, error: "Só o dono ou um admin da clínica pode alterar isso." };
  } else {
    const { count } = await c.supabase.from("sales_funnels").select("id", { count: "exact", head: true }).eq("organization_id", c.org.id);
    const { data, error } = await c.supabase.from("sales_funnels").insert({ ...row, position: Math.min(1000, count ?? 0) }).select("id").single();
    if (error) return { ok: false, error: friendly(error) };
    id = data.id as string;
  }
  const drop = (["ds1", "ds2"] as const).filter((k) => !kinds.includes(k));
  if (drop.length) {
    const { error } = await c.supabase.from("sales_funnel_steps").delete().eq("funnel_id", id).in("kind", drop);
    if (error) return { ok: false, error: friendly(error) };
  }
  const { error } = await c.supabase.from("sales_funnel_steps").upsert(
    v.data.steps.map((s) => ({ organization_id: c.org.id, funnel_id: id, kind: s.kind, procedure_name: s.procedure, price: s.price, cost: s.cost, minutes: s.minutes })),
    { onConflict: "funnel_id,kind" },
  );
  if (error) return { ok: false, error: friendly(error) };
  return done({ id: id! });
}

// Arquivar: some do quadro, as ofertas marcadas continuam no histórico.
// Exclui o funil. Se ele já tem ofertas marcadas, o banco impede apagar (o
// histórico do painel depende delas): aí ele só sai do quadro (arquivado).
export async function deleteFunnel(id: string): Promise<SalesResult<{ archived: boolean }>> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Funil inválido." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const bridges = await c.supabase.from("sales_funnels").update({ bridge_to: null }).eq("organization_id", c.org.id).eq("bridge_to", id);
  if (bridges.error) return { ok: false, error: friendly(bridges.error) };
  const del = await c.supabase.from("sales_funnels").delete().eq("id", id).select("id");
  if (!del.error) return del.data?.length ? done({ archived: false }) : { ok: false, error: "Só o dono ou um admin da clínica pode excluir funis." };
  if (del.error.code !== "23503") return { ok: false, error: friendly(del.error) };
  const arc = await c.supabase.from("sales_funnels").update({ active: false, bridge_to: null }).eq("id", id).select("id");
  if (arc.error) return { ok: false, error: friendly(arc.error) };
  return arc.data?.length ? done({ archived: true }) : { ok: false, error: "Só o dono ou um admin da clínica pode excluir funis." };
}

// Cria os funis-modelo escolhidos, já ligados por pontes entre si.
export async function createTemplateFunnels(keys: string[]): Promise<SalesResult> {
  const picked = ALL_TEMPLATES.filter((t) => keys.includes(t.key));
  if (!picked.length) return { ok: false, error: "Escolha pelo menos um modelo." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const { count } = await c.supabase.from("sales_funnels").select("id", { count: "exact", head: true }).eq("organization_id", c.org.id);
  const ids: Record<string, string> = {};
  for (const [i, t] of picked.entries()) {
    const { data, error } = await c.supabase.from("sales_funnels").insert({
      organization_id: c.org.id, name: t.f.name, code: t.f.code, color: t.f.color, return_days: t.f.returnDays, position: Math.min(1000, (count ?? 0) + i),
    }).select("id").single();
    if (error) return { ok: false, error: friendly(error) };
    ids[t.key] = data.id as string;
    const { error: e2 } = await c.supabase.from("sales_funnel_steps").insert(t.f.steps.map((s) => ({
      organization_id: c.org.id, funnel_id: data.id, kind: s.kind, procedure_name: s.procedure, price: s.price, cost: s.cost, minutes: s.minutes,
    })));
    if (e2) return { ok: false, error: friendly(e2) };
  }
  const bridges = bridgePlan(picked.map((t) => t.key));
  for (const t of picked) {
    const bk = bridges[t.key], to = bk ? ids[bk] : undefined;
    if (to) await c.supabase.from("sales_funnels").update({ bridge_to: to }).eq("id", ids[t.key]);
  }
  return done();
}

/* ------------------------------ regras e plano ----------------------------- */
const ruleSchema = z.object({
  rule: z.enum(RULES),
  enabled: z.boolean(),
  waitDays: z.number().int().min(0).max(730),
  message: z.string().trim().max(1000),
});

export async function saveRule(input: z.infer<typeof ruleSchema>): Promise<SalesResult> {
  const v = ruleSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Regra inválida." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const { error } = await c.supabase.from("sales_rules").upsert({
    organization_id: c.org.id, rule: v.data.rule, enabled: v.data.enabled, wait_days: v.data.waitDays, message: v.data.message, updated_at: new Date().toISOString(),
  }, { onConflict: "organization_id,rule" });
  return error ? { ok: false, error: friendly(error) } : done();
}

const planSchema = z.object({
  name: z.string().trim().min(1).max(80),
  price: z.number().min(0).max(100000),
  cost: z.number().min(0).max(100000),
  minutes: z.number().int().min(0).max(600),
  enabled: z.boolean(),
});

export async function savePlan(input: z.infer<typeof planSchema>): Promise<SalesResult> {
  const v = planSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Confira o nome e os valores do plano." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const { error } = await c.supabase.from("sales_plan").upsert({
    organization_id: c.org.id, ...v.data, updated_at: new Date().toISOString(),
  }, { onConflict: "organization_id" });
  return error ? { ok: false, error: friendly(error) } : done();
}

export async function addPlanMember(input: { patientId: string; fromFunnelId?: string | null }): Promise<SalesResult> {
  const v = z.object({ patientId: uuid, fromFunnelId: uuid.nullable().optional() }).safeParse(input);
  if (!v.success) return { ok: false, error: "Paciente inválida." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const { data: plan } = await c.supabase.from("sales_plan").select("price").eq("organization_id", c.org.id).maybeSingle();
  const { error } = await c.supabase.from("sales_plan_members").insert({
    organization_id: c.org.id, patient_id: v.data.patientId, from_funnel_id: v.data.fromFunnelId ?? null,
    price: Number(plan?.price ?? DEFAULT_PLAN.price), started_at: brToday(new Date()),
  });
  if (error?.code === "23505") return { ok: false, error: "Essa paciente já está no plano." };
  return error ? { ok: false, error: friendly(error) } : done();
}

export async function endPlanMember(id: string): Promise<SalesResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Assinatura inválida." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const { data, error } = await c.supabase.from("sales_plan_members").update({ ended_at: brToday(new Date()) }).eq("id", id).is("ended_at", null).select("id");
  if (error) return { ok: false, error: friendly(error) };
  return data?.length ? done() : { ok: false, error: "Assinatura não encontrada." };
}

/* --------------------------- marcação na Agenda --------------------------- */
const offerSchema = z.object({
  appointmentId: uuid,
  funnelId: uuid,
  kind: z.enum(["up", "ds1", "ds2"]),
  accepted: z.boolean(),
  reason: z.string().trim().min(1).max(80).nullable().optional(),
  sellerId: uuid.nullable().optional(), // quem ofereceu (0022)
});

export async function recordOffer(input: z.infer<typeof offerSchema>): Promise<SalesResult<SalesOffer>> {
  const v = offerSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Marcação inválida." };
  if (v.data.accepted && v.data.reason) return { ok: false, error: "Motivo só para quem recusou." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const [{ data: appt }, { data: step }] = await Promise.all([
    c.supabase.from("schedule_appointments").select("id, patient_id, patient_name, starts_at").eq("id", v.data.appointmentId).maybeSingle(),
    c.supabase.from("sales_funnel_steps").select("price, cost, minutes").eq("funnel_id", v.data.funnelId).eq("kind", v.data.kind).maybeSingle(),
  ]);
  if (!appt) return { ok: false, error: "Atendimento não encontrado." };
  if (!step) return { ok: false, error: "Essa etapa não existe no funil." };
  // A oferta conta no dia do atendimento (ou agora, se ele ainda não começou).
  const at = Math.min(Date.now(), Date.parse(appt.starts_at as string) + 30 * 60000);
  const { data, error } = await c.supabase.from("sales_offers").insert({
    organization_id: c.org.id, funnel_id: v.data.funnelId, step_kind: v.data.kind, appointment_id: appt.id,
    patient_id: appt.patient_id, patient_name: appt.patient_name, accepted: v.data.accepted,
    price: Number(step.price), cost: Number(step.cost), minutes: Number(step.minutes),
    reason: v.data.accepted ? null : v.data.reason ?? null, via: "agenda", offered_at: new Date(at).toISOString(),
    ...(v.data.sellerId ? { seller_id: v.data.sellerId } : {}),
  }).select("*").single();
  if (error) return { ok: false, error: friendly(error) };
  return done(mapOffer(data as Record<string, unknown>));
}

export async function setOfferReason(input: { offerId: string; reason: string }): Promise<SalesResult> {
  const v = z.object({ offerId: uuid, reason: z.string().trim().min(1).max(80) }).safeParse(input);
  if (!v.success) return { ok: false, error: "Motivo inválido." };
  const reason = v.data.reason;
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const { data, error } = await c.supabase.from("sales_offers").update({ reason }).eq("id", v.data.offerId).eq("accepted", false).select("id");
  if (error) return { ok: false, error: friendly(error) };
  return data?.length ? done() : { ok: false, error: "Oferta não encontrada." };
}

// Desfaz um clique errado.
export async function undoOffer(offerId: string): Promise<SalesResult> {
  if (!uuid.safeParse(offerId).success) return { ok: false, error: "Oferta inválida." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const { data, error } = await c.supabase.from("sales_offers").delete().eq("id", offerId).select("id");
  if (error) return { ok: false, error: friendly(error) };
  return data?.length ? done() : { ok: false, error: "Oferta não encontrada." };
}

/* -------------------------------- follow-up -------------------------------- */
export async function logFollowup(input: { patientId: string | null; patientName: string; rule: string; sellerId?: string | null }): Promise<SalesResult> {
  const v = z.object({ patientId: uuid.nullable(), patientName: z.string().trim().min(1).max(160), rule: z.enum(RULES), sellerId: uuid.nullable().optional() }).safeParse(input);
  if (!v.success) return { ok: false, error: "Envio inválido." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const { error } = await c.supabase.from("sales_followups").insert({
    organization_id: c.org.id, patient_id: v.data.patientId, patient_name: v.data.patientName, rule: v.data.rule,
    ...(v.data.sellerId ? { seller_id: v.data.sellerId } : {}),
  });
  return error ? { ok: false, error: friendly(error) } : done();
}

/* ------------------------- equipe de vendas e meta (0022) ------------------------- */
const sellerSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1).max(60),
  kind: z.enum(["human", "ai"]),
  role: z.string().trim().max(60),
  commissionPct: z.number().min(0).max(100),
  monthlyCost: money,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  active: z.boolean(),
});

export async function saveSeller(input: z.infer<typeof sellerSchema>): Promise<SalesResult<{ id: string }>> {
  const v = sellerSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Confira o nome, a comissão (0 a 100%) e o custo mensal." };
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  const row = {
    organization_id: c.org.id, name: v.data.name, kind: v.data.kind, role: v.data.role, commission_pct: v.data.commissionPct,
    monthly_cost: v.data.monthlyCost, color: v.data.color, active: v.data.active,
  };
  if (v.data.id) {
    const { data, error } = await c.supabase.from("sales_team").update(row).eq("id", v.data.id).select("id");
    if (error) return { ok: false, error: teamError(error) };
    return data?.length ? done({ id: v.data.id }) : { ok: false, error: "Só o dono ou um admin da clínica pode alterar a equipe." };
  }
  const { count } = await c.supabase.from("sales_team").select("id", { count: "exact", head: true }).eq("organization_id", c.org.id);
  const { data, error } = await c.supabase.from("sales_team").insert({ ...row, position: Math.min(1000, count ?? 0) }).select("id").single();
  if (error) return { ok: false, error: teamError(error) };
  return done({ id: data.id as string });
}

export async function saveGoal(input: { target: number; month: string } | null): Promise<SalesResult> {
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  if (input === null) {
    const { error } = await c.supabase.from("sales_goals").delete().eq("organization_id", c.org.id);
    return error ? { ok: false, error: teamError(error) } : done();
  }
  const v = z.object({ target: z.number().min(1).max(100000000), month: z.string().regex(/^\d{4}-\d{2}-01$/) }).safeParse(input);
  if (!v.success) return { ok: false, error: "Informe o valor da meta e o mês." };
  const { data, error } = await c.supabase.from("sales_goals")
    .upsert({ organization_id: c.org.id, monthly_target: v.data.target, target_month: v.data.month, updated_at: new Date().toISOString() }, { onConflict: "organization_id" })
    .select("organization_id");
  if (error) return { ok: false, error: teamError(error) };
  return data?.length ? done() : { ok: false, error: "Só o dono ou um admin da clínica pode alterar a meta." };
}

function teamError(e: { code?: string; message: string }) {
  if (e.code === "42P01" || e.code === "PGRST205") return "A equipe de vendas ainda não foi ativada no banco (migration 0022).";
  return friendly(e);
}

// Conversa da IA do WhatsApp (0028), aberta no Ecossistema. Só o que já aconteceu:
// numa conversa em andamento, as mensagens que ainda não chegaram ficam de fora.
export async function getAiConversation(id: string): Promise<SalesResult<AiMsg[]>> {
  const c = await ctx();
  if (!c) return { ok: false, error: "Faça login." };
  if (!uuid.safeParse(id).success) return { ok: false, error: "Conversa não encontrada." };
  const { data, error } = await c.supabase.from("ai_conversations").select("messages")
    .eq("organization_id", c.org.id).eq("id", id).maybeSingle();
  if (error || !data) return { ok: false, error: "Conversa não encontrada." };
  const now = Date.now();
  const raw = Array.isArray(data.messages) ? (data.messages as Record<string, unknown>[]) : [];
  const msgs: AiMsg[] = raw
    .filter((m) => typeof m.x === "string" && typeof m.t === "string" && Date.parse(m.t as string) <= now)
    .map((m) => ({ f: m.f === "ia" ? "ia" : "p", t: m.t as string, x: (m.x as string).slice(0, 2000) }));
  return { ok: true, data: msgs };
}
