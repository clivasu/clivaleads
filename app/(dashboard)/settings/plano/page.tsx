import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { getCurrentOrg } from "@/lib/data/org";
import { getBillingState } from "@/lib/data/billing";
import { getSubscription } from "@/lib/billing/server";
import { getAppDict, getLocale } from "@/lib/i18n/server";
import { LOCALE_TAG, fmt } from "@/lib/i18n/config";
import { formatMoney } from "@/lib/currency";
import { PlanChange } from "@/components/billing/plan-change";
import { luxFontVars } from "@/components/brand/lux-fonts";
import { PortalButton } from "@/components/billing/portal-button";

export const dynamic = "force-dynamic";

// Trocar de plano: upgrade com desconto do que já foi pago.
export default async function PlanoPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const org = await getCurrentOrg();
  if (!org) redirect("/login");
  const [{ ok }, state, locale, dict] = await Promise.all([searchParams, getBillingState(org.id), getLocale(), getAppDict()]);
  if (!state.enabled) redirect("/settings");
  const b = dict.billing;
  const billing = state.billing;

  // Sem assinatura na Stripe: quem ainda não tem plano escolhe um; quem tem o
  // acesso liberado pela Cliva fala com o suporte.
  const current = billing?.manual ? null : await getSubscription(billing?.stripe_subscription_id);
  if (!current && !state.hasAccess) redirect("/assinar");

  const name = current?.plan ? b.names[current.plan.key] : "";
  const trialing = current?.sub.status === "trialing";
  const when = trialing ? current?.sub.trial_end : current?.item.current_period_end;
  const date = when ? new Date(when * 1000).toLocaleDateString(LOCALE_TAG[locale], { day: "numeric", month: "long" }) : null;
  const ending = Boolean(current?.sub.cancel_at_period_end || current?.sub.cancel_at);

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/settings#plano" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> {b.change.back}</Link>
      <header className="mb-6 mt-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{b.change.title}</h1>
        <p className="text-sm text-slate-500">{b.change.intro}</p>
      </header>

      {ok && current && (
        <p className="mb-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4 shrink-0" /> {b.change.done}</p>
      )}

      {!current ? (
        <div className="rounded-2xl border border-slate-200 p-6 text-sm text-slate-600">
          <p>{b.change.courtesy}</p>
          <a href="mailto:clivasuporte@gmail.com" className="mt-4 inline-flex rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">{b.talkToSupport}</a>
        </div>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              {name && <b className="text-slate-900">Cliva {name}. </b>}
              {fmt(b.change.youPay, { price: formatMoney(current.priceCents, current.currency, locale) })}{" "}
              {date && (ending ? <span className="text-amber-700">{fmt(b.card.canceledUntil, { date })}</span>
                : fmt(trialing ? b.card.trialUntil : b.card.nextCharge, { date }))}
            </p>
            <PortalButton />
          </div>
          <div className={`${luxFontVars} font-tight text-ink`}><PlanChange currentPlan={current.plan?.key ?? null} currentPriceCents={current.priceCents} currency={current.currency} /></div>
        </>
      )}
    </div>
  );
}
