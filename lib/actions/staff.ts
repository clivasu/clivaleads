"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentOrg } from "@/lib/data/org";
import { staffSeats, teamPlanAllowed } from "@/lib/staff/context";
import { hashCode, newCode, newToken } from "@/lib/staff/secret";

// Configurações → Acesso da equipe (0023). Só dono e admin, até o limite do plano
// (Inicial 1, Pro 3, Elite sem limite).
// O código aparece UMA vez (na criação ou ao gerar outro); depois só o hash.

export interface StaffResult { ok: boolean; error?: string; id?: string; token?: string; code?: string }

const uuid = z.guid();
const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  role: z.enum(["secretary", "professional"]),
  professionalId: uuid.nullable().optional(),
  sellerId: uuid.nullable().optional(),
});

async function adminCtx(): Promise<{ orgId: string; supabase: Awaited<ReturnType<typeof createClient>> } | { error: string }> {
  if (!isSupabaseConfigured) return { error: "Conecte o Supabase para criar acessos." };
  const org = await getCurrentOrg();
  if (!org) return { error: "Faça login." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: m } = await supabase.from("organization_members").select("role").eq("organization_id", org.id).eq("user_id", user?.id ?? "").maybeSingle();
  if (m?.role !== "owner" && m?.role !== "admin") return { error: "Só o dono ou um admin da clínica cria acessos da equipe." };
  if (!(await teamPlanAllowed(org.id))) return { error: "Seu plano não inclui a área da equipe." };
  return { orgId: org.id, supabase };
}

const friendly = (e: { code?: string }) =>
  e.code === "23503" ? "Profissional ou pessoa da equipe não encontrada nesta clínica."
  : e.code === "23514" ? "Escolha o profissional desse acesso."
  : e.code === "42P01" || e.code === "PGRST205" ? "Falta aplicar a atualização do banco (0023)."
  : "Não foi possível salvar. Tente de novo.";

const done = (r: StaffResult): StaffResult => { revalidatePath("/settings"); return r; };

// Ainda cabe mais um acesso ativo no plano? Devolve a mensagem quando não cabe.
async function seatFull(c: { orgId: string; supabase: Awaited<ReturnType<typeof createClient>> }): Promise<string | null> {
  const n = await staffSeats(c.orgId);
  if (n === null) return null;
  const { count, error } = await c.supabase.from("staff_access").select("id", { count: "exact", head: true })
    .eq("organization_id", c.orgId).eq("active", true);
  if (error) return friendly(error);
  return (count ?? 0) >= n
    ? `Seu plano inclui ${n === 1 ? "1 acesso" : `${n} acessos`} da equipe. Pause um acesso ou faça upgrade do plano.`
    : null;
}

export async function createStaffAccess(input: z.input<typeof createSchema>): Promise<StaffResult> {
  const v = createSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Confira nome e função." };
  if (v.data.role === "professional" && !v.data.professionalId) return { ok: false, error: "Escolha o profissional desse acesso." };
  const c = await adminCtx();
  if ("error" in c) return { ok: false, error: c.error };
  const full = await seatFull(c);
  if (full) return { ok: false, error: full };
  const token = newToken();
  const code = newCode();
  const { data, error } = await c.supabase.from("staff_access").insert({
    organization_id: c.orgId, name: v.data.name, role: v.data.role,
    professional_id: v.data.role === "professional" ? v.data.professionalId : null,
    seller_id: v.data.role === "secretary" ? v.data.sellerId ?? null : null,
    token, code_hash: await hashCode(code),
  }).select("id").single();
  if (error || !data) return { ok: false, error: friendly(error ?? {}) };
  return done({ ok: true, id: data.id, token, code });
}

// Novo código: o antigo para de valer e quem estava dentro precisa entrar de novo.
export async function regenerateStaffCode(id: string): Promise<StaffResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Acesso inválido." };
  const c = await adminCtx();
  if ("error" in c) return { ok: false, error: c.error };
  const { data: cur } = await c.supabase.from("staff_access").select("session_version").eq("id", id).eq("organization_id", c.orgId).maybeSingle();
  if (!cur) return { ok: false, error: "Acesso não encontrado." };
  const code = newCode();
  const { error } = await c.supabase.from("staff_access").update({
    code_hash: await hashCode(code), session_version: Number(cur.session_version) + 1, failed_attempts: 0, locked_until: null,
  }).eq("id", id).eq("organization_id", c.orgId);
  return error ? { ok: false, error: friendly(error) } : done({ ok: true, id, code });
}

// Pausar derruba a sessão aberta; reativar exige entrar com o código de novo.
export async function setStaffActive(id: string, active: boolean): Promise<StaffResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Acesso inválido." };
  const c = await adminCtx();
  if ("error" in c) return { ok: false, error: c.error };
  const { data: cur } = await c.supabase.from("staff_access").select("session_version, active").eq("id", id).eq("organization_id", c.orgId).maybeSingle();
  if (!cur) return { ok: false, error: "Acesso não encontrado." };
  if (active && !cur.active) {
    const full = await seatFull(c);
    if (full) return { ok: false, error: full };
  }
  const { error } = await c.supabase.from("staff_access").update({ active, session_version: Number(cur.session_version) + 1 })
    .eq("id", id).eq("organization_id", c.orgId);
  return error ? { ok: false, error: friendly(error) } : done({ ok: true, id });
}

export async function deleteStaffAccess(id: string): Promise<StaffResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Acesso inválido." };
  const c = await adminCtx();
  if ("error" in c) return { ok: false, error: c.error };
  const { data, error } = await c.supabase.from("staff_access").delete().eq("id", id).eq("organization_id", c.orgId).select("id");
  if (error) return { ok: false, error: friendly(error) };
  return data?.length ? done({ ok: true }) : { ok: false, error: "Acesso não encontrado." };
}
