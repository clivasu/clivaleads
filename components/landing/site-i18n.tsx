"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/lib/i18n/config";
import type { SiteDict } from "@/lib/i18n/site/pt";

// Textos do site na língua da página (/, /en ou /es).
const SiteCtx = createContext<{ lang: Locale; s: SiteDict } | null>(null);

export function SiteI18n({ lang, dict, children }: { lang: Locale; dict: SiteDict; children: React.ReactNode }) {
  return <SiteCtx.Provider value={{ lang, s: dict }}>{children}</SiteCtx.Provider>;
}

export function useSite() {
  const v = useContext(SiteCtx);
  if (!v) throw new Error("useSite precisa estar dentro de <SiteI18n>.");
  return v;
}
