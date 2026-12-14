"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, ShieldCheck, Ticket } from "lucide-react";
import { PLANS, TRIAL_DAYS, getOffer, planPrice, type PlanKey } from "@/lib/plans";
import { formatMoney, type Currency } from "@/lib/currency";
import { PlanCard } from "@/components/billing/plan-card";
import { planCardText } from "@/lib/i18n/plan-cards";
import { useI18n } from "@/components/i18n/provider";
import { fmt } from "@/lib/i18n/config";
import { startCheckout } from "@/lib/actions/billing";
import { createClient } from "@/lib/supabase/client";

export function PlanPicker({
  initialPlan, currency, trialAvailable, notice,
}: {
  initialPlan?: string;
  currency: Currency;
  trialAvailable: boolean;
  notice?: string | null;
}) {
  const { t, locale } = useI18n();
  const b = t.billing;
  const router = useRouter();
  const [selected, setSelected] = useState<PlanKey>(getOffer(initialPlan)?.key ?? "pro");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function subscribe() {
    setError(null);
    start(async () => {
      const res = await startCheckout(selected);
      if (res.ok && res.url) window.location.href = res.url;
      else setError(res.error ?? b.checkoutError);
    });
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/login");
  }

  const plan = getOffer(selected)!;
  const planName = b.names[plan.key];
  const pc = planCardText(locale);

  return (
    <div className="mt-8">
      <div className="text-center">
        <h1 className="text-balance text-[2.2rem] font-light leading-[1.05] tracking-[-0.045em] text-ink md:text-[3.2rem]">{b.title}</h1>
        <p className="mx-auto mt-3 max-w-xl text-ink-soft">
          {trialAvailable
            ? fmt(b.trialIntro, { n: TRIAL_DAYS })
            : b.noTrial}
        </p>
        {notice && <p className="mx-auto mt-4 max-w-xl rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800">{notice}</p>}
      </div>

      <div className="mx-auto mt-12 grid max-w-6xl gap-5 lg:grid-cols-3 lg:items-stretch">
        {PLANS.map((p) => (
          <PlanCard key={p.key} plan={p} text={pc} currency={currency} locale={locale}
            selectable selected={p.key === selected} onSelect={() => setSelected(p.key)} />
        ))}
      </div>

      <div className="mx-auto mt-10 max-w-md text-center">
        <button
          onClick={subscribe}
          disabled={pending}
          className="lx-btn flex w-full items-center justify-center gap-2 rounded-full py-4 text-base font-medium disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
          {trialAvailable ? fmt(b.startTrial, { n: TRIAL_DAYS, plan: planName }) : fmt(b.subscribe, { plan: planName })}
          {!pending && <ArrowRight className="h-5 w-5" />}
        </button>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-mute">
          <ShieldCheck className="h-3.5 w-3.5 text-lagoon-600" /> {b.secure}
          {trialAvailable && fmt(b.afterTrial, { price: formatMoney(planPrice(plan, currency), currency, locale) })}
        </p>
        <p className="mt-1.5 flex items-center justify-center gap-1.5 text-xs text-ink-mute">
          <Ticket className="h-3.5 w-3.5 text-lagoon-600" /> {b.coupon}
        </p>
        <button onClick={signOut} className="mt-6 text-xs text-ink-mute underline hover:text-ink">{b.signOut}</button>
      </div>
    </div>
  );
}
