// Catálogo de planos da Cliva. Usado na landing, na página de assinatura,
// nos limites do app e na criação dos preços na Stripe (via lookup_key).
// Os valores também estão em scripts/stripe-plans.mjs (que cria os preços na
// Stripe); um teste confere se os dois batem.

import { CURRENCIES, type Currency } from "@/lib/currency";

export type PlanKey = "inicial" | "essencial" | "pro" | "elite";

export interface Plan {
  key: PlanKey;
  name: string;
  priceCents: number;   // BRL, mensal
  prices: Partial<Record<Currency, number>>; // mensal, em centavos de cada moeda
  funnels: number;      // funis publicados ao mesmo tempo
  leadsPerMonth: number;
  webhook: boolean;
  staff: number | null; // acessos da área da equipe (recepção e profissionais); null = sem limite
  aiWhatsapp?: boolean; // atendente IA no WhatsApp (só Elite)
  highlight?: boolean;
  retired?: boolean;    // saiu de venda; continua valendo para quem já assinou
  lookupKey: string;    // preço em real na Stripe (as outras moedas ganham sufixo)
}

// Todos os planos, do menor para o maior, inclusive os que saíram de venda.
export const ALL_PLANS: Plan[] = [
  {
    key: "inicial", name: "Inicial", priceCents: 4990, lookupKey: "cliva_inicial_mensal",
    prices: { brl: 4990, usd: 2400, eur: 2900 },
    funnels: 1, leadsPerMonth: 1000, webhook: false, staff: 1,
  },
  {
    key: "essencial", name: "Essencial", priceCents: 8990, lookupKey: "cliva_essencial_mensal", retired: true,
    prices: { brl: 8990 },
    funnels: 2, leadsPerMonth: 5000, webhook: false, staff: 1,
  },
  {
    key: "pro", name: "Pro", priceCents: 11400, lookupKey: "cliva_pro_mensal", highlight: true,
    prices: { brl: 11400, usd: 5900, eur: 6900 },
    funnels: 5, leadsPerMonth: 10000, webhook: true, staff: 3,
  },
  {
    key: "elite", name: "Elite", priceCents: 29700, lookupKey: "cliva_elite_mensal",
    prices: { brl: 29700, usd: 11900, eur: 14900 },
    funnels: 10, leadsPerMonth: 25000, webhook: true, staff: null, aiWhatsapp: true,
  },
];

// Planos à venda.
export const PLANS: Plan[] = ALL_PLANS.filter((p) => !p.retired);

export const TRIAL_DAYS = 7;
export const COUPON_CODE = "CLIVA10";

export function getPlan(key?: string | null): Plan | undefined {
  return ALL_PLANS.find((p) => p.key === key);
}

// Plano que ainda pode ser comprado.
export function getOffer(key?: string | null): Plan | undefined {
  return PLANS.find((p) => p.key === key);
}

export function planPrice(plan: Plan, currency: Currency): number {
  return plan.prices[currency] ?? plan.priceCents;
}

// Apelido do preço na Stripe: "cliva_pro_mensal" em real, "cliva_pro_mensal_usd" em dólar.
export function planLookupKey(plan: Plan, currency: Currency): string {
  return currency === "brl" ? plan.lookupKey : `${plan.lookupKey}_${currency}`;
}

export function getPlanByLookupKey(lookupKey?: string | null): Plan | undefined {
  if (!lookupKey) return undefined;
  return ALL_PLANS.find((p) => CURRENCIES.some((c) => planLookupKey(p, c) === lookupKey));
}

// Descobre o plano de uma assinatura da Stripe. O apelido do preço vem antes;
// quando o preço muda, o antigo perde o apelido, e quem já assinava é
// reconhecido pela etiqueta gravada no próprio preço. A etiqueta da assinatura
// vem por último, porque fica parada no plano da contratação.
export function planFromPrice(
  price?: { lookup_key?: string | null; metadata?: Record<string, string> | null } | null,
  subscriptionPlan?: string | null,
): Plan | undefined {
  return getPlanByLookupKey(price?.lookup_key) ?? getPlan(price?.metadata?.cliva_plan) ?? getPlan(subscriptionPlan);
}

// -1 = plano menor, 0 = o mesmo, 1 = upgrade.
export function comparePlans(from: PlanKey, to: PlanKey): number {
  const rank = (k: PlanKey) => ALL_PLANS.findIndex((p) => p.key === k);
  return Math.sign(rank(to) - rank(from));
}
