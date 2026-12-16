import { redirect } from "next/navigation";
import { getCurrentOrg } from "@/lib/data/org";
import { getBillingState } from "@/lib/data/billing";
import { billingCurrency } from "@/lib/billing/server";
import { isStripeConfigured } from "@/lib/stripe";
import { ClivaLogo } from "@/components/brand/logo";
import { PlanPicker } from "@/components/billing/plan-picker";
import { I18nProvider } from "@/components/i18n/provider";
import { getAppDict, getLocale } from "@/lib/i18n/server";
import { luxFontVars } from "@/components/brand/lux-fonts";
import { SiteTracking } from "@/components/site/site-tracking";

export const dynamic = "force-dynamic";

export default async function AssinarPage({
  searchParams,
}: {
  searchParams: Promise<{ plano?: string; novo?: string }>;
}) {
  const { plano, novo } = await searchParams;
  if (!isStripeConfigured) redirect("/dashboard");

  const org = await getCurrentOrg();
  if (!org) redirect("/login");

  const state = await getBillingState(org.id);
  if (!state.enabled || state.hasAccess) redirect("/dashboard");

  const status = state.billing?.status;
  const [locale, dict] = await Promise.all([getLocale(), getAppDict()]);
  const b = dict.billing;

  // Conta bloqueada pelo admin: não oferece planos (assinar não desbloqueia).
  if (status === "blocked") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f3f5f7] px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="flex justify-center"><ClivaLogo /></div>
          <h1 className="mt-6 text-xl font-bold text-slate-900">{b.suspendedTitle}</h1>
          <p className="mt-2 text-sm text-slate-500">
            {b.suspendedText}
          </p>
          <a href="mailto:clivasuporte@gmail.com" className="mt-6 inline-flex rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
            {b.talkToSupport}
          </a>
        </div>
      </div>
    );
  }
  const notice =
    status === "canceled" ? b.canceled
    : status === "unpaid" || status === "incomplete_expired" ? b.unpaid
    : null;

  return (
    <div className={`${luxFontVars} lx-page min-h-screen px-4 py-10 font-tight text-ink antialiased md:py-16`}>
      <div className="mx-auto max-w-6xl">
        <div className="flex justify-center"><ClivaLogo /></div>
        <I18nProvider locale={locale} dict={dict}>
          <SiteTracking lang={locale} events={novo === "google" ? [{ name: "view_plans" }, { name: "sign_up", method: "google" }] : [{ name: "view_plans" }]} />
          <PlanPicker initialPlan={plano} currency={await billingCurrency(state.billing)} trialAvailable={!state.billing?.trial_used} notice={notice} />
        </I18nProvider>
      </div>
    </div>
  );
}
