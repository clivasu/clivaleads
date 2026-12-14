import { describe, expect, it } from "vitest";
import { asSegment, segDict, segText } from "@/lib/segment";
import { getPlan, professionalLimit } from "@/lib/plans";
import { specialtiesFor } from "@/lib/specialty-templates";

describe("segmento", () => {
  it("troca paciente por cliente só na beleza", () => {
    expect(segText("Ficha do paciente · Pacientes", "beleza")).toBe("Ficha do cliente · Clientes");
    expect(segText("Search patients", "beleza")).toBe("Search clients");
    expect(segText("Ficha do paciente", "saude")).toBe("Ficha do paciente");
  });
  it("aplica em dicionários inteiros", () => {
    expect(segDict({ a: ["Paciente"], b: { c: "pacientes", n: 2 } }, "beleza")).toEqual({ a: ["Cliente"], b: { c: "clientes", n: 2 } });
  });
  it("valor desconhecido vira saúde", () => {
    expect(asSegment(null)).toBe("saude");
    expect(asSegment("x")).toBe("saude");
    expect(asSegment("beleza")).toBe("beleza");
  });
  it("galeria separa modelos por segmento", () => {
    const beleza = specialtiesFor("beleza").map((s) => s.key);
    const saude = specialtiesFor("saude").map((s) => s.key);
    expect(beleza).toEqual(expect.arrayContaining(["sobrancelha", "cilios", "unhas", "cabelo", "barba", "estetica"]));
    expect(saude).not.toContain("cilios");
    expect(saude).toContain("medico");
  });
});

describe("profissionais por plano", () => {
  it("Inicial 1, Pro 5, Elite sem limite, sem plano sem limite", () => {
    expect(professionalLimit(getPlan("inicial"))).toBe(1);
    expect(professionalLimit(getPlan("pro"))).toBe(5);
    expect(professionalLimit(getPlan("elite"))).toBeNull();
    expect(professionalLimit(null)).toBeNull();
  });
});
