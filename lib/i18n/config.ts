// Línguas da Cliva. Todo texto novo do sistema e do site sai nas três.
// O espanhol segue o da América Latina (o México é o primeiro país alvo).

export const LOCALES = ["pt", "en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "pt";

// Cookie com a língua escolhida (seletor do site ou do painel).
export const LANG_COOKIE = "cliva_lang";
export const LANG_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

// Etiqueta usada em datas, números e moedas (Intl) e no <html lang>.
export const LOCALE_TAG: Record<Locale, string> = { pt: "pt-BR", en: "en-US", es: "es-MX" };
export const LOCALE_NAME: Record<Locale, string> = { pt: "Português", en: "English", es: "Español" };
export const LOCALE_SHORT: Record<Locale, string> = { pt: "PT", en: "EN", es: "ES" };

// Endereço do site em cada língua.
export const SITE_PATH: Record<Locale, string> = { pt: "/", en: "/en", es: "/es" };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

// Escolhe a língua pelo cabeçalho Accept-Language do navegador.
export function pickLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranked = acceptLanguage
    .split(",")
    .map((part, i) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { lang: tag.split("-")[0], q: q ? Number(q.slice(2)) || 0 : 1, i };
    })
    .filter((x) => x.lang)
    .sort((a, b) => b.q - a.q || a.i - b.i);
  for (const { lang } of ranked) if (isLocale(lang)) return lang;
  return DEFAULT_LOCALE;
}

// Troca {chave} pelos valores: fmt("Até {n} funis", { n: 5 }).
export function fmt(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

// Script mínimo que acerta o <html lang> antes de a página aparecer, sem
// deixar as páginas estáticas dinâmicas. Usa o caminho (/en, /es) e o cookie.
export const HTML_LANG_SCRIPT = `(function(){try{var t=${JSON.stringify(LOCALE_TAG)};var m=/^\\/(en|es)(\\/|$)/.exec(location.pathname);var c=/(?:^|; )${LANG_COOKIE}=(pt|en|es)/.exec(document.cookie);var l=m?m[1]:location.pathname==="/"?"pt":c?c[1]:null;if(l)document.documentElement.lang=t[l]}catch(e){}})();`;
