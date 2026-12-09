"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/lib/i18n/config";
import { RUNNER, type RunnerDict } from "@/lib/i18n/runner";

// Língua da página do funil (Configurações > Idioma do funil). Os blocos leem
// daqui os textos fixos; o conteúdo vem do próprio funil.
const RunnerLang = createContext<Locale>("pt");

export const RunnerLangProvider = RunnerLang.Provider;

export function useRunnerLang(): Locale {
  return useContext(RunnerLang);
}

export function useRT(): RunnerDict {
  return RUNNER[useContext(RunnerLang)];
}
