"use client";

import { createContext, useContext } from "react";
import { DEFAULT_LOCALE, LOCALE_TAG, type Locale } from "@/lib/i18n/config";
import type { AppDict } from "@/lib/i18n/app";
import { segText, type Segment } from "@/lib/segment";

// Língua e textos do sistema para os componentes do navegador.
const Ctx = createContext<{ locale: Locale; t: AppDict; segment: Segment } | null>(null);

const SegCtx = createContext<Segment | null>(null);

export function I18nProvider({ locale, dict, segment = "saude", children }: { locale: Locale; dict: AppDict; segment?: Segment; children: React.ReactNode }) {
  return <Ctx.Provider value={{ locale, t: dict, segment }}><SegCtx.Provider value={segment}>{children}</SegCtx.Provider></Ctx.Provider>;
}

// Só o segmento, para telas fora do painel (área da equipe).
export function SegmentProvider({ segment, children }: { segment: Segment; children: React.ReactNode }) {
  return <SegCtx.Provider value={segment}>{children}</SegCtx.Provider>;
}

// Troca "paciente" por "cliente" quando a clínica é de beleza. Fora do provider
// (telas públicas) devolve o texto como está.
export function useSegText(): { segment: Segment; w: (text: string) => string } {
  const segment = useContext(SegCtx) ?? "saude";
  return { segment, w: (text: string) => segText(text, segment) };
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n precisa estar dentro de <I18nProvider>.");
  return { ...v, tag: LOCALE_TAG[v.locale] ?? LOCALE_TAG[DEFAULT_LOCALE] };
}

// Língua sem exigir o provider (a área da equipe não tem): cai no padrão.
export function useLocaleSafe(): Locale {
  return useContext(Ctx)?.locale ?? DEFAULT_LOCALE;
}
