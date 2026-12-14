import type { Locale } from "@/lib/i18n/config";
import { shell } from "@/lib/i18n/app/shell";
import { auth } from "@/lib/i18n/app/auth";
import { billing } from "@/lib/i18n/app/billing";
import { ecoFocus } from "@/lib/i18n/app/eco-focus";
import { ecoAi } from "@/lib/i18n/app/eco-ai";

// Dicionário do sistema: cada área num arquivo, com as três línguas juntas.
const build = (l: Locale) => ({
  shell: shell[l],
  auth: auth[l],
  billing: billing[l],
  ecoFocus: ecoFocus[l],
  ecoAi: ecoAi[l],
});

export type AppDict = ReturnType<typeof build>;
export const appDicts: Record<Locale, AppDict> = { pt: build("pt"), en: build("en"), es: build("es") };
