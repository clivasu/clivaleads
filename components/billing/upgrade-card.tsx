"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Gem, Rocket, UsersRound, X } from "lucide-react";
import { PLANS, type PlanKey } from "@/lib/plans";
import { planCardText } from "@/lib/i18n/plan-cards";
import { useI18n } from "@/components/i18n/provider";
import { fmt } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

// Aviso de limite do plano no visual do site (vidro e menta): mostra o que o
// plano atual inclui e os planos que liberam mais profissionais na agenda.
export function ProfessionalUpgradeCard({ planKey, limit, onClose }: { planKey: PlanKey; limit: number; onClose: () => void }) {
  const { locale } = useI18n();
  const t = planCardText(locale);
  const u = t.upgrade;
  const next = PLANS.filter((p) => p.professionals === null || p.professionals > limit);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const who = limit === 1 ? u.one : fmt(u.upTo, { n: limit });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="up-title">
      <div className="lx-glass lx-rim relative w-full max-w-md overflow-hidden rounded-[2rem] p-7 font-tight text-ink" onClick={(e) => e.stopPropagation()}>
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-mint-200/60 blur-3xl" />
        <button type="button" onClick={onClose} className="absolute right-4 top-4 z-10 rounded-full p-1.5 text-ink-mute hover:bg-white/70" aria-label={u.later}><X className="h-4 w-4" /></button>
        <div className="relative">
          <span className="lx-btn flex h-11 w-11 items-center justify-center rounded-2xl"><UsersRound className="h-5 w-5" /></span>
          <p className="mt-5 font-spec text-[11px] uppercase tracking-[0.16em] text-lagoon-700">{u.eyebrow}</p>
          <h2 id="up-title" className="mt-2 text-[1.6rem] font-light leading-[1.1] tracking-[-0.04em]">
            {fmt(u.title, { plan: t.names[planKey], n: who })}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">{u.body}</p>

          <div className="mt-6 space-y-2.5">
            {next.map((p) => {
              const Icon = p.key === "elite" ? Gem : Rocket;
              const dark = p.key === "elite";
              return (
                <div key={p.key} className={cn("lx-rim flex items-center gap-3 rounded-2xl px-4 py-3", dark ? "lx-obsidian" : "lx-glass-mint")}>
                  <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl ring-1", dark ? "bg-white/10 ring-white/15" : "bg-white/80 ring-white")}>
                    <Icon className={cn("h-[18px] w-[18px]", dark ? "text-mint-300" : "text-lagoon-600")} />
                  </span>
                  <span className="flex-1">
                    <span className={cn("block text-base font-medium tracking-[-0.02em]", dark ? "text-white" : "text-ink")}>Cliva {t.names[p.key]}</span>
                    <span className={cn("block text-xs", dark ? "text-white/65" : "text-ink-soft")}>
                      {p.professionals === null ? u.unlimited : fmt(u.upTo, { n: p.professionals })}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-7 flex flex-col gap-2 sm:flex-row-reverse">
            <Link href="/settings/plano" className="lx-btn group flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-sm font-medium">
              {u.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <button type="button" onClick={onClose} className="lx-btn-pearl flex-1 rounded-full py-3 text-sm">{u.later}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
