"use client";

import { createContext, useContext } from "react";
import { DEFAULT_LOCALE, LOCALE_TAG, type Locale } from "@/lib/i18n/config";
import type { AppDict } from "@/lib/i18n/app";
import { segText, type Segment } from "@/lib/segment";

// Língua e textos do sistema para os componentes do navegador.
const Ctx = createContext<{ locale: Locale; t: AppDict; segment: Segment } | null>(null);

export function I18nProvider({ locale, dict, segment = "saude", children }: { locale: Locale; dict: AppDict; segment?: Segment; children: React.ReactNode }) {
  return <Ctx.Provider value={{ locale, t: dict, segment }}>{children}</Ctx.Provider>;
}

// Troca "paciente" por "cliente" quando a clínica é de beleza. Fora do provider
// (área da equipe, telas públicas) devolve o texto como está.
export function useSegText(): { segment: Segment; w: (text: string) => string } {
  const v = useContext(Ctx);
  const segment = v?.segment ?? "saude";
  return { segment, w: (text: string) => segText(text, segment) };
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n precisa estar dentro de <I18nProvider>.");
  return { ...v, tag: LOCALE_TAG[v.locale] ?? LOCALE_TAG[DEFAULT_LOCALE] };
}
