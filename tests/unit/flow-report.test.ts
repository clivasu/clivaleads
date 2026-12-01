import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { buildFlowReport, simulatePath, stepTargets } from "@/lib/flow-report";
import { EVENTS, LEADS, STEPS } from "../fixtures/flow-report-fixture";

const NOW = new Date("2026-12-01T12:00:00Z");
const build = (events = EVENTS) => buildFlowReport({ flowName: "Diagnóstico de carreira", clinic: "Dra Viviane", procedure: "Diagnóstico de carreira", steps: STEPS, leads: LEADS, events, now: NOW });

describe("caminho de cada pessoa", () => {
  it("segue a opção escolhida para o material certo", () => {
    const nao = simulatePath(STEPS, LEADS[0]);
    expect(nao).toEqual([0, 1, 2, 3, 4, 5, 6]);
    const sim = simulatePath(STEPS, LEADS[2]);
    expect(sim).toEqual([0, 1, 2, 3, 4, 5, 7]);
    const agendou = simulatePath(STEPS, LEADS[1]);
    expect(agendou).toEqual([0, 1, 2, 3, 4, 5, 7, 8]);
  });

  it("liga as etapas pela lógica do funil", () => {
    expect(stepTargets(STEPS, 5).map((t) => t.to).sort()).toEqual([6, 7]);
    expect(stepTargets(STEPS, 6)).toEqual([{ to: 8, kind: "branch" }]);
    expect(stepTargets(STEPS, 8)).toEqual([]);
  });
});

describe("relatório com visitas registradas", () => {
  const r = build();

  it("conta visitas, inícios, contatos e agendamentos", () => {
    expect(r.source).toBe("events");
    expect(r.totals.visitors).toBe(17);
    expect(r.totals.starts).toBe(11);
    expect(r.totals.withContact).toBe(7);
    expect(r.totals.booked).toBe(2);
    expect(r.totals.interest).toBe(2);
    expect(r.totals.material).toBe(3);
    expect(r.anonymous).toBe(10);
  });

  it("o material grátis não aparece como saída", () => {
    const giftNao = r.steps[6];
    expect(giftNao.viewers).toBe(3);
    expect(giftNao.abandoned).toBe(0);
    expect(giftNao.finished).toBe(3);
    const giftSim = r.steps[7];
    expect(giftSim.viewers).toBe(4);
    expect(giftSim.abandoned).toBe(0);
  });

  it("quem abriu o agendamento e não marcou conta como saída do agendamento", () => {
    const booking = r.steps[8];
    expect(booking.viewers).toBe(3);
    expect(booking.finished).toBe(2);
    expect(booking.abandoned).toBe(1);
  });

  it("aponta a maior saída e conta as escolhas", () => {
    expect(r.worst?.index).toBe(0);
    expect(r.steps[1].abandoned).toBe(4);
    const q = r.steps[5];
    expect(q.answers).toEqual([
      { label: "Sim, tenho interesse", count: 4, pct: 57 },
      { label: "Agora não, quero só o checklist", count: 3, pct: 43 },
    ]);
    const edgeSim = r.edges.find((e) => e.from === 5 && e.to === 7);
    expect(edgeSim?.count).toBe(4);
  });

  it("lista contatos por prioridade com mensagem e links", () => {
    expect(r.leads.map((l) => l.outcome)).toEqual(["agendou", "agendou", "interesse", "interesse", "material", "material", "material"]);
    const maura = r.leads.find((l) => l.name === "Maura Alves")!;
    expect(maura.message).toContain("Oi, Maura!");
    expect(maura.message).toContain("03/12 às 18:00");
    expect(maura.whatsappUrl).toMatch(/^https:\/\/wa\.me\/55619\d{8}\?text=Oi%2C%20Maura/);
    expect(maura.emailUrl).toMatch(/^mailto:maura@email\.com\?subject=/);
    expect(maura.instagram).toBe("https://instagram.com/maura");
    expect(maura.answers.find((a) => a.long)?.question).toBe("Maura, me conta um pouco da sua rotina");
    expect(r.leads.find((l) => l.name === "Camila Iza")!.firstName).toBe("Camila");
  });

  it("escreve o resumo com os números", () => {
    const text = r.narrative.join(" ");
    expect(text).toContain("17 pessoas abriram o funil");
    expect(text).toContain("7 pessoas deixaram nome, WhatsApp ou e-mail");
    expect(text).toContain("4 pessoas (57%) escolheram “Sim, tenho interesse”");
    expect(r.tips.join(" ")).toContain("Confirme primeiro as 2 pessoas que agendaram");
  });
});

describe("relatório sem visitas registradas", () => {
  it("refaz o caminho pelas respostas", () => {
    const r = build([]);
    expect(r.source).toBe("leads");
    expect(r.totals.visitors).toBe(7);
    expect(r.steps[6].viewers).toBe(3);
    expect(r.steps[7].viewers).toBe(4);
    expect(r.steps[8].viewers).toBe(2);
    expect(r.steps.every((s) => s.abandoned === 0)).toBe(true);
  });
});

describe("PDF", () => {
  it("gera um PDF válido", async () => {
    const { renderToBuffer } = await import("@react-pdf/renderer");
    const { FlowReportDocument } = await import("@/components/report/flow-report-pdf");
    const React = await import("react");
    const buf = await renderToBuffer(React.createElement(FlowReportDocument, { report: build(), accent: "#946C28" }) as never);
    expect(buf.subarray(0, 4).toString()).toBe("%PDF");
    if (process.env.REPORT_PDF_OUT) writeFileSync(process.env.REPORT_PDF_OUT, buf);
  }, 60_000);
});

describe("mapa da aba Fluxo", () => {
  it("usa o mesmo caminho do relatório: material grátis não é saída", async () => {
    const { computeFlowMetrics } = await import("@/lib/flow-journeys");
    const leads = LEADS.map((l) => ({ id: l.id, name: l.name, has_contact: true, status: l.status, whatsapp_clicked: false, answers: l.answers }));
    const m = computeFlowMetrics(STEPS, leads);
    expect(m.perStep[6].reached).toBe(3);
    expect(m.perStep[6].exits).toHaveLength(0);
    expect(m.perStep[7].reached).toBe(4);
    expect(m.perStep[8].reached).toBe(2);
    expect(m.completed).toBe(7);
    expect(m.worstExit).toBeNull();
  });
});
