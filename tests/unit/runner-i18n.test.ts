import { describe, expect, it } from "vitest";
import { LOCALES } from "@/lib/i18n/config";
import { DEFAULT_CONSENT, LANG_SETTING, RUNNER, runnerLang } from "@/lib/i18n/runner";
import { normalizePublicSettings, toPublicConfig } from "@/lib/public-funnel-config";
import { fieldError } from "@/lib/funnel-form";
import { buildLeadMessage } from "@/lib/whatsapp";
import type { FormField } from "@/lib/types";

// Mesma régua do dicionário do sistema: chaves, variáveis e listas iguais.
function leaves(obj: unknown, prefix = ""): Record<string, string> {
  if (typeof obj === "string") return { [prefix]: obj };
  if (obj && typeof obj === "object") {
    return Object.entries(obj).reduce<Record<string, string>>(
      (acc, [k, v]) => ({ ...acc, ...leaves(v, prefix ? `${prefix}.${k}` : k) }),
      {},
    );
  }
  return {};
}
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("página do funil: textos fixos", () => {
  const base = leaves(RUNNER.pt);
  for (const l of LOCALES) {
    it(`${l}: mesmas chaves e variáveis do português, sem texto vazio`, () => {
      const d = leaves(RUNNER[l]);
      expect(Object.keys(d).sort()).toEqual(Object.keys(base).sort());
      for (const [k, v] of Object.entries(d)) {
        expect(v.trim(), k).not.toBe("");
        expect(vars(v), k).toEqual(vars(base[k]));
      }
      expect(RUNNER[l].booking.weekdays).toHaveLength(7);
      expect(RUNNER[l].booking.monthsLong).toHaveLength(12);
      expect(DEFAULT_CONSENT[l].trim()).not.toBe("");
      expect(Object.keys(LANG_SETTING[l].names).sort()).toEqual([...LOCALES].sort());
    });
  }

  it("a língua salva no funil vira pt, en ou es", () => {
    expect(runnerLang("es")).toBe("es");
    expect(runnerLang("fr")).toBe("pt");
    expect(runnerLang(undefined)).toBe("pt");
    expect(toPublicConfig({ language: "es" }).lang).toBe("es");
    expect(toPublicConfig({}).lang).toBe("pt");
    expect(toPublicConfig(null).lang).toBe("pt");
    expect(normalizePublicSettings({ language: "xx" }).settings.language).toBe("pt");
  });

  it("os erros do formulário saem na língua do funil", () => {
    const tel = { name: "phone", label: "WhatsApp", type: "tel", required: true } as FormField;
    expect(fieldError(tel, "", RUNNER.es.field)).toBe("Campo obligatorio");
    expect(fieldError(tel, "1234", RUNNER.es.field)).toBe("Escribe el número con lada");
    // Celular do México com código do país (+52 + 10 dígitos) passa.
    expect(fieldError(tel, "+52 55 1234 5678", RUNNER.es.field)).toBeNull();
    expect(fieldError(tel, "1234")).toBe("Informe o número com DDD");
  });

  it("a mensagem do WhatsApp abre na língua do funil", () => {
    expect(buildLeadMessage("Valoración facial", [], null, { name: "Ana" }, RUNNER.es.wa)).toBe("¡Hola! Me llamo Ana, vengo del sitio y me interesa Valoración facial.");
    expect(buildLeadMessage(null, [], null, {}, RUNNER.es.wa)).toBe("¡Hola! Vengo del sitio y me interesa el procedimiento.");
    expect(buildLeadMessage(null, [], null, {})).toBe("Olá! Vim pelo site e tenho interesse em o procedimento.");
  });
});
