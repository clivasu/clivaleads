import Link from "next/link";
import type { Metadata, Viewport } from "next";
import { Sidebar } from "@/components/dashboard/sidebar";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { PwaInit } from "@/components/pwa/pwa-init";
import { Topbar } from "@/components/dashboard/topbar";
import { isSupabaseConfigured } from "@/lib/env";
import { redirect } from "next/navigation";
import { getCurrentOrg, getNavInfo } from "@/lib/data/org";
import { getBillingState } from "@/lib/data/billing";
import { isStripeConfigured } from "@/lib/stripe";
import { I18nProvider } from "@/components/i18n/provider";
import { getAppDict, getLocale } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/config";
import { asSegment } from "@/lib/segment";
import { Suspense } from "react";
import { CheckoutTracked } from "@/components/site/checkout-tracked";

export const dynamic = "force-dynamic";

// App instalável só a partir do painel (funis públicos não oferecem a Cliva).
export const metadata: Metadata = {
  manifest: "/app.webmanifest",
  appleWebApp: { capable: true, title: "Cliva", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#f3f5f7", viewportFit: "cover" };

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Beleza: getAppDict já troca "paciente" por "cliente" nos textos.
  const [nav, locale, dict, org] = await Promise.all([getNavInfo(), getLocale(), getAppDict(), getCurrentOrg()]);
  const segment = asSegment(org?.segment);
  const s = dict.shell;

  // Cobrança: sem assinatura ativa (ou em teste), vai escolher um plano.
  // O admin geral nunca é bloqueado.
  let banner: { tone: "info" | "warn"; text: string } | null = null;
  if (isSupabaseConfigured && isStripeConfigured && !nav.isAdmin) {
    if (org) {
      const billing = await getBillingState(org.id);
      if (billing.enabled && !billing.hasAccess) redirect("/assinar");
      const b = billing.billing;
      if (b?.status === "trialing" && b.trial_ends_at) {
        const days = Math.max(0, Math.ceil((new Date(b.trial_ends_at).getTime() - Date.now()) / 86400000));
        banner = { tone: "info", text: days > 1 ? fmt(s.trialLeft, { n: days }) : days === 1 ? s.trialLeftOne : s.trialEnds };
      } else if (b?.status === "past_due") {
        banner = { tone: "warn", text: s.pastDue };
      }
    }
  }
  return (
    <I18nProvider locale={locale} dict={dict} segment={segment}>
    <div className="app-shell relative flex min-h-screen bg-[var(--shell-bg)]">
      <Suspense fallback={null}><CheckoutTracked /></Suspense>
      <Sidebar orgName={nav.orgName} userName={nav.userName} userRole={nav.userRole} isAdmin={nav.isAdmin} avatarUrl={nav.avatarUrl} orgLogo={nav.orgLogo} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        {!isSupabaseConfigured && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-800">
            {s.demoMode}{" "}
            <Link href="/settings" className="font-semibold underline">
              {s.howToConnect}
            </Link>
          </div>
        )}
        {banner && (
          <div className={banner.tone === "warn" ? "border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-800" : "border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-center text-xs text-emerald-800"}>
            {banner.text}{" "}
            <Link href="/settings#plano" className="font-semibold underline">
              {banner.tone === "warn" ? s.updatePayment : s.seePlan}
            </Link>
          </div>
        )}
        {/* Conteúdo direto no fundo cinza; cada bloco é um cartão branco. */}
        <main className="flex flex-1 flex-col px-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] pt-5 md:px-8 md:pb-8 md:pt-7">
          <div className="mx-auto w-full min-w-0 max-w-7xl flex-1">{children}</div>
        </main>
      </div>
      <MobileNav orgName={nav.orgName} userName={nav.userName} isAdmin={nav.isAdmin} />
      <PwaInit />
    </div>
    </I18nProvider>
  );
}
