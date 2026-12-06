import { describe, expect, it } from "vitest";
import { countryLabel, isValidPhone, normalizePhone, toCountry } from "@/lib/phone";
import { buildWhatsappUrl, normalizeWhatsapp } from "@/lib/whatsapp";
import { fieldError } from "@/lib/funnel-form";
import type { FormField } from "@/lib/types";
import { bookingCreateSchema } from "@/lib/security/validation";
import { patientSchema } from "@/lib/patients";

describe("WhatsApp: Brasil continua igual", () => {
  it("sem país usa o Brasil", () => {
    expect(normalizeWhatsapp("(61) 99999-8888")).toBe("5561999998888");
    expect(normalizeWhatsapp("(61) 3333-4444")).toBe("556133334444");
    expect(normalizeWhatsapp("5561999998888")).toBe("5561999998888");
    expect(normalizeWhatsapp("55 61 99999-8888", "BR")).toBe("5561999998888");
  });

  it("DDD 55 (RS) não é confundido com o código do país", () => {
    expect(normalizeWhatsapp("(55) 99999-8888", "BR")).toBe("5555999998888");
    expect(normalizeWhatsapp("(55) 3333-4444", "BR")).toBe("555533334444");
    expect(normalizeWhatsapp("5555999998888", "BR")).toBe("5555999998888");
  });

  it("vazio, nulo e sem dígitos", () => {
    expect(normalizeWhatsapp(null)).toBe("");
    expect(normalizeWhatsapp(undefined, "MX")).toBe("");
    expect(normalizeWhatsapp("---", "ES")).toBe("");
  });

  it("país inválido ou ausente no banco vira Brasil", () => {
    expect(toCountry(undefined)).toBe("BR");
    expect(toCountry("xx")).toBe("BR");
    expect(toCountry("mx")).toBe("MX");
    expect(normalizeWhatsapp("(61) 99999-8888", null)).toBe("5561999998888");
  });
});

describe("WhatsApp: número com + já tem o código", () => {
  it("fica como está, em qualquer país da clínica", () => {
    expect(normalizeWhatsapp("+52 55 1234 5678", "BR")).toBe("525512345678");
    expect(normalizeWhatsapp("+34 612 34 56 78", "BR")).toBe("34612345678");
    expect(normalizeWhatsapp("+351 912 345 678", "MX")).toBe("351912345678");
    expect(normalizeWhatsapp("+1 (305) 123-4567", "ES")).toBe("13051234567");
    expect(normalizeWhatsapp("+55 (61) 99999-8888", "MX")).toBe("5561999998888");
  });

  it("México: tira o 1 antigo; Argentina: põe o 9 do celular", () => {
    expect(normalizeWhatsapp("+52 1 55 1234 5678", "BR")).toBe("525512345678");
    expect(normalizeWhatsapp("+54 11 1234-5678", "BR")).toBe("5491112345678");
    expect(normalizeWhatsapp("+54 9 11 1234-5678", "BR")).toBe("5491112345678");
  });
});

describe("WhatsApp: país da clínica", () => {
  it("México (52)", () => {
    expect(normalizeWhatsapp("55 1234 5678", "MX")).toBe("525512345678");
    expect(normalizeWhatsapp("(33) 1234-5678", "MX")).toBe("523312345678");
    expect(normalizeWhatsapp("52 55 1234 5678", "MX")).toBe("525512345678");
    expect(normalizeWhatsapp("521 55 1234 5678", "MX")).toBe("525512345678");
    expect(normalizeWhatsapp("044 55 1234 5678", "MX")).toBe("525512345678");
    expect(normalizeWhatsapp("01 55 1234 5678", "MX")).toBe("525512345678");
    expect(normalizeWhatsapp("00 34 612 34 56 78", "MX")).toBe("34612345678");
    // Antes, o mesmo número virava brasileiro (DDD 55): 555512345678.
    expect(buildWhatsappUrl("5512345678", "Hola", "MX")).toBe("https://wa.me/525512345678?text=Hola");
  });

  it("Colômbia (57)", () => {
    expect(normalizeWhatsapp("300 123 4567", "CO")).toBe("573001234567");
    expect(normalizeWhatsapp("57 300 123 4567", "CO")).toBe("573001234567");
    expect(normalizeWhatsapp("601 234 5678", "CO")).toBe("576012345678");
    expect(normalizeWhatsapp("009 34 612 34 56 78", "CO")).toBe("34612345678");
  });

  it("Espanha (34)", () => {
    expect(normalizeWhatsapp("612 34 56 78", "ES")).toBe("34612345678");
    expect(normalizeWhatsapp("34 612 34 56 78", "ES")).toBe("34612345678");
    expect(normalizeWhatsapp("0034 612 34 56 78", "ES")).toBe("34612345678");
    expect(normalizeWhatsapp("0052 55 1234 5678", "ES")).toBe("525512345678");
  });

  it("Portugal (351)", () => {
    expect(normalizeWhatsapp("912 345 678", "PT")).toBe("351912345678");
    expect(normalizeWhatsapp("351 912 345 678", "PT")).toBe("351912345678");
    expect(normalizeWhatsapp("00351 912 345 678", "PT")).toBe("351912345678");
  });

  it("Argentina (54 9), Chile (56) e EUA (1)", () => {
    expect(normalizeWhatsapp("11 1234-5678", "AR")).toBe("5491112345678");
    expect(normalizeWhatsapp("011 15 1234-5678", "AR")).toBe("5491112345678");
    expect(normalizeWhatsapp("0351 15 123-4567", "AR")).toBe("5493511234567");
    expect(normalizeWhatsapp("54 11 1234-5678", "AR")).toBe("5491112345678");
    expect(normalizeWhatsapp("9 1234 5678", "CL")).toBe("56912345678");
    expect(normalizeWhatsapp("(305) 123-4567", "US")).toBe("13051234567");
    expect(normalizeWhatsapp("1 305 123 4567", "US")).toBe("13051234567");
  });

  it("número de outro país, com código e sem +, fica como está", () => {
    expect(normalizeWhatsapp("57 300 123 4567", "MX")).toBe("573001234567");
    expect(normalizeWhatsapp("55 61 99999 8888", "ES")).toBe("5561999998888");
    expect(normalizeWhatsapp("52 55 1234 5678", "PT")).toBe("525512345678");
  });

  it("normalizePhone usa o Brasil por padrão", () => {
    expect(normalizePhone("(61) 99999-8888")).toBe("5561999998888");
  });
});

