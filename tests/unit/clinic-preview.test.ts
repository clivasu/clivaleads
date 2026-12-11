import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import type { FlowStep, LeadAnswer } from "@/lib/types";
import { answerByKey, clinicNumbers, MAP_SECONDS, matchesFor, PREVIEW_KEYS, recover, travelerAt, travelers } from "@/lib/clinic-preview";
import { CLINIC_PREVIEW } from "@/lib/i18n/clinic-preview";
import { QUIZZES } from "@/scripts/quiz-vendas-cliva-sql";

const all = (steps: FlowStep[]): FlowStep[] => steps.flatMap((s) => [s, ...all(s.children ?? [])]);
const answer = (title: string, value: string, label = value) => ({ question_title: title, answer_value: value, answer_label: label }) as LeadAnswer;
const quizAnswers = (steps: FlowStep[], map: Record<string, string>) =>
  Object.entries(map).map(([key, v]) => answer(all(steps).find((s) => s.config.key === key)!.config.title!, v));

describe("conta da clínica", () => {
  const [br] = QUIZZES;

  it("usa só os números que a pessoa deu", () => {
    const n = clinicNumbers(br.steps, quizAnswers(br.steps, { contatos: "55", marcam: "3.5", ticket: "350", clinica: "  Clínica   Bem Viver " }));
    expect(n).toMatchObject({ leads: 55, booked: 19, lost: 36, ticket: 350, revenue: 6650, sample: false, clinic: "Clínica Bem Viver" });
    expect(recover(n, 2)).toEqual({ patients: 7, money: 2450, total: 9100 });
    expect(recover(n, 0).total).toBe(n.revenue);
  });

  it("avisa quando falta resposta e não quebra com resposta estranha", () => {
    expect(clinicNumbers(br.steps, []).sample).toBe(true);
    const n = clinicNumbers(br.steps, quizAnswers(br.steps, { contatos: "abc", marcam: "99", ticket: "-5" }));
    expect(n.sample).toBe(true);
    expect(n.booked).toBeLessThanOrEqual(n.leads);
    expect(n.lost).toBeGreaterThanOrEqual(0);
  });

  it("vale a resposta mais recente", () => {
    const a = [...quizAnswers(br.steps, { contatos: "20" }), ...quizAnswers(br.steps, { contatos: "140" })];
    expect(answerByKey(br.steps, a, "contatos")?.answer_value).toBe("140");
    expect(answerByKey(br.steps, a, "nao_existe")).toBeUndefined();
  });

  it("mostra só os problemas marcados", () => {
    const list = [{ value: "a" }, { value: "b" }, { value: "c" }];
    expect(matchesFor(list, "c, a")).toEqual([{ value: "a" }, { value: "c" }]);
    expect(matchesFor(list, undefined)).toEqual([]);
  });

  it("todo bonequinho do mapa chega ao fim antes de o mês acabar", () => {
    const n = clinicNumbers(br.steps, []);
    for (const mode of ["today", "cliva"] as const) {
      const list = travelers(n, mode);
      expect(list.some((t) => t.kind === "ok")).toBe(true);
      expect(list.some((t) => t.kind === "back")).toBe(mode === "cliva");
      for (const t of list) {
        expect(travelerAt(t, t.start - 0.1)).toBeNull();
        expect(travelerAt(t, t.start + 0.5)).not.toBeNull();
        expect(travelerAt(t, MAP_SECONDS + 3)).toBeNull();
      }
    }
  });
});

describe("textos da prévia", () => {
  const shape = (o: unknown): unknown => (Array.isArray(o) ? o.length : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).sort().map(([k, v]) => [k, shape(v)])) : typeof o);
  it("as três línguas têm as mesmas chaves", () => {
    expect(shape(CLINIC_PREVIEW.en)).toEqual(shape(CLINIC_PREVIEW.pt));
    expect(shape(CLINIC_PREVIEW.es)).toEqual(shape(CLINIC_PREVIEW.pt));
  });
});

describe.each(QUIZZES.map((q) => [q.slug, q] as const))("quiz %s", (_slug, q) => {
  const steps = all(q.steps);

  it("as perguntas que a prévia usa existem", () => {
    const previews = steps.filter((s) => s.type === "clinic_preview");
    expect(previews.map((s) => s.config.preview_view).sort()).toEqual(["forecast", "map", "match"]);
    for (const p of previews)
      for (const k of Object.keys(PREVIEW_KEYS) as (keyof typeof PREVIEW_KEYS)[]) {
        const key = p.config.preview_keys?.[k] ?? PREVIEW_KEYS[k];
        expect(steps.filter((s) => s.config.key === key), key).toHaveLength(1);
      }
    for (const key of ["leads", "rate", "ticket"] as const) {
      const id = previews[0].config.preview_keys?.[key] ?? PREVIEW_KEYS[key];
      for (const o of steps.find((s) => s.config.key === id)!.config.options!) expect(Number(o.value), `${id}: ${o.label}`).toBeGreaterThan(0);
    }
  });

  it("cada problema marcado tem a resposta da Cliva", () => {
    const match = steps.find((s) => s.config.preview_view === "match")!;
    const pains = steps.find((s) => s.config.key === (match.config.preview_keys?.pains ?? PREVIEW_KEYS.pains))!;
    expect(match.config.preview_matches!.map((m) => m.value)).toEqual(pains.config.options!.map((o) => o.value));
  });

  it("todas as imagens e vídeos existem", () => {
    const urls = [...JSON.stringify(q).matchAll(/(?:https:\/\/cliva\.me)?(\/[\w/.-]+\.(?:webp|mp4|png|jpg))/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThan(10);
    for (const u of new Set(urls)) expect(existsSync(`public${u}`), u).toBe(true);
  });

  it("não usa travessão nem frase que dependa do nome da clínica (é opcional)", () => {
    const text = JSON.stringify(q);
    expect(text).not.toMatch(/[—–]/);
    expect(text).not.toContain("{clinica}");
    expect(q.steps.at(-1)!.children!.some((c) => c.type === "buttons")).toBe(true);
  });
});
