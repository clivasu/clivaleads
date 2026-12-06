"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X, ArrowRight, Loader2, ShieldCheck, Ticket } from "lucide-react";
import { PLANS, TRIAL_DAYS, getPlan, type Plan, type PlanKey } from "@/lib/plans";
import { useI18n } from "@/components/i18n/provider";
import { fmt } from "@/lib/i18n/config";
import { startCheckout } from "@/lib/actions/billing";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export function PlanPicker({
  initialPlan, trialAvailable, notice,
}: {
  initialPlan?: string;
  trialAvailable: boolean;
  notice?: string | null;
}) {
  const { t, tag } = useI18n();
  const b = t.billing;
  const price = (cents: number) => (cents / 100).toLocaleString(tag, { minimumFractionDigits: cents % 100 ? 2 : 0 });
  const limits = (p: Plan): [string, boolean][] => [
    [p.funnels === 1 ? b.oneFunnel : fmt(b.upToFunnels, { n: p.funnels }), true],
    [fmt(b.leads, { n: p.leadsPerMonth >= 1000 ? fmt(b.thousand, { n: p.leadsPerMonth / 1000 }) : p.leadsPerMonth }), true],
    [b.webhook, p.webhook],
    [b.team, p.team],
  ];
  const router = useRouter();
  const [selected, setSelected] = useState<PlanKey>(getPlan(initialPlan)?.key ?? "pro");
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

  const plan = getPlan(selected)!;
  const planName = b.names[plan.key];

  return (
    <div className="mt-8">
      <div className="text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl">{b.title}</h1>
        <p className="mt-2 text-slate-500">
          {trialAvailable
            ? fmt(b.trialIntro, { n: TRIAL_DAYS })
            : b.noTrial}
        </p>
        {notice && <p className="mx-auto mt-4 max-w-xl rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800">{notice}</p>}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PLANS.map((p) => {
          const on = p.key === selected;
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => setSelected(p.key)}
              className={cn(
                "relative flex flex-col rounded-3xl border-2 bg-white p-6 text-left transition-all",
                on ? "border-emerald-500 shadow-xl shadow-emerald-900/10" : "border-slate-200 hover:border-emerald-200",
              )}
            >
              {p.highlight && (
                <span className="absolute -top-3 left-6 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white">{b.mostChosen}</span>
              )}
              <div className="flex items-center justify-between">
                <p className="font-display text-lg font-semibold text-slate-900">{b.names[p.key]}</p>
                <span className={cn("flex h-5 w-5 items-center justify-center rounded-full border-2", on ? "border-emerald-500 bg-emerald-500" : "border-slate-300")}>
                  {on && <Check className="h-3 w-3 text-white" />}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">{b.descs[p.key]}</p>
              <p className="mt-4 flex items-end gap-1">
                <span className="pb-1 text-sm font-semibold text-slate-400">{b.currency}</span>
                <span className="font-display text-4xl font-semibold tracking-tight text-slate-900">{price(p.priceCents)}</span>
                <span className="pb-1 text-xs text-slate-500">{b.perMonth}</span>
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                {limits(p).map(([l, ok]) => (
                  <li key={l} className={cn("flex items-center gap-2", !ok && "text-slate-400")}>
                    {ok ? <Check className="h-4 w-4 text-emerald-600" /> : <X className="h-4 w-4" />} {l}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      <div className="mx-auto mt-8 max-w-md text-center">
        <button
          onClick={subscribe}
          disabled={pending}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-900/20 transition hover:brightness-110 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
          {trialAvailable ? fmt(b.startTrial, { n: TRIAL_DAYS, plan: planName }) : fmt(b.subscribe, { plan: planName })}
          {!pending && <ArrowRight className="h-5 w-5" />}
        </button>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> {b.secure}
          {trialAvailable && fmt(b.afterTrial, { price: price(plan.priceCents) })}
        </p>
        <p className="mt-1.5 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <Ticket className="h-3.5 w-3.5 text-emerald-600" /> {b.coupon}
        </p>
        <button onClick={signOut} className="mt-6 text-xs text-slate-400 underline hover:text-slate-600">{b.signOut}</button>
      </div>
    </div>
  );
}