describe("telefone válido por país", () => {
  it("Brasil: de 10 a 13 dígitos, como sempre", () => {
    expect(isValidPhone("(61) 99999-8888", "BR")).toBe(true);
    expect(isValidPhone("9999-8888", "BR")).toBe(false);
    expect(isValidPhone("+351 912 345 678", "BR")).toBe(true);
  });

  it("número local do país da clínica", () => {
    expect(isValidPhone("612 34 56 78", "ES")).toBe(true);
    expect(isValidPhone("912 345 678", "PT")).toBe(true);
    expect(isValidPhone("9 1234 5678", "CL")).toBe(true);
    expect(isValidPhone("55 1234 5678", "MX")).toBe(true);
    expect(isValidPhone("300 123 4567", "CO")).toBe(true);
    expect(isValidPhone("11 15 1234-5678", "AR")).toBe(true);
  });

  it("curto demais, ou com o código do país e dígitos faltando", () => {
    expect(isValidPhone("55 1234 567", "MX")).toBe(false);
    expect(isValidPhone("52 55 1234 567", "MX")).toBe(false);
    expect(isValidPhone("612 345", "ES")).toBe(false);
    expect(isValidPhone("+52 55", "MX")).toBe(false);
    expect(isValidPhone("", "MX")).toBe(false);
  });

  it("número de outro país com código", () => {
    expect(isValidPhone("55 61 99999 8888", "MX")).toBe(true);
    expect(isValidPhone("+55 61 99999-8888", "ES")).toBe(true);
  });

  it("formulário do funil aceita o celular de 9 dígitos da Espanha", () => {
    const tel: FormField = { name: "phone", label: "WhatsApp", type: "tel", required: true };
    expect(fieldError(tel, "612 34 56 78", "ES")).toBeNull();
    expect(fieldError(tel, "612 34 56 78")).not.toBeNull();
    expect(fieldError(tel, "55 1234 5678", "MX")).toBeNull();
  });

  it("agendamento online e ficha aceitam de 8 a 15 dígitos (o país decide no formulário e na ação)", () => {
    const id = "6f1c2c1e-8b1a-4c3e-9d2a-1b2c3d4e5f60";
    const booking = (phone: string) => bookingCreateSchema.safeParse({ flow_id: id, step_id: "s", date: "2026-01-01", time: "08:30", booking_ref: id, name: "Ana", phone }).success;
    expect(booking("612 34 56 78")).toBe(true);
    expect(booking("+351 912 345 678")).toBe(true);
    expect(booking("1234567")).toBe(false);
    expect(booking("1234567890123456")).toBe(false);
    expect(patientSchema.safeParse({ name: "Ana Souza", phone: "912 345 678" }).success).toBe(true);
    expect(patientSchema.safeParse({ name: "Ana Souza", phone: "123" }).success).toBe(false);
  });

  it("nome do país na língua da tela", () => {
    expect(countryLabel("MX", "pt")).toBe("México (+52)");
    expect(countryLabel("ES", "en")).toBe("Spain (+34)");
    expect(countryLabel("US", "es")).toBe("Estados Unidos (+1)");
  });
});
