import { describe, expect, it } from "vitest";
import {
  applyPatientFilters, computeInsights, countBySituation, parsePatientFilters, patientMessage, patientsQuery,
  relativeDays, type ApptLite, type PatientBase,
} from "@/lib/patient-insights";

const NOW = new Date("2026-12-02T15:00:00Z"); // 12:00 em Brasília
const day = (n: number, hourUtc = 15) => new Date(Date.parse("2026-12-02T00:00:00Z") + n * 86_400_000 + hourUtc * 3_600_000).toISOString();
const P = (id: string, name: string, extra: Partial<PatientBase> = {}): PatientBase =>
  ({ id, name, phone: "61999990000", cpf: null, email: null, birth_date: null, created_at: day(-500), source: null, alerts: [], ...extra });
const A = (patient_id: string, n: number, status: string, procedure_name = "Botox", price_cents: number | null = 10000): ApptLite =>
  ({ patient_id, starts_at: day(n), status, procedure_name, price_cents });

const patients = [
  P("fiel", "Bruna Fiel"), P("sumida", "Carla Sumida"), P("faltou", "Diana Faltou"),
  P("nova", "Érica Nova"), P("marcada", "Ana Marcada"), P("cancelou", "Fabi Cancelou"),
];
const appts = [
  A("fiel", -60, "done"), A("fiel", -30, "done"), A("fiel", -30, "done", "Retorno", 0), A("fiel", -2, "done", "Preenchimento", 50000),
  A("sumida", -200, "done", "Limpeza", 5000),
  A("faltou", -100, "done"), A("faltou", -10, "confirmed"),
  A("marcada", -40, "done"), A("marcada", 5, "registered"), A("marcada", 9, "cancelled"),
  A("cancelou", -15, "cancelled"),
];

describe("computeInsights", () => {
  const all = computeInsights(patients, appts, { now: NOW, awayDays: 90 });
  const get = (id: string) => all.find((p) => p.id === id)!;

  it("conta atendimentos, dias diferentes, gasto e procedimento mais feito", () => {
    const f = get("fiel");
    expect(f.visits).toBe(4);
    expect(f.days).toBe(3);
    expect(f.spent_cents).toBe(10000 * 2 + 0 + 50000);
    expect(f.top_procedure).toBe("Botox");
    expect(f.procedures).toBe(3);
    expect(f.avg_gap_days).toBe(29);
    expect(f.days_since).toBe(2);
    expect(f.situation).toBe("ativo");
  });

  it("classifica sumido, sem resposta, nunca atendido e agendado", () => {
    expect(get("sumida").situation).toBe("sumido");
    expect(get("faltou").situation).toBe("sem_resposta");
    expect(get("faltou").missed).toBe(1);
    expect(get("cancelou").situation).toBe("sem_resposta");
    expect(get("cancelou").cancelled).toBe(1);
    expect(get("nova").situation).toBe("nunca");
    expect(get("marcada").situation).toBe("agendado");
    expect(get("marcada").next_visit).toBe(day(5));
  });

  it("o prazo de 'muito tempo sem vir' muda a situação", () => {
    const strict = computeInsights(patients, appts, { now: NOW, awayDays: 30 });
    expect(strict.find((p) => p.id === "fiel")!.situation).toBe("ativo");
    const lax = computeInsights(patients, appts, { now: NOW, awayDays: 365 });
    expect(lax.find((p) => p.id === "sumida")!.situation).toBe("ativo");
  });

  it("horário de hoje ainda não baixado não vira falta", () => {
    const [x] = computeInsights([P("x", "X")], [A("x", -50, "done"), { ...A("x", 0, "confirmed"), starts_at: "2026-12-02T12:00:00Z" }], { now: NOW });
    expect(x.missed).toBe(0);
    expect(x.situation).toBe("ativo");
  });
});

describe("filtros e ordenação", () => {
  const all = computeInsights(patients, appts, { now: NOW, awayDays: 90 });

  it("mais e menos atendidos", () => {
    const mais = applyPatientFilters(all, parsePatientFilters({ ordem: "mais_atendidos" }));
    expect(mais[0].id).toBe("fiel");
    const menos = applyPatientFilters(all, parsePatientFilters({ ordem: "menos_atendidos" }));
    expect(menos[0].visits).toBe(0);
  });

  it("quantas vezes e quantos dias", () => {
    expect(applyPatientFilters(all, parsePatientFilters({ min: "2" })).map((p) => p.id)).toEqual(["fiel"]);
    expect(applyPatientFilters(all, parsePatientFilters({ min: "1", max: "1" })).map((p) => p.id).sort())
      .toEqual(["faltou", "marcada", "sumida"]);
    expect(applyPatientFilters(all, parsePatientFilters({ dias: "3" })).map((p) => p.id)).toEqual(["fiel"]);
  });

  it("mais tempo sem vir deixa quem nunca veio no fim", () => {
    const list = applyPatientFilters(all, parsePatientFilters({ ordem: "mais_tempo_sem_vir" }));
    expect(list[0].id).toBe("sumida");
    expect(list[list.length - 1].visits).toBe(0);
  });

  it("situação e busca sem acento", () => {
    expect(applyPatientFilters(all, parsePatientFilters({ situacao: "sem_resposta" })).map((p) => p.id).sort()).toEqual(["cancelou", "faltou"]);
    expect(applyPatientFilters(all, parsePatientFilters({ q: "erica" })).map((p) => p.id)).toEqual(["nova"]);
    expect(countBySituation(all)).toEqual({ todos: 6, agendado: 1, ativo: 1, sumido: 1, sem_resposta: 2, nunca: 1 });
  });

  it("parâmetros inválidos caem no padrão", () => {
    const f = parsePatientFilters({ situacao: "x", ordem: "y", min: "-1", sem: "7", dias: "abc" });
    expect(f).toMatchObject({ situacao: "todos", ordem: "nome", min: null, dias: null, sem: 90 });
    expect(parsePatientFilters({ min: "5", max: "2" })).toMatchObject({ min: 2, max: 5 });
  });

  it("monta a URL só com o que mudou", () => {
    expect(patientsQuery(parsePatientFilters({}))).toBe("");
    expect(patientsQuery({ ...parsePatientFilters({ situacao: "sumido", sem: "180" }), pagina: 2 })).toBe("situacao=sumido&sem=180&pagina=2");
  });
});

describe("mensagens", () => {
  it("adapta a mensagem à situação", () => {
    expect(patientMessage({ name: "Carla Sumida", situation: "sumido", top_procedure: "Limpeza" }, "Clínica X"))
      .toBe("Oi, Carla! Tudo bem? Aqui é da Clínica X. Faz um tempinho que você não vem fazer Limpeza. Quer que eu veja um horário para você?");
    expect(patientMessage({ name: "Diana", situation: "sem_resposta", top_procedure: null }, "Clínica X")).toContain("remarque");
  });

  it("texto relativo de dias", () => {
    expect(relativeDays(0)).toBe("hoje");
    expect(relativeDays(45)).toBe("há 45 dias");
    expect(relativeDays(200)).toBe("há 7 meses");
    expect(relativeDays(800)).toBe("há 2 anos");
  });
});
