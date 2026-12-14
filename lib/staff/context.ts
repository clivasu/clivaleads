import "server-only";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getBillingStateAdmin } from "@/lib/data/billing";
import { STAFF_COOKIE, isToken, readSession } from "./secret";

// Área da equipe (0023): tudo pelo servidor, com a service role e SEMPRE
// filtrado pela clínica do acesso. A pessoa não tem login no Supabase.

import type { StaffRole } from "./portal-shared";
import { asSegment, type Segment } from "@/lib/segment";
export type { StaffRole, StaffPublic } from "./portal-shared";

export interface StaffAccess {
  id: string;
  orgId: string;
  name: string;
  role: StaffRole;
  professionalId: string | null;
  sellerId: string | null;
  active: boolean;
  failedAttempts: number;
  lockedUntil: string | null;
  sessionVersion: number;
  codeHash: string;
}

export interface StaffOrg { id: string; name: string; logo: string | null }

export type Admin = ReturnType<typeof createAdminClient>;
export interface StaffCtx { access: StaffAccess; org: StaffOrg; db: Admin; demo: false }

// Área de exemplo (sem Supabase): dois links fixos, código 123456.
export const DEMO_TOKENS: Record<string, StaffRole> = {
  "demonstracao-recepcao-cliva": "secretary",
  "demonstracao-profissional-cliva": "professional",
};
export const DEMO_CODE = "123456";

const mapAccess = (r: Record<string, unknown>): StaffAccess => ({
  id: r.id as string, orgId: r.organization_id as string, name: r.name as string, role: r.role as StaffRole,
  professionalId: (r.professional_id as string) ?? null, sellerId: (r.seller_id as string) ?? null, active: Boolean(r.active),
  failedAttempts: Number(r.failed_attempts ?? 0), lockedUntil: (r.locked_until as string) ?? null,
  sessionVersion: Number(r.session_version ?? 1), codeHash: r.code_hash as string,
});

export async function findAccess(token: string): Promise<{ access: StaffAccess; org: StaffOrg; professionalName: string | null } | null> {
  if (!isSupabaseConfigured || !isToken(token)) return null;
  const db = createAdminClient();
  const { data, error } = await db.from("staff_access").select("*").eq("token", token).maybeSingle();
  if (error || !data) return null;
  const access = mapAccess(data as Record<string, unknown>);
  const [{ data: org }, pro] = await Promise.all([
    db.from("organizations").select("id, name, logo_url").eq("id", access.orgId).maybeSingle(),
    access.professionalId
      ? db.from("schedule_professionals").select("name").eq("id", access.professionalId).eq("organization_id", access.orgId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (!org) return null;
  return {
    access,
    org: { id: org.id as string, name: org.name as string, logo: (org.logo_url as string) ?? null },
    professionalName: ((pro.data as { name?: string } | null)?.name as string) ?? null,
  };
}

// Segmento da clínica (saúde ou beleza). Sem a coluna (0027), vale saúde.
export async function orgSegment(orgId: string): Promise<Segment> {
  const { data, error } = await createAdminClient().from("organizations").select("segment").eq("id", orgId).maybeSingle();
  return error ? "saude" : asSegment((data as { segment?: string } | null)?.segment);
}

// Quantos acessos da equipe o plano libera: Inicial 1, Pro 3, Elite sem limite (null).
// Cobrança desligada = sem limite; sem plano = nenhum.
export async function staffSeats(orgId: string): Promise<number | null> {
  const b = await getBillingStateAdmin(orgId);
  if (!b.enabled) return null;
  return b.plan ? b.plan.staff : 0;
}

export async function teamPlanAllowed(orgId: string): Promise<boolean> {
  const n = await staffSeats(orgId);
  return n === null || n > 0;
}

// Valem os N acessos ativos mais antigos. Quem desce de plano não perde todos:
// só os mais novos param até a clínica pausar outro ou voltar de plano.
export async function staffSeatOk(orgId: string, accessId: string): Promise<boolean> {
  const n = await staffSeats(orgId);
  if (n === null) return true;
  if (n <= 0) return false;
  const { data, error } = await createAdminClient().from("staff_access").select("id")
    .eq("organization_id", orgId).eq("active", true).order("created_at").order("id").limit(n);
  if (error) return false;
  return (data ?? []).some((r) => r.id === accessId);
}

// Sessão válida para ESTE link: cookie assinado, mesmo acesso, mesma versão,
// acesso ativo e dentro do limite de acessos do plano.
export async function staffSession(token: string): Promise<StaffCtx | null> {
  if (!isSupabaseConfigured || !isToken(token)) return null;
  const s = readSession((await cookies()).get(STAFF_COOKIE)?.value);
  if (!s) return null;
  const found = await findAccess(token);
  if (!found) return null;
  const { access, org } = found;
  if (access.id !== s.accessId || access.sessionVersion !== s.version || !access.active) return null;
  if (!(await staffSeatOk(org.id, access.id))) return null;
  return { access, org, db: createAdminClient(), demo: false };
}

export async function demoSession(token: string): Promise<StaffRole | null> {
  if (isSupabaseConfigured) return null;
  const role = DEMO_TOKENS[token];
  if (!role) return null;
  const s = readSession((await cookies()).get(STAFF_COOKIE)?.value);
  return s && s.accessId === token ? role : null;
}
