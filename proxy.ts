import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { CURRENCY_COOKIE, currencyForCountry, isCurrency } from "@/lib/currency";
import { LANG_COOKIE, LANG_COOKIE_MAX_AGE, SITE_PATH, isLocale, pickLocale } from "@/lib/i18n/config";

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
];

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const saved = request.cookies.get(LANG_COOKIE)?.value;

  // Site em 3 línguas: quem abre "/" vai para a versão da língua escolhida
  // antes (cookie) ou, na primeira visita, a do navegador. Quem está no
  // Brasil ou em Portugal fica no português mesmo com o navegador em outra
  // língua, e robôs sem Accept-Language também.
  if (path === "/" && !request.nextUrl.searchParams.has("lang")) {
    const country = request.headers.get("x-vercel-ip-country");
    const lusophone = country === "BR" || country === "PT";
    const lang = isLocale(saved) ? saved : lusophone ? "pt" : pickLocale(request.headers.get("accept-language"));
    if (lang !== "pt") {
      const url = request.nextUrl.clone();
      url.pathname = SITE_PATH[lang];
      return NextResponse.redirect(url);
    }
  }

  // Auth/session handling for private routes.
  const response = await updateSession(request);

  // Abrir /en ou /es guarda a língua: o cadastro e o painel seguem nela.
  const siteLang = path === "/en" || path.startsWith("/en/") ? "en" : path === "/es" || path.startsWith("/es/") ? "es" : null;
  // Um link com ?lang=es (ex.: o fim do quiz de vendas) também guarda a língua.
  const askedLang = request.nextUrl.searchParams.get("lang");
  const keepLang = siteLang ?? (isLocale(askedLang) ? askedLang : null);
  if (keepLang && saved !== keepLang) {
    response.cookies.set(LANG_COOKIE, keepLang, { maxAge: LANG_COOKIE_MAX_AGE, path: "/", sameSite: "lax" });
  }

  // Moeda dos preços do site, pelo país de acesso. ?moeda=usd ou ?moeda=eur
  // serve só para conferir como a página fica: a cobrança usa sempre o país.
  const askedCurrency = request.nextUrl.searchParams.get("moeda");
  const currency = isCurrency(askedCurrency) ? askedCurrency : currencyForCountry(request.headers.get("x-vercel-ip-country"));
  if (currency && request.cookies.get(CURRENCY_COOKIE)?.value !== currency) {
    response.cookies.set(CURRENCY_COOKIE, currency, { maxAge: LANG_COOKIE_MAX_AGE, path: "/", sameSite: "lax" });
  }

  // Persist UTM params for the whole session (public funnel entry).
  const params = request.nextUrl.searchParams;
  for (const key of UTM_KEYS) {
    const value = params.get(key);
    if (value) {
      response.cookies.set(key, value, {
        maxAge: 60 * 60 * 24 * 30,
        path: "/",
        sameSite: "lax",
      });
    }
  }

  // Stable anonymous session id for lead tracking.
  if (!request.cookies.get("pl_sid")) {
    response.cookies.set("pl_sid", crypto.randomUUID(), {
      maxAge: 60 * 60 * 24 * 180,
      path: "/",
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|app\\.webmanifest|offline\\.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4)$).*)",
  ],
};
