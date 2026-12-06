import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/env";

// Refreshes the auth session cookie and guards private routes.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  if (!isSupabaseConfigured) {
    return response;
  }

  const path = request.nextUrl.pathname;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const isPrivate =
    path.startsWith("/dashboard") ||
    path.startsWith("/flows") ||
    path.startsWith("/bio") ||
    path.startsWith("/admin") ||
    path.startsWith("/leads") ||
    path.startsWith("/analytics") ||
    path.startsWith("/settings") ||
    path.startsWith("/schedule") ||
    path.startsWith("/patients") ||
    path.startsWith("/sales") ||
    path.startsWith("/assinar");

  // Páginas públicas (funis, equipe, login) não precisam da sessão: sem ida ao
  // servidor de login, a troca de página fica mais rápida.
  if (!isPrivate) return response;

  // getClaims confere o token localmente quando o projeto usa chaves
  // assimétricas (sem ida ao Supabase) e renova a sessão se ela venceu.
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  return response;
}
