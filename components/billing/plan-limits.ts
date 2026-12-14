import { fmt } from "@/lib/i18n/config";
import type { AppDict } from "@/lib/i18n/app";

// "1 mil", "10k"... para os limites de leads do plano.
export function leadsLabel(n: number, b: AppDict["billing"]): string {
  return n >= 1000 ? fmt(b.thousand, { n: n / 1000 }) : String(n);
}
