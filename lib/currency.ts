import { LOCALE_TAG, type Locale } from "@/lib/i18n/config";

// Moeda de cada cliente: real no Brasil, euro na Europa e dólar no resto do
// mundo. Quem decide é o país de acesso; a língua só serve de reserva.

export const CURRENCIES = ["brl", "usd", "eur"] as const;
export type Currency = (typeof CURRENCIES)[number];

// Cookie com a moeda do visitante (o proxy grava pelo país de acesso).
export const CURRENCY_COOKIE = "cliva_moeda";

export function isCurrency(v: unknown): v is Currency {
  return typeof v === "string" && (CURRENCIES as readonly string[]).includes(v);
}

// União Europeia, vizinhos que pagam em euro e territórios franceses.
const EURO_COUNTRIES = new Set(
  ("AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK " +
    "AD MC SM VA ME XK IS LI NO CH GB GI IM JE GG GP MQ GF RE YT").split(" "),
);

// null = país desconhecido (robô, rede anônima, ambiente local).
export function currencyForCountry(country?: string | null): Currency | null {
  if (!country || !/^[A-Z]{2}$/.test(country) || country === "XX") return null;
  if (country === "BR") return "brl";
  return EURO_COUNTRIES.has(country) ? "eur" : "usd";
}

export function currencyForLocale(locale: Locale): Currency {
  return locale === "pt" ? "brl" : "usd";
}

export function currencySymbol(currency: Currency, locale: Locale): string {
  if (currency === "brl") return "R$";
  if (currency === "eur") return "€";
  return locale === "en" ? "$" : "US$";
}

// "49,90" em português, "49.90" em inglês e espanhol. Sem centavos quando é redondo.
export function formatAmount(cents: number, locale: Locale, alwaysCents = false): string {
  const digits = alwaysCents || cents % 100 ? 2 : 0;
  return (cents / 100).toLocaleString(LOCALE_TAG[locale], { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

// "R$ 49,90", "US$ 24", "$24", "€ 29".
export function formatMoney(cents: number, currency: Currency, locale: Locale, alwaysCents = false): string {
  return `${currencySymbol(currency, locale)}${locale === "en" && currency !== "brl" ? "" : " "}${formatAmount(cents, locale, alwaysCents)}`;
}

// Câmbio de referência (10/12/2026) para somar tudo em reais no painel do
// admin geral. É uma aproximação: o valor exato é o que a Stripe deposita.
const FX_TO_BRL: Record<Currency, number> = { brl: 1, usd: 5.78, eur: 6.22 };

export function toBrlCents(cents: number, currency?: string | null): number {
  return isCurrency(currency) ? Math.round(cents * FX_TO_BRL[currency]) : cents;
}
