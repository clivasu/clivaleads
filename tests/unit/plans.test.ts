import { describe, expect, it } from "vitest";
import { ALL_PLANS, PLANS, comparePlans, getOffer, getPlan, getPlanByLookupKey, planFromPrice, planLookupKey, planPrice } from "@/lib/plans";
import { CURRENCIES, currencyForCountry, currencyForLocale, formatMoney, toBrlCents } from "@/lib/currency";
import { decideBillingUpdate } from "@/lib/billing/sync";
import { summarizePlanChange } from "@/lib/billing/plan-change";
import * as stripePlans from "@/scripts/stripe-plans.mjs";

describe("planos e preços por moeda", () => {
  it("o script da Stripe e o site usam os mesmos preços e apelidos", () => {
    const rows = stripePlans.PLANS as { key: string; prices: Record<string, number>; lookup: string }[];
    expect(rows.map((p) => p.key)).toEqual(PLANS.map((p) => p.key));
    for (const row of rows) {
      const plan = getOffer(row.key)!;
      expect(row.prices).toEqual(plan.prices);
      for (const c of CURRENCIES) expect(stripePlans.lookupKey(row, c)).toBe(planLookupKey(plan, c));
    }
  });

  it("todo plano à venda tem preço nas três moedas, e quanto maior o plano, maior o preço", () => {
    for (const c of CURRENCIES) {
      const list = PLANS.map((p) => p.prices[c]);
      expect(list.every((v) => typeof v === "number" && v > 0)).toBe(true);
      expect([...list].sort((a, b) => a! - b!)).toEqual(list);
    }
    expect(PLANS.map((p) => planPrice(p, "brl"))).toEqual([4990, 11400, 29700]);
    for (const p of ALL_PLANS) expect(p.priceCents).toBe(p.prices.brl);
  });

  it("o Essencial saiu de venda, mas quem assinou continua com ele", () => {
    expect(getOffer("essencial")).toBeUndefined();
    expect(getPlan("essencial")?.funnels).toBe(2);
    expect(getPlanByLookupKey("cliva_essencial_mensal")?.key).toBe("essencial");
  });

  it("reconhece o plano pelo apelido do preço em qualquer moeda", () => {
    expect(getPlanByLookupKey("cliva_pro_mensal")?.key).toBe("pro");
    expect(getPlanByLookupKey("cliva_pro_mensal_usd")?.key).toBe("pro");
    expect(getPlanByLookupKey("cliva_elite_mensal_eur")?.key).toBe("elite");
    expect(getPlanByLookupKey("cliva_pro_mensal_gbp")).toBeUndefined();
    expect(getPlanByLookupKey(null)).toBeUndefined();
  });

  it("preço antigo, sem apelido: vale a etiqueta do preço, não a da contratação", () => {
    // Assinou o Inicial, subiu para o Pro pelo portal e depois o preço do Pro mudou.
    expect(planFromPrice({ lookup_key: null, metadata: { cliva_plan: "pro" } }, "inicial")?.key).toBe("pro");
    const d = decideBillingUpdate("org", {
      id: "sub", status: "active", customerId: "cus", priceLookupKey: null, pricePlan: "pro", metadataPlan: "inicial",
    }, null);
    expect(d.action === "upsert" && d.row.plan).toBe("pro");
    // Sem etiqueta nenhuma no preço, ainda vale a da assinatura.
    expect(planFromPrice({ lookup_key: null, metadata: {} }, "elite")?.key).toBe("elite");
  });

  it("compara os planos para saber se é upgrade", () => {
    expect(comparePlans("inicial", "pro")).toBe(1);
    expect(comparePlans("essencial", "pro")).toBe(1);
    expect(comparePlans("elite", "pro")).toBe(-1);
    expect(comparePlans("pro", "pro")).toBe(0);
  });
});

describe("moeda de cada país", () => {
  it("Brasil em real, Europa em euro, resto em dólar", () => {
    expect(currencyForCountry("BR")).toBe("brl");
    for (const c of ["PT", "ES", "FR", "DE", "IE", "GB", "CH"]) expect(currencyForCountry(c), c).toBe("eur");
    for (const c of ["US", "MX", "AR", "CL", "CO", "AO", "JP"]) expect(currencyForCountry(c), c).toBe("usd");
  });
  it("país desconhecido não define moeda; a língua serve de reserva", () => {
    for (const c of [null, undefined, "", "XX", "T1", "br"]) expect(currencyForCountry(c)).toBeNull();
    expect([currencyForLocale("pt"), currencyForLocale("en"), currencyForLocale("es")]).toEqual(["brl", "usd", "usd"]);
  });
  it("escreve o valor como cada língua escreve", () => {
    expect(formatMoney(4990, "brl", "pt")).toBe("R$ 49,90");
    expect(formatMoney(2400, "usd", "en")).toBe("$24");
    expect(formatMoney(2400, "usd", "es")).toBe("US$ 24");
    expect(formatMoney(2900, "eur", "pt")).toBe("€ 29");
    expect(formatMoney(123456, "usd", "es")).toBe("US$ 1,234.56");
  });
  it("soma no painel do admin em reais", () => {
    expect(toBrlCents(11400, "brl")).toBe(11400);
    expect(toBrlCents(2400, "usd")).toBeGreaterThan(2400 * 4);
    expect(toBrlCents(500, null)).toBe(500);
  });
});

describe("troca de plano: quanto sai hoje", () => {
  const line = (amount: number, proration = true) => ({ amount, parent: { subscription_item_details: { proration } } });

  it("upgrade no meio do mês cobra só a diferença dos dias que faltam", () => {
    // Inicial (R$ 49,90) para o Pro (R$ 114) na metade do mês.
    expect(summarizePlanChange({ amount_due: 3205, lines: { data: [line(-2495), line(5700)] } }))
      .toEqual({ chargeCents: 5700, creditCents: 2495, adjustCents: 0, dueCents: 3205 });
  });
  it("cupom aparece como ajuste e a conta fecha", () => {
    const s = summarizePlanChange({ amount_due: 2885, lines: { data: [line(-2495), line(5700)] } });
    expect(s.chargeCents - s.creditCents + s.adjustCents).toBe(s.dueCents);
    expect(s.adjustCents).toBe(-320);
  });
  it("plano menor não cobra nada hoje", () => {
    expect(summarizePlanChange({ amount_due: 0, lines: { data: [line(-5700), line(2495)] } }))
      .toEqual({ chargeCents: 2495, creditCents: 5700, adjustCents: 0, dueCents: 0 });
  });
  it("se a prévia trouxer a próxima mensalidade junto, ela não entra no valor de hoje", () => {
    expect(summarizePlanChange({ amount_due: 14605, lines: { data: [line(-2495), line(5700), line(11400, false)] } }).dueCents).toBe(3205);
  });
});
