import "server-only";
import { cache } from "react";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { demoOrg } from "@/lib/demo-data";
import type { Organization } from "@/lib/types";

// Org "ativa" do usuário logado. Na V1, a primeira org da qual ele é membro.
// Sem Supabase conectado, retorna a Clínica Demo.
// cache(): layout e página pedem a clínica na mesma requisição; vai uma vez só ao banco.
export const getCurrentOrg = cache(async (): Promise<Organization | null> => {
  if (!isSupabaseConfigured) return demoOrg;

  const user = await getAuthUser();
  if (!user) return null;
  const supabase = await createClient();

  const { data } = await supabase
    .from("organization_members")
    .select("organization:organizations(*)")
    .eq("user_id", user.id)
    .limit(1)
    .single();

  return (data?.organization as unknown as Organization) ?? null;
});

export interface NavInfo {
  orgName: string;
  userName: string;
  userRole: string;
  isAdmin: boolean;
  avatarUrl?: string | null;
  orgLogo?: string | null;
}

// Dados para a sidebar (nome da clínica, usuário, se é admin geral).
export const getNavInfo = cache(async (): Promise<NavInfo> => {
  if (!isSupabaseConfigured) {
    return { orgName: demoOrg.name, userName: "Modo demo", userRole: "Administradora", isAdmin: false };
  }
  const user = await getAuthUser();
  if (!user) return { orgName: "", userName: "", userRole: "", isAdmin: false };
  const supabase = await createClient();

  // perfil e clínica ao mesmo tempo
  const [{ data: profile }, org] = await Promise.all([
    supabase.from("profiles").select("full_name, is_super_admin").eq("id", user.id).single(),
    getCurrentOrg(),
  ]);
  // Nome do cadastro: metadata do signup > perfil > e-mail.
  const metaName = (user.user_metadata?.full_name as string | undefined)?.trim();
  return {
    orgName: org?.name ?? "Minha Clínica",
    userName: metaName || profile?.full_name || user.email || "",
    userRole: profile?.is_super_admin ? "Admin geral" : "Proprietário",
    isAdmin: Boolean(profile?.is_super_admin),
    avatarUrl: (user.user_metadata?.avatar_url as string | undefined) || null,
    orgLogo: org?.logo_url ?? null,
  };
});

// Verdadeiro se o usuário logado é admin geral (profiles.is_super_admin:
// mmarquessbsb@gmail.com e clivasuporte@gmail.com, ver migration 0009).
export const isSuperAdmin = cache(async (): Promise<boolean> => {
  if (!isSupabaseConfigured) return false;
  const user = await getAuthUser();
  if (!user) return false;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("is_super_admin")
    .eq("id", user.id)
    .single();
  return Boolean(data?.is_super_admin);
});
