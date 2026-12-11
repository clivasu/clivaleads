"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { openBillingPortal } from "@/lib/actions/billing";
import { useI18n } from "@/components/i18n/provider";

// Abre o portal da Stripe: cartão, faturas ou cancelar.
export function PortalButton() {
  const { t } = useI18n();
  const b = t.billing;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const open = () => start(async () => {
    setError(null);
    const res = await openBillingPortal().catch(() => null);
    if (res?.ok && res.url) window.location.href = res.url;
    else setError(res?.error ?? b.errors.portal);
  });

  return (
    <div>
      <button type="button" onClick={open} disabled={pending}
        className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} {b.card.manage}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
