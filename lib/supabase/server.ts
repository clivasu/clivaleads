import { cache } from "react";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import {
  SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL,
} from "@/lib/env";

// Server client bound to the request cookies (respects RLS / auth session).
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component — middleware refreshes the session.
        }
      },
    },
  });
}

// Service-role client for trusted server routes (bypasses RLS). Only use in
// route handlers, never expose to the browser.
export function createAdminClient() {
  return createServerClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    cookies: { getAll: () => [], setAll: () => {} },
  });
}

// Usuário logado, conferido no Auth do Supabase uma única vez por requisição.
// Layout, menu, clínica e página reaproveitam a mesma resposta (antes eram 3 a 4
// idas ao Supabase a cada troca de página).
export const getAuthUser = cache(async () => {
  const { data: { user } } = await (await createClient()).auth.getUser();
  return user;
});
