import type { ContactInfo, LeadAnswer } from "@/lib/types";
import { RUNNER, type RunnerDict } from "@/lib/i18n/runner";
import { fmt } from "@/lib/i18n/config";

// Normalizes a Brazilian phone into wa.me digits (adds country code 55 when
// a bare DDD+number is given).
export function normalizeWhatsapp(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  // 55 também é DDD (RS): só é código do país quando sobram DDD + número.
  if (digits.startsWith("55") && digits.length >= 12) return digits;
  if (digits.length <= 11) return `55${digits}`;
  return digits;
}

// Builds a natural, human-sounding WhatsApp message from the lead's answers.
// A saudação sai na língua do funil (padrão: português).
export function buildLeadMessage(
  procedure: string | null | undefined,
  answers: LeadAnswer[],
  finalMessage?: string | null,
  contact?: ContactInfo,
  m: RunnerDict["wa"] = RUNNER.pt.wa,
): string {
  const parts: string[] = [];
  const proc = procedure ? procedure : m.theProc;
  const greeting = contact?.name
    ? fmt(m.greetName, { name: contact.name, proc })
    : fmt(m.greet, { proc });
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

export function buildWhatsappUrl(number: string, message: string): string {
  const digits = normalizeWhatsapp(number);
  const text = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${text}`;
}
