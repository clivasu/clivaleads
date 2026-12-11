"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Check, Loader2, ShieldCheck, X } from "lucide-react";
import { PLANS, comparePlans, planPrice, type Plan, type PlanKey } from "@/lib/plans";
import { formatAmount, currencySymbol, formatMoney, type Currency } from "@/lib/currency";
import { previewPlanChange, startPlanChange, type PlanChangePreview } from "@/lib/actions/billing";
import { planLimits } from "@/components/billing/plan-limits";
import { useI18n } from "@/components/i18n/provider";
import { fmt } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

// Planos lado a lado para quem já assina: mostra o atual, oferece upgrade e
// faz a conta do desconto antes de levar para a confirmação na Stripe.
export function PlanChange({ currentPlan, currentPriceCents, currency }: {
  currentPlan: PlanKey | null;
  currentPriceCents: number;
  currency: Currency;
}) {
  const { t, locale } = useI18n();
  const b = t.billing;
  const c = b.change;
  const [target, setTarget] = useState<Plan | null>(null);
  const money = (cents: number, alwaysCents = false) => formatMoney(cents, currency, locale, alwaysCents);

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        {PLANS.map((p) => {
          const step = currentPlan ? comparePlans(currentPlan, p.key) : 1;
          const isCurrent = step === 0;
          const cents = isCurrent ? currentPriceCents : planPrice(p, currency);
          return (
            <div key={p.key} className={cn("flex flex-col rounded-3xl border-2 bg-white p-6", isCurrent ? "border-emerald-500" : "border-slate-200")}>
              <p className="font-display text-lg font-semibold text-slate-900">{b.names[p.key]}</p>
              <p className="mt-1 text-xs text-slate-500">{b.descs[p.key]}</p>
              <p className="mt-4 flex items-end gap-1">
                <span className="pb-1 text-sm font-semibold text-slate-400">{currencySymbol(currency, locale)}</span>
                <span className="font-display text-4xl font-semibold tracking-tight text-slate-900">{formatAmount(cents, locale)}</span>
                <span className="pb-1 text-xs text-slate-500">{b.perMonth}</span>
              </p>
              <ul className="mb-6 mt-4 space-y-2 text-sm">
                {planLimits(p, b).map(([l, ok]) => (
                  <li key={l} className={cn("flex items-center gap-2", !ok && "text-slate-400")}>
                    {ok ? <Check className="h-4 w-4 text-emerald-600" /> : <X className="h-4 w-4" />} {l}
                  </li>
                ))}
              </ul>
              {isCurrent ? (
                <p className="mt-auto flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">
                  <Check className="h-4 w-4" /> {c.current}
                </p>
              ) : (
                <button type="button" onClick={() => setTarget(p)}
                  className={cn("mt-auto rounded-xl px-4 py-2.5 text-sm font-semibold transition",
                    step > 0 ? "bg-emerald-600 text-white hover:bg-emerald-700" : "border border-slate-200 text-slate-600 hover:bg-slate-50")}>
                  {step > 0 ? c.upgrade : c.downgrade}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {target && <ChangeDialog plan={target} up={!currentPlan || comparePlans(currentPlan, target.key) > 0} money={money} onClose={() => setTarget(null)} />}
    </>
  );
}

function ChangeDialog({ plan, up, money, onClose }: { plan: Plan; up: boolean; money: (cents: number, alwaysCents?: boolean) => string; onClose: () => void }) {
  const { t, tag } = useI18n();
  const b = t.billing;
  const c = b.change;
  const name = b.names[plan.key];
  const [preview, setPreview] = useState<PlanChangePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let alive = true;
    previewPlanChange(plan.key)
      .then((r) => { if (alive) { if (r.ok) setPreview(r); else setError(r.error ?? c.failed); } })
      .catch(() => { if (alive) setError(c.failed); });
    return () => { alive = false; };
  }, [plan.key, c.failed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const confirm = () => start(async () => {
    setError(null);
    const res = await startPlanChange(plan.key).catch(() => null);
    if (res?.ok && res.url) window.location.href = res.url;
    else setError(res?.error ?? c.failed);
  });

  const date = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(tag, { day: "numeric", month: "long" }) : "");
  const price = money(preview?.priceCents ?? 0);
  const s = preview?.summary;
  const row = "flex items-baseline justify-between gap-4";

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/40 p-3 sm:items-center" onClick={() => !pending && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="plan-change-title" onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <h2 id="plan-change-title" className="font-display text-xl font-semibold tracking-tight text-slate-900">{fmt(up ? c.titleUp : c.titleDown, { plan: name })}</h2>

        {!preview && !error && (
          <p className="mt-5 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> {c.calculating}</p>
        )}

        {preview && (
          <div className="mt-5 text-sm text-slate-600">
            {preview.trialing ? (
              <p>{fmt(c.trialNote, { price, date: date(preview.nextChargeAt) })}</p>
            ) : !s ? (
              <p>{c.unknown}</p>
            ) : (
              <>
                <dl className="space-y-2 rounded-2xl bg-slate-50 p-4 tabular-nums">
                  <div className={row}><dt>{fmt(c.lineCharge, { plan: name, date: date(preview.nextChargeAt) })}</dt><dd>{money(s.chargeCents, true)}</dd></div>
                  {s.creditCents > 0 && <div className={cn(row, "text-emerald-700")}><dt>{c.lineCredit}</dt><dd>- {money(s.creditCents, true)}</dd></div>}
                  {s.adjustCents !== 0 && <div className={row}><dt>{c.lineAdjust}</dt><dd>{s.adjustCents < 0 ? "- " : ""}{money(Math.abs(s.adjustCents), true)}</dd></div>}
                  <div className={cn(row, "border-t border-slate-200 pt-2 text-base font-semibold text-slate-900")}><dt>{c.dueToday}</dt><dd>{money(s.dueCents, true)}</dd></div>
                </dl>
                <p className="mt-3">{s.dueCents === 0 ? c.creditNote : fmt(c.then, { price, date: date(preview.nextChargeAt) })}</p>
              </>
            )}
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> {c.stripeNote}</p>
          </div>
        )}
        {error && <p role="alert" className="mt-5 text-sm text-red-600">{error}</p>}

        <div className="mt-6 flex gap-2">
          <button type="button" onClick={onClose} disabled={pending} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60">{c.cancel}</button>
          <button type="button" onClick={confirm} disabled={pending || !preview}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {c.confirm} {!pending && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
