import type { Locale } from "@/lib/i18n/config";

// Telefones fora do Brasil. Cada clínica tem um país padrão (organizations.country):
// o número digitado sem código do país ganha o código desse país. Número que
// começa com "+" já vem com o código e fica como está.

export const COUNTRY_CODES = ["BR", "MX", "CO", "AR", "CL", "ES", "PT", "US"] as const;
export type CountryCode = (typeof COUNTRY_CODES)[number];
export const DEFAULT_COUNTRY: CountryCode = "BR";

interface CountryRule {
  dial: string;          // código do país, sem "+"
  nsn: number[];         // quantos dígitos tem o número nacional (sem código e sem prefixo)
  trunk?: string[];      // prefixos de ligação nacional que caem fora (ex.: 044 no México antigo)
  intl?: RegExp;         // prefixo de ligação internacional (ex.: 00 na Espanha)
  example: string;       // celular de exemplo, como se escreve no país
  name: Record<Locale, string>;
}

export const COUNTRIES: Record<CountryCode, CountryRule> = {
  BR: { dial: "55", nsn: [10, 11], example: "(61) 99999-8888", name: { pt: "Brasil", en: "Brazil", es: "Brasil" } },
  MX: { dial: "52", nsn: [10], trunk: ["044", "045", "01"], intl: /^00/, example: "55 1234 5678", name: { pt: "México", en: "Mexico", es: "México" } },
  // Colômbia: 00 + operadora (5, 7 ou 9) + código do país.
  CO: { dial: "57", nsn: [10], intl: /^00[579]/, example: "300 123 4567", name: { pt: "Colômbia", en: "Colombia", es: "Colombia" } },
  AR: { dial: "54", nsn: [10], trunk: ["0"], intl: /^00/, example: "11 1234-5678", name: { pt: "Argentina", en: "Argentina", es: "Argentina" } },
  CL: { dial: "56", nsn: [9], intl: /^00/, example: "9 1234 5678", name: { pt: "Chile", en: "Chile", es: "Chile" } },
  ES: { dial: "34", nsn: [9], intl: /^00/, example: "612 34 56 78", name: { pt: "Espanha", en: "Spain", es: "España" } },
  PT: { dial: "351", nsn: [9], intl: /^00/, example: "912 345 678", name: { pt: "Portugal", en: "Portugal", es: "Portugal" } },
  US: { dial: "1", nsn: [10], intl: /^011/, example: "(305) 123-4567", name: { pt: "Estados Unidos", en: "United States", es: "Estados Unidos" } },
};

export function isCountryCode(v: unknown): v is CountryCode {
  return typeof v === "string" && (COUNTRY_CODES as readonly string[]).includes(v);
}

// Valor do banco (ou ausente, antes da migration 0024) vira um país conhecido.
export function toCountry(v: unknown): CountryCode {
  const up = typeof v === "string" ? v.trim().toUpperCase() : v;
  return isCountryCode(up) ? up : DEFAULT_COUNTRY;
}

const onlyDigits = (s: string) => s.replace(/\D/g, "");
const hasPlus = (raw: string) => raw.trim().startsWith("+");

// Ajustes de formato do WhatsApp em números que já têm o código do país.
function fixInternational(d: string): string {
  // México: o "1" depois do 52 saiu de uso em 2019; o WhatsApp aceita 52 + 10 dígitos.
  if (/^521\d{10}$/.test(d)) return `52${d.slice(3)}`;
  // Argentina: celular no WhatsApp leva 9 depois do 54.
  if (/^54(?!9)\d{10}$/.test(d)) return `549${d.slice(2)}`;
  return d;
}

// Argentina: o celular se disca com 15 depois do código de área (2 a 4 dígitos).
// "11 15 1234-5678" vira "11 1234-5678".
function dropArgentine15(d: string): string {
  if (d.length !== 12) return d;
  for (const i of [2, 3, 4]) if (d.slice(i, i + 2) === "15") return d.slice(0, i) + d.slice(i + 2);
  return d;
}

// Dígitos para o wa.me. country é o país da clínica (padrão Brasil).
export function normalizePhone(raw: string | null | undefined, country: CountryCode = DEFAULT_COUNTRY): string {
  if (!raw) return "";
  const digits = onlyDigits(raw);
  if (!digits) return "";
  if (hasPlus(raw)) return fixInternational(digits);

  if (country === "BR") {
    // Regra de sempre do Brasil. 55 também é DDD (RS): só é código do país quando sobram DDD + número.
    if (digits.startsWith("55") && digits.length >= 12) return digits;
    if (digits.length <= 11) return `55${digits}`;
    return fixInternational(digits);
  }

  const c = COUNTRIES[country];
  const intl = c.intl?.exec(digits);
  if (intl) return fixInternational(digits.slice(intl[0].length));

  let d = digits;
  if (country === "AR") {
    if (d.startsWith("0")) d = d.slice(1);
    d = dropArgentine15(d);
  }
  if (c.nsn.includes(d.length)) return fixInternational(c.dial + d);
  if (d.startsWith(c.dial) && c.nsn.includes(d.length - c.dial.length)) return fixInternational(d);
  for (const p of c.trunk ?? []) {
    if (d.startsWith(p) && c.nsn.includes(d.length - p.length)) return fixInternational(c.dial + d.slice(p.length));
  }
  // Não é do país da clínica: provavelmente já veio com o código de outro país.
  return fixInternational(d);
}

// O número dá para abrir no WhatsApp? Usado nos formulários (funil, agenda, fichas).
// No Brasil continua a regra de sempre: de 10 a 13 dígitos.
export function isValidPhone(raw: string | null | undefined, country: CountryCode = DEFAULT_COUNTRY): boolean {
  const s = (raw ?? "").trim();
  const digits = onlyDigits(s);
  if (!digits) return false;
  if (hasPlus(s)) return digits.length >= 8 && digits.length <= 15;
  if (country === "BR") return digits.length >= 10 && digits.length <= 13;

  const n = normalizePhone(s, country);
  const c = COUNTRIES[country];
  if (n.startsWith(c.dial)) {
    const rest = n.slice(c.dial.length);
    return country === "AR" ? /^9\d{10}$/.test(rest) : c.nsn.includes(rest.length);
  }
  // Número de outro país, digitado com o código mas sem "+".
  return n.length >= 10 && n.length <= 15;
}

// Exemplo de celular do país, para placeholder dos campos.
export const phoneExample = (country: CountryCode = DEFAULT_COUNTRY) => COUNTRIES[country].example;

// "México (+52)" na língua da tela.
export const countryLabel = (country: CountryCode, locale: Locale) => `${COUNTRIES[country].name[locale]} (+${COUNTRIES[country].dial})`;
