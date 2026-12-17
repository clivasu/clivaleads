import { describe, expect, it } from "vitest";
import { ageFrom, cleanAnamnesis, formatCpf, formatPhone, healthAlerts, isValidCpf, patientSchema } from "@/lib/patients";

describe("ficha do paciente", () => {
  it("CPF: dígito verificador, sequência repetida e máscara", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224724")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(formatCpf("52998224725")).toBe("529.982.247-25");
  });

  it("idade e telefone", () => {
    const now = new Date(2026, 9, 26);
    expect(ageFrom("1990-10-27", now)).toBe(35);
    expect(ageFrom("1990-10-26", now)).toBe(36);
    expect(ageFrom("x", now)).toBeNull();
    expect(formatPhone("5561987298666")).toBe("(61) 98729-8666");
  });

  it("alertas de saúde só para o que pede atenção", () => {
    const a = cleanAnamnesis({ gestante: true, fumante: true, alergias: "Dipirona", inventado: "x", tipo_pele: "Marciana" });
    expect(a).toEqual({ gestante: true, fumante: true, alergias: "Dipirona" });
    expect(healthAlerts(a)).toEqual(["Alergia: Dipirona", "Gestante"]);
    expect(healthAlerts(cleanAnamnesis({ alergias: "Nenhuma" }))).toEqual([]);
  });

  it("validação: CPF inválido e e-mail errado são recusados; vazios viram nulos", () => {
    expect(patientSchema.safeParse({ name: "Ana Souza", cpf: "123.456.789-00" }).success).toBe(false);
    expect(patientSchema.safeParse({ name: "Ana Souza", email: "ana@" }).success).toBe(false);
    const ok = patientSchema.parse({ name: "  Ana Souza ", phone: "(61) 98729-8666", cpf: "529.982.247-25", email: "", birth_date: "" });
    expect(ok).toMatchObject({ name: "Ana Souza", phone: "61987298666", cpf: "52998224725", email: null, birth_date: null });
  });
});

describe("fichas de avaliação (escalas e medidas)", () => {
  it("guarda só opções válidas das escalas", async () => {
    const { cleanAnamnesis } = await import("@/lib/patients");
    const a = cleanAnamnesis({ fototipo: "III", acne_grau: "X", acne_cicatrizes: "icepick|nada|boxcar|icepick", glogau: "II" });
    expect(a.fototipo).toBe("III");
    expect(a.acne_grau).toBeUndefined();
    expect(a.acne_cicatrizes).toBe("icepick|boxcar");
    expect(a.glogau).toBe("II");
  });
  it("escala de uma escolha fica com a primeira opção", async () => {
    const { cleanAnamnesis } = await import("@/lib/patients");
    expect(cleanAnamnesis({ glogau: "II|III" }).glogau).toBe("II");
  });
  it("números aceitam vírgula e respeitam os limites", async () => {
    const { cleanAnamnesis } = await import("@/lib/patients");
    const a = cleanAnamnesis({ peso: "72,55", altura: "999", cintura: "abc" });
    expect(a.peso).toBe("72.6");
    expect(a.altura).toBeUndefined();
    expect(a.cintura).toBeUndefined();
  });
  it("calcula IMC, relação cintura-quadril e código de Baumann", async () => {
    const { bmiOf, waistHipOf, baumannOf } = await import("@/lib/patients");
    expect(bmiOf({ peso: "72.5", altura: "165" })).toEqual({ value: 26.6, label: "Sobrepeso" });
    expect(bmiOf({ peso: "70" })).toBeNull();
    expect(waistHipOf({ cintura: "84", quadril: "98" }, "F")?.risk).toBe("Risco aumentado");
    expect(waistHipOf({ cintura: "84", quadril: "98" }, "M")?.risk).toBe("Dentro do esperado");
    expect(baumannOf({ baumann_o: "O", baumann_s: "S", baumann_p: "P", baumann_w: "W" })).toBe("OSPW");
    expect(baumannOf({ baumann_o: "O" })).toBeNull();
  });
});
