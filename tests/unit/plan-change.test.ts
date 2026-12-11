import { beforeEach, describe, expect, it, vi } from "vitest";
import { appDicts } from "@/lib/i18n/app";

// Troca de plano com a Stripe de mentira: confere o que é pedido a ela.
const h = vi.hoisted(() => ({
  billing: null as Record<string, unknown> | null,
  sub: null as Record<string, unknown> | null,
  country: null as string | null,
  customer: {} as Record<string, unknown>,
  stripe: {
    prices: { list: vi.fn() },
    subscriptions: { retrieve: vi.fn() },
    customers: { retrieve: vi.fn() },
    invoices: { createPreview: vi.fn() },
    checkout: { sessions: { create: vi.fn() } },
    billingPortal: { configurations: { list: vi.fn() }, sessions: { create: vi.fn() } },
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: (f: unknown) => f }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(h.country ? { "x-vercel-ip-country": h.country } : {}),
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("@/lib/i18n/server", () => ({ getLocale: async () => "pt", getAppDict: async () => appDicts.pt }));
vi.mock("@/lib/stripe", () => ({ isStripeConfigured: true, getStripe: () => h.stripe }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { email: "dono@clinica.test" } } }) } }) }));
vi.mock("@/lib/data/org", () => ({ getCurrentOrg: async () => ({ id: "org_1" }) }));
vi.mock("@/lib/data/billing", () => ({ getBillingState: async () => ({ enabled: true, hasAccess: true, billing: h.billing, plan: null }) }));
vi.mock("@/lib/site-url", () => ({ siteUrl: () => "https://cliva.me" }));

import { openBillingPortal, previewPlanChange, startCheckout, startPlanChange } from "@/lib/actions/billing";

const t = appDicts.pt.billing;
const subscription = (over: Record<string, unknown> = {}) => ({
  id: "sub_1", status: "active", currency: "brl", trial_end: null, cancel_at_period_end: false, cancel_at: null,
  metadata: { plan: "inicial" },
  items: { data: [{ id: "si_1", current_period_end: 1_800_000_000, price: { lookup_key: "cliva_inicial_mensal", unit_amount: 4990, metadata: {} } }] },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.country = null;
  h.customer = { currency: null };
  h.billing = { stripe_subscription_id: "sub_1", stripe_customer_id: "cus_1", manual: false, trial_used: true };
  h.sub = subscription();
  h.stripe.subscriptions.retrieve.mockImplementation(async () => h.sub);
  h.stripe.customers.retrieve.mockImplementation(async () => h.customer);
  // O id do preço devolvido é o próprio apelido pedido.
  h.stripe.prices.list.mockImplementation(async ({ lookup_keys }: { lookup_keys: string[] }) => ({ data: [{ id: `price:${lookup_keys[0]}` }] }));
  h.stripe.invoices.createPreview.mockResolvedValue({
    amount_due: 3205,
    lines: { data: [{ amount: -2495, parent: { subscription_item_details: { proration: true } } }, { amount: 5700, parent: { subscription_item_details: { proration: true } } }] },
  });
  h.stripe.billingPortal.configurations.list.mockResolvedValue({
    data: [
      { id: "outro_app", metadata: { app: "outro" } },
      ...["brl", "usd", "eur"].map((currency) => ({ id: `portal_${currency}`, metadata: { app: "cliva", currency } })),
    ],
  });
  h.stripe.billingPortal.sessions.create.mockResolvedValue({ url: "https://stripe.test/portal" });
  h.stripe.checkout.sessions.create.mockResolvedValue({ url: "https://stripe.test/checkout" });
});

