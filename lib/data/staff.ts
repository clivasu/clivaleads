import "server-only";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { staffSeats } from "@/lib/staff/context";

// Configurações → Acesso da equipe. Lê com o cliente do dono (RLS: só admin).
export interface StaffRow {
  id: string; name: string; role: "secretary" | "professional"; professionalId: string | null; sellerId: string | null;
  token: string; active: boolean; lastLoginAt: string | null; lockedUntil: string | null; createdAt: string;
}
export interface StaffAdmin {
  available: boolean;   // false = banco sem a 0023
  allowed: boolean;     // o plano inclui a área da equipe (ou cobrança desligada)
  seats: number | null; // acessos ativos que o plano libera; null = sem limite
  canManage: boolean;   // dono ou admin
  rows: StaffRow[];
  pros: { id: string; name: string }[];
  sellers: { id: string; name: string; kind: "human" | "ai" }[];
}

export async function getStaffAdmin(orgId: string): Promise<StaffAdmin> {
  const empty: StaffAdmin = { available: false, allowed: false, seats: 0, canManage: false, rows: [], pros: [], sellers: [] };
  if (!isSupabaseConfigured) return empty;
  const supabase = await createClient();
  const user = await getAuthUser();
  const [m, rows, pros, sellers, seats] = await Promise.all([
    supabase.from("organization_members").select("role").eq("organization_id", orgId).eq("user_id", user?.id ?? "").maybeSingle(),
    supabase.from("staff_access").select("id, name, role, professional_id, seller_id, token, active, last_login_at, locked_until, created_at").eq("organization_id", orgId).order("created_at"),
    supabase.from("schedule_professionals").select("id, name").eq("organization_id", orgId).eq("active", true).order("created_at"),
    supabase.from("sales_team").select("id, name, kind").eq("organization_id", orgId).eq("active", true).order("position"),
    staffSeats(orgId),
  ]);
  const allowed = seats === null || seats > 0;
  const canManage = m.data?.role === "owner" || m.data?.role === "admin";
  if (rows.error) return { ...empty, allowed, seats, canManage };
  return {
    available: true, allowed, seats, canManage,
    rows: ((rows.data ?? []) as Record<string, unknown>[]).map((r) => ({
      id: r.id as string, name: r.name as string, role: r.role as StaffRow["role"], professionalId: (r.professional_id as string) ?? null,
      sellerId: (r.seller_id as string) ?? null, token: r.token as string, active: Boolean(r.active),
      lastLoginAt: (r.last_login_at as string) ?? null, lockedUntil: (r.locked_until as string) ?? null, createdAt: r.created_at as string,
    })),
    pros: (pros.data ?? []) as { id: string; name: string }[],
    sellers: sellers.error ? [] : ((sellers.data ?? []) as { id: string; name: string; kind: "human" | "ai" }[]).filter((s) => s.kind === "human"),
  };
}
