import { fmt } from "@/lib/i18n/config";
import type { AppDict } from "@/lib/i18n/app";
import type { Plan } from "@/lib/plans";

// Limites do plano em texto: [rótulo, incluso?].
export function planLimits(p: Plan, b: AppDict["billing"]): [string, boolean][] {
  return [
    [p.funnels === 1 ? b.oneFunnel : fmt(b.upToFunnels, { n: p.funnels }), true],
    [fmt(b.leads, { n: leadsLabel(p.leadsPerMonth, b) }), true],
    [b.webhook, p.webhook],
    [b.team, p.team],
  ];
}

export function leadsLabel(n: number, b: AppDict["billing"]): string {
  return n >= 1000 ? fmt(b.thousand, { n: n / 1000 }) : String(n);
}
