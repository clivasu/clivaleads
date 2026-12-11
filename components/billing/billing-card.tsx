"use client";

import Link from "next/link";
import { CreditCard } from "lucide-react";
import { useI18n } from "@/components/i18n/provider";
import { PortalButton } from "@/components/billing/portal-button";
import { leadsLabel } from "@/components/billing/plan-limits";
import { formatMoney, type Currency } from "@/lib/currency";
import { fmt } from "@/lib/i18n/config";
import { PLANS, comparePlans, type Plan } from "@/lib/plans";

export function BillingCard({
  plan, status, trialEndsAt, periodEnd, cancelAtPeriodEnd, hasCustomer, usage, price,
}: {
  plan: Plan | null;
  status: string | null;
  trialEndsAt: string | null;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  hasCustomer: boolean;
  usage: { publishedFlows: number; leadsThisMonth: number };
  price: { cents: number; currency: Currency } | null; // o que a pessoa paga hoje
}) {
  const { t, locale, tag } = useI18n();
  const b = t.billing;
  const c = b.card;
  const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(tag, { day: "2-digit", month: "long" }) : null);
  const statusLabel = status ? (c.status as Record<string, string>)[status] ?? status : null;
  const canUpgrade = plan ? PLANS.some((p) => comparePlans(plan.key, p.key) > 0) : false;

  const bar = (used: number, max: number) => (
    <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
      <div className={used >= max ? "h-1.5 rounded-full bg-rose-500" : "h-1.5 rounded-full bg-emerald-500"} style={{ width: `${Math.min(100, (used / max) * 100)}%` }} />
    </div>
  );

  return (
    <section id="plano" className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><CreditCard className="h-4 w-4 text-emerald-600" /> {c.title}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {plan ? <>Cliva <b className="text-slate-800">{b.names[plan.key]}</b>{price && <> · {formatMoney(price.cents, price.currency, locale)}{b.perMonth}</>}</> : c.noPlan}
          </p>
        </div>
        {statusLabel && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{statusLabel}</span>}
      </div>

      <div className="mt-3 space-y-1 text-xs text-slate-500">
        {status === "trialing" && fmtDate(trialEndsAt) && <p>{fmt(c.trialUntil, { date: fmtDate(trialEndsAt)! })}</p>}
        {status !== "trialing" && periodEnd && !cancelAtPeriodEnd && <p>{fmt(c.nextCharge, { date: fmtDate(periodEnd)! })}</p>}
        {cancelAtPeriodEnd && periodEnd && <p className="text-amber-700">{fmt(c.canceledUntil, { date: fmtDate(periodEnd)! })}</p>}
      </div>

      {plan && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="flex justify-between text-xs text-slate-500"><span>{c.funnelsUsed}</span><span>{fmt(c.usedOf, { used: usage.publishedFlows, max: plan.funnels })}</span></p>
            {bar(usage.publishedFlows, plan.funnels)}
          </div>
          <div>
            <p className="flex justify-between text-xs text-slate-500"><span>{c.leadsUsed}</span><span>{fmt(c.usedOf, { used: usage.leadsThisMonth.toLocaleString(tag), max: leadsLabel(plan.leadsPerMonth, b) })}</span></p>
            {bar(usage.leadsThisMonth, plan.leadsPerMonth)}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-start gap-2">
        {hasCustomer ? (
          <>
            <Link href="/settings/plano" className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
              {canUpgrade ? c.upgrade : c.seePlans}
            </Link>
            <PortalButton />
          </>
        ) : status !== "legacy" && status !== "comp" ? (
          <Link href="/assinar" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">{c.choose}</Link>
        ) : null}
      </div>
    </section>
  );
}
