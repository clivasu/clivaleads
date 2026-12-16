"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/data/org";
import { getBillingState } from "@/lib/data/billing";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { getOffer, planLookupKey, planPrice, TRIAL_DAYS } from "@/lib/plans";
import { billingCurrency, getSubscription, portalConfiguration } from "@/lib/billing/server";
import { summarizePlanChange, type PlanChangeSummary } from "@/lib/billing/plan-change";
import type { Currency } from "@/lib/currency";
import { getAppDict, getLocale } from "@/lib/i18n/server";
import type { Locale } from "@/lib/i18n/config";
import { siteUrl } from "@/lib/site-url";

export interface BillingResult {
  ok: boolean;
  url?: string;
  error?: string;
}

const STRIPE_LOCALE = { pt: "pt-BR", en: "en", es: "es-419" } as const satisfies Record<Locale, string>;

// Origem canônica (não confia no header Host).
async function origin(): Promise<string> {
  return siteUrl();
}

const logStripe = (where: string, e: unknown) => console.error(`[billing] ${where}`, e instanceof Error ? e.message : e);

async function findPriceId(lookupKey: string): Promise<string | null> {
  const prices = await getStripe().prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  return prices.data[0]?.id ?? null;
}

// Abre o checkout da Stripe para o plano escolhido (7 dias grátis na 1ª vez).
export async function startCheckout(planKey: string): Promise<BillingResult> {
  const [locale, { billing: b }] = await Promise.all([getLocale(), getAppDict()]);
  if (!isStripeConfigured) return { ok: false, error: b.errors.notConfigured };
  const plan = getOffer(planKey);
  if (!plan) return { ok: false, error: b.errors.invalidPlan };

  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: b.errors.login };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: b.errors.login };

  const { billing } = await getBillingState(org.id);
  const stripe = getStripe();
  const base = await origin();
  const giveTrial = !billing?.trial_used;

  try {
    const currency = await billingCurrency(billing);
    const price = await findPriceId(planLookupKey(plan, currency));
    if (!price) return { ok: false, error: b.errors.priceMissing };

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      allow_promotion_codes: true, // campo de cupom (ex.: CLIVA10)
      locale: STRIPE_LOCALE[locale],
      client_reference_id: org.id,
      ...(billing?.stripe_customer_id
        ? { customer: billing.stripe_customer_id }
        : { customer_email: user.email ?? undefined }),
      metadata: { org_id: org.id, plan: plan.key },
      subscription_data: {
        metadata: { org_id: org.id, plan: plan.key },
        ...(giveTrial ? { trial_period_days: TRIAL_DAYS } : {}),
      },
      // plano, valor e teste vão na volta só para o rastreamento do site contar a assinatura
      success_url: `${base}/dashboard?assinatura=ok&plano=${plan.key}&valor=${planPrice(plan, currency) / 100}&moeda=${currency}&teste=${giveTrial ? 1 : 0}&sid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/assinar?plano=${plan.key}`,
    });
    return { ok: true, url: session.url ?? undefined };
  } catch (e) {
    logStripe("checkout", e);
    return { ok: false, error: b.checkoutError };
  }
}

// Portal da Stripe: cartão, faturas ou cancelar.
export async function openBillingPortal(): Promise<BillingResult> {
  const [locale, { billing: b }] = await Promise.all([getLocale(), getAppDict()]);
  if (!isStripeConfigured) return { ok: false, error: b.errors.notConfigured };
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: b.errors.login };
  const { billing } = await getBillingState(org.id);
  if (!billing?.stripe_customer_id) return { ok: false, error: b.errors.noSubscription };

  const stripe = getStripe();
  try {
    const configuration = await portalConfiguration(stripe, await billingCurrency(billing));
    const session = await stripe.billingPortal.sessions.create({
      customer: billing.stripe_customer_id,
      return_url: `${await origin()}/settings`,
      locale: STRIPE_LOCALE[locale],
      ...(configuration ? { configuration } : {}),
    });
    return { ok: true, url: session.url };
  } catch (e) {
    logStripe("portal", e);
    return { ok: false, error: b.errors.portal };
  }
}

/* ------------------------- trocar de plano ------------------------- */

