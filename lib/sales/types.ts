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
  professionalId?: string | null; // médico responsável (0022)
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
  sellerId?: string | null; // quem ofereceu (0022)
}

export interface SalesAppt {
  id: string;
  patientId: string | null;
  patientName: string;
  procedure: string;
  at: string; // ISO do início
  end?: string; // ISO do fim
  status: string;
  professionalId?: string | null;
  bookedBy?: string | null;  // quem marcou o horário (0022)
  createdAt?: string;        // quando foi marcado
  isReturn?: boolean;        // retorno ou sessão de pacote (não é venda nova)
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
  rule: RuleKey | "ia"; // "ia": follow-up da IA do WhatsApp na conversa (0026)
  at: string; // ISO
  sellerId?: string | null; // quem enviou (0022)
}

// Equipe de vendas (0022): secretárias e a IA do WhatsApp.
export interface SalesSeller {
  id: string;
  name: string;
  kind: "human" | "ai";
  role: string;
  commissionPct: number; // % sobre o que vendeu
  monthlyCost: number;   // salário ou mensalidade da IA
  color: string;
  active: boolean;
}

export interface SalesPro { id: string; name: string }

// Meta de faturamento mensal: chegar a `target` por mês até `month` (AAAA-MM-01).
export interface SalesGoal { target: number; month: string }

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
  teamReady?: boolean;  // migration 0022 aplicada (equipe, meta, médico do funil)
  team?: SalesSeller[];
  pros?: SalesPro[];     // profissionais da Agenda
  goal?: SalesGoal | null;
  ai?: SalesAi | null;   // IA do WhatsApp (plano Elite)
}

// IA do WhatsApp no ecossistema: só aparece para quem tem o WhatsApp com IA (Elite).
export interface SalesAi {
  on: boolean;
  leads: string[]; // ISO de cada conversa nova que chegou pelo WhatsApp
  help: string[];  // ISO de cada vez que a IA chamou a equipe
  convs?: AiConv[]; // conversas da IA (0028), sem as mensagens
}

// Uma conversa da IA no WhatsApp. "open" = ainda conversando agora.
export type AiOutcome = "open" | "closed" | "lost" | "team";
export interface AiConv {
  id: string;
  patientId: string | null;
  patientName: string;
  channel: string | null;   // de onde veio: Instagram, Facebook, indicação...
  funnelId: string | null;
  kind: "full" | "single" | "bridge" | null; // funil completo, só a entrada, ponte para outro funil
  outcome: AiOutcome;
  deal: string | null;      // o que fechou
  value: number;
  start: string;            // ISO
  end: string | null;       // ISO do fechamento (null enquanto conversa)
  messages?: AiMsg[];       // só no exemplo; no banco vêm quando a conversa é aberta
}
export interface AiMsg { f: "ia" | "p"; t: string; x: string }
