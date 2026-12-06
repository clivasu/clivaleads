import type { Locale } from "@/lib/i18n/config";
import { shell } from "@/lib/i18n/app/shell";
import { auth } from "@/lib/i18n/app/auth";
import { billing } from "@/lib/i18n/app/billing";

// Dicionário do sistema: cada área num arquivo, com as três línguas juntas.
const build = (l: Locale) => ({
  shell: shell[l],
  auth: auth[l],
  billing: billing[l],
});

export type AppDict = ReturnType<typeof build>;
export const appDicts: Record<Locale, AppDict> = { pt: build("pt"), en: build("en"), es: build("es") };