describe("upgrade", () => {
  it("mostra a conta com o desconto do que já foi pago", async () => {
    const r = await previewPlanChange("pro");
    expect(r).toMatchObject({ ok: true, currency: "brl", priceCents: 11400, trialing: false, summary: { chargeCents: 5700, creditCents: 2495, dueCents: 3205 } });
    expect(h.stripe.invoices.createPreview).toHaveBeenCalledWith(expect.objectContaining({
      subscription: "sub_1",
      subscription_details: { items: [{ id: "si_1", price: "price:cliva_pro_mensal" }], proration_behavior: "always_invoice" },
    }));
  });

  it("leva para a confirmação da Stripe com a assinatura, o preço e o portal certos", async () => {
    expect(await startPlanChange("pro")).toEqual({ ok: true, url: "https://stripe.test/portal" });
    expect(h.stripe.billingPortal.sessions.create).toHaveBeenCalledWith(expect.objectContaining({
      customer: "cus_1",
      configuration: "portal_brl",
      locale: "pt-BR",
      flow_data: expect.objectContaining({
        type: "subscription_update_confirm",
        subscription_update_confirm: { subscription: "sub_1", items: [{ id: "si_1", price: "price:cliva_pro_mensal", quantity: 1 }] },
      }),
    }));
  });

  it("assinatura em euro sobe em euro, mesmo com a pessoa acessando do Brasil", async () => {
    h.country = "BR";
    h.sub = subscription({ currency: "eur" });
    expect(await previewPlanChange("elite")).toMatchObject({ currency: "eur", priceCents: 14900 });
    await startPlanChange("elite");
    const call = h.stripe.billingPortal.sessions.create.mock.calls[0][0];
    expect(call.configuration).toBe("portal_eur");
    expect(call.flow_data.subscription_update_confirm.items[0].price).toBe("price:cliva_elite_mensal_eur");
  });

  it("no teste grátis não cobra nada e mostra quando começa", async () => {
    h.sub = subscription({ status: "trialing", trial_end: 1_799_000_000 });
    expect(await previewPlanChange("pro")).toMatchObject({ ok: true, trialing: true, summary: { dueCents: 0 }, nextChargeAt: new Date(1_799_000_000_000).toISOString() });
    expect(h.stripe.invoices.createPreview).not.toHaveBeenCalled();
  });

  it("se a Stripe não calcular a prévia, ainda dá para seguir", async () => {
    h.stripe.invoices.createPreview.mockRejectedValue(new Error("fora do ar"));
    expect(await previewPlanChange("pro")).toMatchObject({ ok: true, summary: null });
  });

  it.each([
    ["pagamento pendente", { status: "past_due" }, t.change.pastDue],
    ["cancelamento marcado", { cancel_at_period_end: true }, t.change.canceling],
    ["assinatura encerrada", { status: "canceled" }, t.errors.noSubscription],
  ])("não troca com %s", async (_, over, error) => {
    h.sub = subscription(over);
    expect(await startPlanChange("pro")).toEqual({ ok: false, error });
    expect(h.stripe.billingPortal.sessions.create).not.toHaveBeenCalled();
  });

  it("não vende plano fora de linha, nem mexe em conta liberada pelo admin", async () => {
    expect((await startPlanChange("essencial")).ok).toBe(false);
    h.billing = { ...h.billing, manual: true };
    expect((await startPlanChange("pro")).ok).toBe(false);
    expect(h.stripe.billingPortal.sessions.create).not.toHaveBeenCalled();
  });
});

describe("assinatura nova", () => {
  beforeEach(() => { h.billing = null; });

  it.each([["BR", "cliva_pro_mensal"], ["MX", "cliva_pro_mensal_usd"], ["ES", "cliva_pro_mensal_eur"], [null, "cliva_pro_mensal"]])(
    "acesso de %s cobra pelo preço %s", async (country, lookup) => {
      h.country = country;
      expect((await startCheckout("pro")).ok).toBe(true);
      const call = h.stripe.checkout.sessions.create.mock.calls[0][0];
      expect(call.line_items).toEqual([{ price: `price:${lookup}`, quantity: 1 }]);
      expect(call.subscription_data.trial_period_days).toBe(7);
    });

  it("quem já comprou em dólar volta em dólar", async () => {
    h.country = "BR";
    h.customer = { currency: "usd" };
    h.billing = { stripe_customer_id: "cus_1", trial_used: true };
    await startCheckout("inicial");
    const call = h.stripe.checkout.sessions.create.mock.calls[0][0];
    expect(call.line_items[0].price).toBe("price:cliva_inicial_mensal_usd");
    expect(call.subscription_data.trial_period_days).toBeUndefined();
  });

  it("preço que ainda não existe na Stripe dá aviso claro", async () => {
    h.stripe.prices.list.mockResolvedValue({ data: [] });
    expect(await startCheckout("pro")).toEqual({ ok: false, error: t.errors.priceMissing });
  });
});

it("portal abre na moeda do cliente e, sem portal por moeda, usa o antigo da Cliva", async () => {
  h.customer = { currency: "usd" };
  await openBillingPortal();
  expect(h.stripe.billingPortal.sessions.create.mock.calls[0][0].configuration).toBe("portal_usd");
  h.stripe.billingPortal.configurations.list.mockResolvedValue({ data: [{ id: "outro_app", metadata: { app: "outro" } }, { id: "antigo", metadata: { app: "cliva" } }] });
  await openBillingPortal();
  expect(h.stripe.billingPortal.sessions.create.mock.calls[1][0].configuration).toBe("antigo");
});