// Confere se dá para trocar e devolve a assinatura atual e o preço novo.
async function planChange(planKey: string) {
  const { billing: b } = await getAppDict();
  if (!isStripeConfigured) return { error: b.errors.notConfigured } as const;
  const plan = getOffer(planKey);
  if (!plan) return { error: b.errors.invalidPlan } as const;
  const org = await getCurrentOrg();
  if (!org) return { error: b.errors.login } as const;
  const { billing } = await getBillingState(org.id);
  if (!billing?.stripe_subscription_id || !billing.stripe_customer_id || billing.manual) return { error: b.errors.noSubscription } as const;

  const current = await getSubscription(billing.stripe_subscription_id);
  if (!current) return { error: b.change.failed } as const;
  const { sub } = current;
  if (sub.status === "past_due" || sub.status === "unpaid") return { error: b.change.pastDue } as const;
  if (sub.status !== "active" && sub.status !== "trialing") return { error: b.errors.noSubscription } as const;
  if (sub.cancel_at_period_end || sub.cancel_at) return { error: b.change.canceling } as const;

  const priceId = await findPriceId(planLookupKey(plan, current.currency));
  if (!priceId) return { error: b.errors.priceMissing } as const;
  return { target: plan, priceId, customerId: billing.stripe_customer_id, ...current } as const;
}

export interface PlanChangePreview {
  ok: boolean;
  error?: string;
  currency?: Currency;
  priceCents?: number;      // mensalidade do plano novo
  nextChargeAt?: string | null; // próxima cobrança cheia
  trialing?: boolean;
  summary?: PlanChangeSummary | null; // null = a Stripe mostra o valor na próxima tela
}

// Quanto a troca custa hoje, com o desconto do que já foi pago.
export async function previewPlanChange(planKey: string): Promise<PlanChangePreview> {
  try {
    const c = await planChange(planKey);
    if (c.error !== undefined) return { ok: false, error: c.error };
    const trialing = c.sub.status === "trialing";
    const next = trialing ? c.sub.trial_end : c.item.current_period_end;
    let summary: PlanChangeSummary | null = null;
    if (trialing) {
      summary = { chargeCents: 0, creditCents: 0, adjustCents: 0, dueCents: 0 };
    } else {
      try {
        const invoice = await getStripe().invoices.createPreview({
          customer: c.customerId,
          subscription: c.sub.id,
          subscription_details: {
            items: [{ id: c.item.id, price: c.priceId }],
            proration_behavior: "always_invoice",
          },
        });
        summary = summarizePlanChange(invoice);
      } catch (e) {
        logStripe("prévia da troca de plano", e);
      }
    }
    return {
      ok: true,
      currency: c.currency,
      priceCents: planPrice(c.target, c.currency),
      nextChargeAt: next ? new Date(next * 1000).toISOString() : null,
      trialing,
      summary,
    };
  } catch (e) {
    logStripe("troca de plano", e);
    return { ok: false, error: (await getAppDict()).billing.change.failed };
  }
}

// Leva para a página da Stripe que confirma a troca: ela mostra a conta com o
// desconto, cobra a diferença e cuida da autenticação do cartão. O plano novo
// só entra depois do pagamento aprovado; o webhook atualiza a conta.
export async function startPlanChange(planKey: string): Promise<BillingResult> {
  const { billing: b } = await getAppDict();
  try {
    const c = await planChange(planKey);
    if (c.error !== undefined) return { ok: false, error: c.error };
    const stripe = getStripe();
    const [base, locale, configuration] = await Promise.all([origin(), getLocale(), portalConfiguration(stripe, c.currency)]);
    const session = await stripe.billingPortal.sessions.create({
      customer: c.customerId,
      return_url: `${base}/settings/plano`,
      locale: STRIPE_LOCALE[locale],
      ...(configuration ? { configuration } : {}),
      flow_data: {
        type: "subscription_update_confirm",
        subscription_update_confirm: {
          subscription: c.sub.id,
          items: [{ id: c.item.id, price: c.priceId, quantity: 1 }],
        },
        after_completion: { type: "redirect", redirect: { return_url: `${base}/settings/plano?ok=1` } },
      },
    });
    return { ok: true, url: session.url };
  } catch (e) {
    logStripe("confirmação da troca de plano", e);
    return { ok: false, error: b.change.failed };
  }
}
