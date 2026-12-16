import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Volta do "Continuar com Google": troca o código pela sessão e leva a pessoa
// para a próxima tela. Conta nova vai escolher o plano (com ?novo=google, para
// o rastreamento contar o cadastro). Precisa estar na lista de Redirect URLs
// do Supabase (Authentication > URL Configuration): https://cliva.me/auth/callback

function safeNext(raw: string | null, fallback: string) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  return raw;
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/login?erro=google", url.origin));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL("/login?erro=google", url.origin));

  const user = data.user;
  // Conta criada agora (primeiro login com o Google).
  const isNew = Date.now() - Date.parse(user.created_at) < 5 * 60_000;

  if (isNew) {
    // Quem veio do site de beleza: a clínica nasce no modo beleza (0027).
    if (url.searchParams.get("segmento") === "beleza") {
      const { data: m } = await supabase.from("organization_members").select("organization_id")
        .eq("user_id", user.id).eq("role", "owner").limit(1).maybeSingle();
      if (m?.organization_id) await supabase.from("organizations").update({ segment: "beleza" }).eq("id", m.organization_id);
    }
    const plano = url.searchParams.get("plano");
    const next = new URL("/assinar", url.origin);
    if (plano && /^[a-z0-9_-]{1,40}$/i.test(plano)) next.searchParams.set("plano", plano);
    next.searchParams.set("novo", "google");
    return NextResponse.redirect(next);
  }

  return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next"), "/dashboard"), url.origin));
}
