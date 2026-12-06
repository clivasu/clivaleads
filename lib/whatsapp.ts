import type { ContactInfo, LeadAnswer } from "@/lib/types";
import { DEFAULT_COUNTRY, normalizePhone, type CountryCode } from "@/lib/phone";

// Dígitos do número para o wa.me. country é o país da clínica (organizations.country):
// o número digitado sem código ganha o código desse país. Sem país, Brasil.
export function normalizeWhatsapp(raw: string | null | undefined, country?: CountryCode | null): string {
  return normalizePhone(raw, country ?? DEFAULT_COUNTRY);
}

// Builds a natural, human-sounding WhatsApp message from the lead's answers.
export function buildLeadMessage(
  procedure: string | null | undefined,
  answers: LeadAnswer[],
  finalMessage?: string | null,
  contact?: ContactInfo,
): string {
  const parts: string[] = [];
  const proc = procedure ? procedure : "o procedimento";
  const greeting = contact?.name
    ? `Olá! Meu nome é ${contact.name}, vim pelo site e tenho interesse em ${proc}.`
    : `Olá! Vim pelo site e tenho interesse em ${proc}.`;
  parts.push(greeting);

  const fragments = answers
    .map((a) => a.phrase?.trim())
    .filter((f): f is string => Boolean(f));

  if (fragments.length > 0) {
    parts.push(fragments.join(" "));
  }

  if (finalMessage && finalMessage.trim()) {
    parts.push(finalMessage.trim());
  }

  return parts.join(" ");
}

export function buildWhatsappUrl(number: string, message?: string | null, country?: CountryCode | null): string {
  const digits = normalizeWhatsapp(number, country);
  return message == null ? `https://wa.me/${digits}` : `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
