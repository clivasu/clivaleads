"use client";

import type { ReactNode } from "react";
import { Check, Gem, Rocket, Sparkles, Sprout } from "lucide-react";
import { planPrice, type Plan, type PlanKey } from "@/lib/plans";
import { currencySymbol, formatAmount, formatMoney, type Currency } from "@/lib/currency";
import { fmt, type Locale } from "@/lib/i18n/config";
import type { PlanCardText } from "@/lib/i18n/plan-cards";
import { cn } from "@/lib/utils";

// Card de plano no visual do site (vidro, aro metálico, menta). O mesmo card
// aparece no site, em /assinar (escolher) e em Configurações > Plano (trocar).

const ICON: Record<PlanKey, typeof Sprout> = { inicial: Sprout, essencial: Sprout, pro: Rocket, elite: Gem };
// De quem o plano herda a lista ("Tudo do Pro, e mais:").
const PREV: Partial<Record<PlanKey, PlanKey>> = { pro: "inicial", elite: "pro" };

export function PlanCard({
  plan, text, currency, locale, priceCents, selectable, selected, current, onSelect, footer,
}: {
  plan: Plan;
  text: PlanCardText;
  currency: Currency;
  locale: Locale;
  priceCents?: number;     // preço que a pessoa paga (troca de plano); senão o de tabela
  selectable?: boolean;    // card inteiro vira botão de escolha
  selected?: boolean;
  current?: boolean;
  onSelect?: () => void;
  footer?: ReactNode;
}) {
  const dark = plan.key === "elite";
  const hi = Boolean(plan.highlight);
  const cents = priceCents ?? planPrice(plan, currency);
  const Icon = ICON[plan.key];
  const prev = PREV[plan.key];
  const leads = plan.leadsPerMonth >= 1000 ? fmt(text.thousand, { n: plan.leadsPerMonth / 1000 }) : String(plan.leadsPerMonth);
  const stats: [string, string][] = [
    [String(plan.funnels), text.funnel[plan.funnels === 1 ? 0 : 1]],
    [leads, text.leads],
    [plan.staff === null ? "∞" : String(plan.staff), text.staff[plan.staff === 1 ? 0 : 1]],
  ];

  const proLine = plan.professionals === null ? text.pros[2]
    : plan.professionals === 1 ? text.pros[0] : fmt(text.pros[1], { n: plan.professionals });

  const body = (
    <>
      {hi && (
        <span className="lx-btn absolute -top-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 font-spec text-[10px] uppercase tracking-[0.14em]">
          {text.mostChosen}
        </span>
      )}

      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2.5">
          <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl ring-1",
            dark ? "bg-white/10 ring-white/15" : "bg-white/80 ring-silver-200")}>
            <Icon className={cn("h-[18px] w-[18px]", dark ? "text-mint-300" : "text-lagoon-600")} />
          </span>
          <span className={cn("font-spec text-[11px] uppercase tracking-[0.16em]", dark ? "text-mint-300" : "text-lagoon-700")}>{text.eyebrow[plan.key]}</span>
        </span>
        {selectable && (
          <span aria-hidden="true" className={cn("flex h-6 w-6 items-center justify-center rounded-full transition",
            selected ? "lx-btn" : dark ? "ring-1 ring-white/30" : "ring-1 ring-silver-300 bg-white/70")}>
            {selected && <Check className="h-3.5 w-3.5" />}
          </span>
        )}
        {current && !selectable && (
          <span className={cn("rounded-full px-2.5 py-0.5 font-spec text-[10px] uppercase tracking-[0.12em]",
            dark ? "bg-white/10 text-mint-200" : "bg-mint-100 text-lagoon-700")}>{text.current}</span>
        )}
      </div>

      <p className={cn("mt-5 text-[1.6rem] font-medium leading-none tracking-[-0.035em]", dark ? "text-white" : "text-ink")}>
        Cliva <span className={dark ? "lx-chrome-light" : "lx-chrome"}>{text.names[plan.key]}</span>
      </p>
      <p className={cn("mt-2.5 min-h-[2.5rem] text-sm leading-snug", dark ? "text-white/65" : "text-ink-soft")}>{text.descs[plan.key]}</p>

      <div className="mt-6 flex items-end gap-1.5">
        <span className={cn("pb-2 text-base", dark ? "text-white/55" : "text-ink-mute")}>{currencySymbol(currency, locale)}</span>
        <span className={cn("text-[3.4rem] font-light leading-none tracking-[-0.06em] tabular-nums", dark ? "text-white" : "text-ink")}>{formatAmount(cents, locale)}</span>
        <span className={cn("pb-2 text-sm", dark ? "text-white/55" : "text-ink-mute")}>{text.perMonth}</span>
      </div>
      <p className={cn("mt-1.5 font-spec text-[11px]", dark ? "text-mint-300/90" : "text-lagoon-700")}>
        {fmt(text.perDay, { price: formatMoney(Math.round(cents / 30), currency, locale, true) })}
      </p>

      <div className="mt-6 grid grid-cols-3 gap-2">
        {stats.map(([v, l]) => (
          <div key={l} className={cn("rounded-2xl px-2 py-3 text-center ring-1",
            dark ? "bg-white/[0.06] ring-white/10" : hi ? "bg-white/70 ring-white" : "bg-white/60 ring-silver-200/80")}>
            <p className={cn("text-lg font-medium leading-none tracking-[-0.02em] tabular-nums", dark ? "text-white" : "text-ink")}>{v}</p>
            <p className={cn("mt-1.5 text-[10.5px] leading-tight", dark ? "text-white/55" : "text-ink-mute")}>{l}</p>
          </div>
        ))}
      </div>

      <div className={cn("my-6 h-px", dark ? "bg-gradient-to-r from-transparent via-white/20 to-transparent" : "lx-hair")} />

      {prev && <p className={cn("mb-3 text-xs font-medium", dark ? "text-white/70" : "text-ink-soft")}>{fmt(text.plus, { plan: text.names[prev] })}</p>}
      <ul className="space-y-3 text-sm">
        {[proLine, ...text.features[plan.key]].map((f) => (
          <li key={f} className={cn("flex items-start gap-2.5", dark ? "text-white/90" : "text-ink")}>
            <span className={cn("mt-px flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full",
              dark ? "bg-mint-400/20 text-mint-300" : "bg-mint-100 text-lagoon-600")}>
              <Check className="h-3 w-3" strokeWidth={2.6} />
            </span>
            {f}
          </li>
        ))}
        {plan.aiWhatsapp && (
          <li className="flex items-start gap-2.5 text-white">
            <span className="mt-px flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mint-300 to-lagoon-400 text-lagoon-900">
              <Sparkles className="h-3 w-3" strokeWidth={2.4} />
            </span>
            <span>
              {text.ai}
              <span className="ml-2 inline-block rounded-full bg-white/10 px-2 py-px align-[1px] font-spec text-[9.5px] uppercase tracking-[0.12em] text-mint-200 ring-1 ring-white/15">{text.soon}</span>
            </span>
          </li>
        )}
      </ul>

      {footer && <div className="mt-auto pt-8">{footer}</div>}
    </>
  );

  const shell = cn(
    "lx-rim relative flex h-full flex-col rounded-[2rem] p-6 text-left transition duration-300 md:p-7",
    dark ? "lx-obsidian" : hi ? "lx-glass-mint" : "lx-glass",
    hi && "lg:-translate-y-2",
  );

  if (selectable) {
    return (
      <button type="button" onClick={onSelect} aria-pressed={selected}
        className={cn(shell, "w-full hover:-translate-y-1 focus-visible:outline-none",
          hi && "lg:hover:-translate-y-3",
          selected ? "ring-2 ring-lagoon-500 ring-offset-4 ring-offset-[#F5F8F7]" : "focus-visible:ring-2 focus-visible:ring-lagoon-400")}>
        {body}
      </button>
    );
  }
  return <div className={cn(shell, current && "ring-2 ring-lagoon-500 ring-offset-4 ring-offset-[#F5F8F7]")}>{body}</div>;
}
