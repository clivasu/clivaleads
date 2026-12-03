// Ecossistema de funis comerciais (migration 0021): formato usado pelas telas.

export type StepKind = "entry" | "up" | "ds1" | "ds2";
export type OfferKind = "up" | "ds1" | "ds2";
export type RuleKey = "posfu" | "reheat" | "ret" | "bridge" | "plan" | "indic" | "resgate" | "falta";

export const STEP_KINDS: StepKind[] = ["entry", "up", "ds1", "ds2"];
export const OFFER_KINDS: OfferKind[] = ["up", "ds1", "ds2"];
export const RULE_KEYS: RuleKey[] = ["posfu", "reheat", "ret", "bridge", "plan", "indic", "resgate", "falta"];

export interface SalesStep {
  kind: StepKind;
  procedure: string;
  price: number;
  cost: number;
  minutes: number;
}

export interface SalesFunnel {
  id: string;
  name: string;
  code: string;        // 2 a 4 letras maiúsculas (pulseira: PEL·U)
  color: string;       // #rrggbb
  returnDays: number;  // convite de retorno depois de N dias sem visita
  bridgeTo: string | null;
  position: number;
  active: boolean;
  steps: SalesStep[];  // entrada e upsell obrigatórios; downsells opcionais
}

export interface SalesOffer {
  id: string;
  funnelId: string;
  kind: OfferKind;
  appointmentId: string | null;
  patientId: string | null;
  patientName: string;
  accepted: boolean;
  price: number;
  cost: number;
  minutes: number;
  reason: string | null;
  via: "agenda" | "followup" | "return";
  at: string; // ISO
}

export interface SalesAppt {
  id: string;
  patientId: string | null;
  patientName: string;
  procedure: string;
  at: string; // ISO do início
  status: string;
}

export interface SalesPatient {
  id: string;
  name: string;
  phone: string;
  source: string;
  createdAt: string;
}

export interface PlanConfig {
  name: string;
  price: number;
  cost: number;
  minutes: number;
  enabled: boolean;
}

export interface PlanMember {
  id: string;
  patientId: string;
  fromFunnelId: string | null;
  price: number;
  startedAt: string; // AAAA-MM-DD
  endedAt: string | null;
}

export interface RuleConfig {
  rule: RuleKey;
  enabled: boolean;
  waitDays: number;
  message: string;
}

export interface FollowupLog {
  id: string;
  patientId: string | null;
  patientName: string;
  rule: RuleKey;
  at: string; // ISO
}

export interface SalesData {
  available: boolean; // false = migration 0021 ainda não aplicada
  demo: boolean;
  canEdit: boolean;   // dono/admin alteram funis, regras e plano
  orgName: string;
  now: string;        // ISO do momento da leitura
  funnels: SalesFunnel[];
  offers: SalesOffer[];
  appts: SalesAppt[];
  patients: SalesPatient[];
  plan: PlanConfig;
  members: PlanMember[];
  rules: RuleConfig[];
  followups: FollowupLog[];
  procedures: string[]; // nomes cadastrados na Agenda (sugestões do editor)
}
