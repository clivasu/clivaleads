import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import type Stripe from "stripe";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { CURRENCY_COOKIE, currencyForCountry, currencyForLocale, isCurrency, type Currency } from "@/lib/currency";
import { getLocale } from "@/lib/i18n/server";
import { planFromPrice, type Plan } from "@/lib/plans";
import type { OrgBilling } from "@/lib/data/billing";

// Moeda de quem está assinando. Na Vercel o país vem do endereço de acesso
// (não dá para trocar pelo navegador); o cookie só vale quando ele falta.
async function visitorCurrency(): Promise<Currency> {
  const byCountry = currencyForCountry((await headers()).get("x-vercel-ip-country"));
  if (byCountry) return byCountry;
  const saved = (await cookies()).get(CURRENCY_COOKIE)?.value;
  return isCurrency(saved) ? saved : currencyForLocale(await getLocale());
}

// Quem já comprou continua na mesma moeda: a Stripe não mistura moedas no
// mesmo cliente.
export async function billingCurrency(billing: Pick<OrgBilling, "stripe_customer_id"> | null): Promise<Currency> {
  if (billing?.stripe_customer_id && isStripeConfigured) {
    try {
      const customer = await getStripe().customers.retrieve(billing.stripe_customer_id);
      if (!customer.deleted && isCurrency(customer.currency)) return customer.currency;
    } catch (e) {
      console.error("[billing] cliente da Stripe", e instanceof Error ? e.message : e);
    }
  }
  return visitorCurrency();
}

export interface CurrentSubscription {
  sub: Stripe.Subscription;
  item: Stripe.SubscriptionItem;
  plan: Plan | null;
  currency: Currency;
  priceCents: number;
}

// Assinatura como está na Stripe: é o valor que a pessoa paga de verdade, mesmo
// que o preço de tabela tenha mudado depois que ela assinou.
export const getSubscription = cache(async (subscriptionId: string | null | undefined): Promise<CurrentSubscription | null> => {
  if (!subscriptionId || !isStripeConfigured) return null;
  try {
    const sub = await getStripe().subscriptions.retrieve(subscriptionId);
    const item = sub.items.data[0];
    if (!item || !isCurrency(sub.currency)) return null;
    return {
      sub, item,
      plan: planFromPrice(item.price, sub.metadata?.plan) ?? null,
      currency: sub.currency,
      priceCents: item.price.unit_amount ?? 0,
    };
  } catch (e) {
    console.error("[billing] assinatura da Stripe", e instanceof Error ? e.message : e);
    return null;
  }
});

// Configuração do portal da Stripe para a moeda da assinatura (cada moeda tem
// a sua, com os preços dela). Criadas por scripts/stripe-setup.mjs.
export async function portalConfiguration(stripe: Stripe, currency: Currency): Promise<string | undefined> {
  const configs = await stripe.billingPortal.configurations.list({ active: true, limit: 50 });
  const own = configs.data.filter((c) => c.metadata?.app === "cliva");
  return (own.find((c) => c.metadata?.currency === currency) ?? own.find((c) => !c.metadata?.currency))?.id;
}
