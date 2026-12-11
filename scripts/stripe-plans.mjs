// Planos e preços que existem na Stripe. Os mesmos valores estão em
// lib/plans.ts; tests/unit/plans.test.ts confere se os dois batem.
// Valores em centavos, por mês.

export const CURRENCIES = ["brl", "usd", "eur"];

export const PLANS = [
  { key: "inicial", name: "Cliva Inicial", prices: { brl: 4990, usd: 2400, eur: 2900 }, lookup: "cliva_inicial_mensal", desc: "1 funil publicado e até 1 mil leads por mês." },
  { key: "pro", name: "Cliva Pro", prices: { brl: 11400, usd: 5900, eur: 6900 }, lookup: "cliva_pro_mensal", desc: "Até 5 funis, 10 mil leads por mês e webhook/CRM." },
  { key: "elite", name: "Cliva Elite", prices: { brl: 29700, usd: 11900, eur: 14900 }, lookup: "cliva_elite_mensal", desc: "Até 10 funis, 25 mil leads por mês, webhook/CRM e equipe." },
];

// O plano Essencial (R$ 89,90) saiu de venda. O preço dele continua ativo na
// Stripe só para quem já assinava.

export const lookupKey = (plan, currency) => (currency === "brl" ? plan.lookup : `${plan.lookup}_${currency}`);
