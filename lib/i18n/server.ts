import { cache } from "react";
import { cookies, headers } from "next/headers";
import { DEFAULT_LOCALE, LANG_COOKIE, isLocale, pickLocale, type Locale } from "@/lib/i18n/config";
import { appDicts, type AppDict } from "@/lib/i18n/app";

// Língua do painel: a escolhida no seletor (cookie) ou a do navegador.
export const getLocale = cache(async (): Promise<Locale> => {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLocale(c)) return c;
  const h = await headers();
  return pickLocale(h.get("accept-language")) ?? DEFAULT_LOCALE;
});

export const getAppDict = cache(async (): Promise<AppDict> => appDicts[await getLocale()]);
