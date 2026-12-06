import { describe, expect, it } from "vitest";
import { fmt, pickLocale, LOCALES } from "@/lib/i18n/config";
import { appDicts } from "@/lib/i18n/app";
import { siteDicts } from "@/lib/i18n/site";

// Junta todos os caminhos de texto de um dicionário ("shell.nav.home", "faq.0.q"...).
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

describe("i18n: escolha da língua", () => {
  it("lê o Accept-Language respeitando a prioridade", () => {
    expect(pickLocale("es-MX,es;q=0.9,en;q=0.8")).toBe("es");
    expect(pickLocale("en-US,en;q=0.9")).toBe("en");
    expect(pickLocale("fr-FR,fr;q=0.9,en;q=0.5")).toBe("en");
    expect(pickLocale("de-DE,de;q=0.9")).toBe("pt");
    expect(pickLocale("pt-BR,pt;q=0.9,en;q=0.8")).toBe("pt");
    expect(pickLocale("en;q=0.4,es;q=0.8")).toBe("es");
    expect(pickLocale(null)).toBe("pt");
  });

  it("troca as variáveis do texto", () => {
    expect(fmt("Até {n} funis", { n: 5 })).toBe("Até 5 funis");
    expect(fmt("{a} e {b}", { a: "x" })).toBe("x e {b}");
  });
});

describe.each([
  ["sistema", appDicts],
  ["site", siteDicts],
] as const)("i18n: dicionário do %s", (_, dicts) => {
  const base = leaves(dicts.pt);
  for (const l of LOCALES) {
    it(`${l}: tem as mesmas chaves e variáveis do português, sem texto vazio`, () => {
      const d = leaves(dicts[l]);
      expect(Object.keys(d).sort()).toEqual(Object.keys(base).sort());
      for (const [k, v] of Object.entries(d)) {
        // O aviso de conteúdo dos modelos só existe fora do português.
        if (!(l === "pt" && k === "models.contentNote")) expect(v.trim(), k).not.toBe("");
        expect(vars(v), k).toEqual(vars(base[k]));
      }
    });
  }
});
