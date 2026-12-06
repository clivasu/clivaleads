"use client";

import { createContext, useContext } from "react";
import { DEFAULT_LOCALE, LOCALE_TAG, type Locale } from "@/lib/i18n/config";
import type { AppDict } from "@/lib/i18n/app";

// Língua e textos do sistema para os componentes do navegador.
const Ctx = createContext<{ locale: Locale; t: AppDict } | null>(null);

export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: AppDict; children: React.ReactNode }) {
  return <Ctx.Provider value={{ locale, t: dict }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n precisa estar dentro de <I18nProvider>.");
  return { ...v, tag: LOCALE_TAG[v.locale] ?? LOCALE_TAG[DEFAULT_LOCALE] };
}
