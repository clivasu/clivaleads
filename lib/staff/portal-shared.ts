import type { ScheduleData } from "@/lib/data/schedule";
import type { LeadStatus } from "@/lib/types";
import type { CountryCode } from "@/lib/phone";

// Tipos e períodos da área da equipe (usados no servidor e na tela).
export type StaffRole = "secretary" | "professional";
export interface StaffPublic {
  name: string;
  role: StaffRole;
  orgName: string;
  orgLogo: string | null;
  professionalName: string | null;
  country?: CountryCode; // país da clínica, para o link do WhatsApp
}

export interface PortalLead {
  id: string; name: string; phone: string; procedure: string | null; score: number; status: LeadStatus;
  whatsapp: boolean; createdAt: string; flowName: string | null; source: string | null;
}
export interface PortalStep { index: number; label: string; views: number; completions: number }
export interface PortalFlow {
  id: string; name: string; procedure: string | null; published: boolean;
  visits: number; starts: number; completions: number; exits: number; whatsapp: number; leads: number; scheduled: number;
  steps: PortalStep[];
}
export interface PortalBooked { who: string; kind: "human" | "ai" | "funnel" | "none"; total: number }
export interface PortalFunnels { days: number; flows: PortalFlow[]; booked: PortalBooked[] }

export interface PortalData {
  token: string;
  demo: boolean;
  me: StaffPublic;
  schedule: ScheduleData;
  leads: PortalLead[];
  funnels: PortalFunnels | null;
}

export const PERIODS = [7, 30, 90] as const;
export const periodDays = (raw: unknown) => (PERIODS as readonly number[]).includes(Number(raw)) ? Number(raw) : 30;


// Primeiro nome para saudação; mantém o título ("Dra. Sofia" em vez de "Dra.").
export function callName(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length > 1 && /^(dr|dra|prof|profa)\.?$/i.test(parts[0])) return `${parts[0]} ${parts[1]}`;
  return parts[0] ?? "";
}
