"use client";

import { useSearchParams } from "next/navigation";
import { SiteTracking } from "@/components/site/site-tracking";
import { trackingOn } from "@/lib/site-tracking";
import { useI18n } from "@/components/i18n/provider";

// Volta do pagamento (/dashboard?assinatura=ok&...): conta a assinatura no
// rastreamento do site. Fora disso, nada do rastreamento entra no painel.
export function CheckoutTracked() {
  const q = useSearchParams();
  const { locale } = useI18n();
  if (!trackingOn || q.get("assinatura") !== "ok") return null;
  const plan = (q.get("plano") ?? "").slice(0, 40);
  const value = Number(q.get("valor"));
  const currency = (q.get("moeda") ?? "brl").toUpperCase().slice(0, 3);
  const id = (q.get("sid") ?? "").slice(0, 120);
  if (!plan || !id || !Number.isFinite(value) || value <= 0) return null;
  return <SiteTracking lang={locale} pageView={false} events={[{ name: "subscribe", id, plan, value, currency, trial: q.get("teste") === "1" }]} />;
}
