import { describe, expect, it } from "vitest";
import { leadsQuery, resolveLeadPeriod } from "@/lib/leads-period";

// 2026-12-02 (quarta) 10:00 em Brasília = 13:00 UTC.
const NOW = new Date("2026-12-02T13:00:00Z");

describe("resolveLeadPeriod", () => {
  it("sem parâmetro = todos, sem filtro", () => {
    const p = resolveLeadPeriod({}, NOW);
    expect(p.key).toBe("todos");
    expect(p.from).toBeNull();
    expect(p.to).toBeNull();
  });

  it("hoje cobre a meia-noite a meia-noite de Brasília", () => {
    const p = resolveLeadPeriod({ periodo: "hoje" }, NOW);
    expect(p.from).toBe("2026-12-02T03:00:00.000Z");
    expect(p.to).toBe("2026-12-03T03:00:00.000Z");
  });

  it("hoje usa a data de Brasília mesmo depois das 21h", () => {
    const late = new Date("2026-12-03T01:30:00Z"); // 22:30 do dia 02 em Brasília
    expect(resolveLeadPeriod({ periodo: "hoje" }, late).de).toBe("2026-12-02");
  });

  it("semana vai de segunda a domingo", () => {
    const p = resolveLeadPeriod({ periodo: "semana" }, NOW);
    expect(p.de).toBe("2026-11-30");
    expect(p.ate).toBe("2026-12-06");
    expect(p.label).toBe("Esta semana (30/11 – 06/12)");
  });

  it("semana num domingo volta para a segunda anterior", () => {
    const sunday = new Date("2026-12-06T15:00:00Z");
    expect(resolveLeadPeriod({ periodo: "semana" }, sunday).de).toBe("2026-11-30");
  });

  it("mês vai do dia 1 ao último dia", () => {
    const p = resolveLeadPeriod({ periodo: "mes" }, NOW);
    expect(p.de).toBe("2026-12-01");
    expect(p.ate).toBe("2026-12-31");
    expect(p.to).toBe("2027-01-01T03:00:00.000Z");
  });

  it("dia escolhido filtra um único dia", () => {
    const p = resolveLeadPeriod({ periodo: "dia", de: "2026-11-27" }, NOW);
    expect(p.from).toBe("2026-11-27T03:00:00.000Z");
    expect(p.to).toBe("2026-11-28T03:00:00.000Z");
    expect(p.label).toBe("27/11/2026");
  });

  it("personalizado inverte datas trocadas e rejeita datas inválidas", () => {
    const p = resolveLeadPeriod({ periodo: "personalizado", de: "2026-11-30", ate: "2026-11-01" }, NOW);
    expect([p.de, p.ate]).toEqual(["2026-11-01", "2026-11-30"]);
    expect(resolveLeadPeriod({ periodo: "personalizado", de: "2026-02-31", ate: "2026-03-01" }, NOW).key).toBe("todos");
    expect(resolveLeadPeriod({ periodo: "dia", de: "x" }, NOW).key).toBe("todos");
  });

  it("período desconhecido vira todos", () => {
    expect(resolveLeadPeriod({ periodo: "ontem'; drop" }, NOW).key).toBe("todos");
  });
});

describe("leadsQuery", () => {
  it("preserva o período ao paginar", () => {
    expect(leadsQuery({ periodo: "semana", pagina: 2 })).toBe("periodo=semana&pagina=2");
    expect(leadsQuery({ periodo: "dia", de: "2026-11-27" })).toBe("periodo=dia&de=2026-11-27");
    expect(leadsQuery({ periodo: "personalizado", de: "2026-11-01", ate: "2026-11-30", pagina: 3 }))
      .toBe("periodo=personalizado&de=2026-11-01&ate=2026-11-30&pagina=3");
    expect(leadsQuery({ periodo: "todos", pagina: 1 })).toBe("");
  });
});
