"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { Check, Minus, Plus, ArrowRight, Sparkles, Link2, Code2, Download, CalendarDays, Network, ShieldCheck } from "lucide-react";
import { ClivaLogo } from "@/components/brand/logo";
import { Reveal } from "@/components/landing/motion";
import { GlassMark, Title } from "@/components/landing/glass";
import { cn } from "@/lib/utils";
import { PLANS } from "@/lib/plans";
import { currencyForLocale } from "@/lib/currency";
import { PlanCard } from "@/components/billing/plan-card";
import { planCardText } from "@/lib/i18n/plan-cards";
import { segDict, type Segment } from "@/lib/segment";
import { BEAUTY_PATH } from "@/lib/i18n/site/beauty";
import { useVisitorCurrency } from "@/components/landing/use-currency";
import { CookiesLink } from "@/components/site/site-tracking";
import { useSite } from "@/components/landing/site-i18n";

/* ============================ ANTES E DEPOIS ============================ */
export function Comparison() {
  const { s } = useSite();
  const { sem, com } = s.comparison;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Reveal className="h-full">
        <div className="h-full rounded-[2rem] bg-white/35 p-8 ring-1 ring-silver-200">
          <p className="font-spec text-[11px] uppercase tracking-[0.16em] text-ink-mute">{s.comparison.without}</p>
          <ul className="mt-6 space-y-4">
            {sem.map((s) => (
              <li key={s} className="flex items-center gap-3 text-ink-mute"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-silver-100 ring-1 ring-silver-200"><Minus className="h-3.5 w-3.5" /></span>{s}</li>
            ))}
          </ul>
        </div>
      </Reveal>
      <Reveal delay={0.1} className="h-full">
        <div className="lx-glass-mint lx-rim h-full rounded-[2rem] p-8">
          <p className="font-spec text-[11px] uppercase tracking-[0.16em] text-lagoon-700">{s.comparison.with}</p>
          <ul className="mt-6 space-y-4">
            {com.map((s) => (
              <li key={s} className="flex items-center gap-3 text-ink"><span className="lx-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-full"><Check className="h-3.5 w-3.5" /></span>{s}</li>
            ))}
          </ul>
        </div>
      </Reveal>
    </div>
  );
}

/* ============================ PLANOS ============================ */
const COMMON_ICONS = [CalendarDays, Network, Sparkles, Link2, Code2, Download];

// segment "beleza": os cards falam de clientes (página /beleza).
export function Pricing({ segment = "saude", signupQuery = "" }: { segment?: Segment; signupQuery?: string }) {
  const { lang, s } = useSite();
  const pr = segDict(s.pricing, segment);
  const currency = useVisitorCurrency(currencyForLocale(lang));
  const pc = segDict(planCardText(lang), segment);
  const COMUM = COMMON_ICONS.map((icon, i) => ({ icon, l: pr.common[i] }));
  return (
    <div>
      <div className="mx-auto grid max-w-6xl gap-5 pt-3 lg:grid-cols-3 lg:items-stretch">
        {PLANS.map((p, i) => (
          <Reveal key={p.key} delay={i * 0.07} className="h-full">
            <PlanCard plan={p} text={pc} currency={currency} locale={lang}
              footer={
                <Link href={`/login?cadastro=1&plano=${p.key}${signupQuery}`}
                  className={cn("group flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-medium", p.key === "inicial" ? "lx-btn-pearl" : "lx-btn")}>
                  {pr.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              } />
          </Reveal>
        ))}
      </div>
      <Reveal delay={0.1}>
        <div className="lx-glass-soft mt-8 rounded-[2rem] p-6">
          <p className="text-center font-spec text-[11px] uppercase tracking-[0.16em] text-ink-mute">{pr.allInclude}</p>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {COMUM.map((c) => (
              <div key={c.l} className="flex flex-col items-center gap-2 text-center text-sm text-ink-soft">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 ring-1 ring-silver-200"><c.icon className="h-[18px] w-[18px] text-lagoon-600" /></span>{c.l}
              </div>
            ))}
          </div>
        </div>
      </Reveal>
    </div>
  );
}

/* ============================ FAQ ============================ */
// Perguntas e respostas vêm do dicionário (faq).

export function Faq() {
  const { s } = useSite();
  const FAQS = s.faq;
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="lx-glass lx-rim mx-auto max-w-3xl rounded-[2rem] px-2">
      {FAQS.map((f, i) => (
        <div key={f.q} className={cn(i > 0 && "border-t border-silver-200/70")}>
          <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left">
            <span className="text-[1.05rem] tracking-[-0.02em] text-ink md:text-lg">{f.q}</span>
            <motion.span animate={{ rotate: open === i ? 45 : 0 }} className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", open === i ? "lx-btn" : "lx-btn-pearl")}>
              <Plus className="h-4 w-4" />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                <p className="px-5 pb-6 leading-relaxed text-ink-soft">{f.a}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

/* ============================ CTA FINAL + RODAPÉ ============================ */
export function FinalCta() {
  const { s } = useSite();
  const f = s.final;
  return (
    <Reveal>
      <div className="lx-glass-mint lx-rim relative overflow-hidden rounded-[2.5rem] px-6 py-16 md:px-16 md:py-20">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/60 blur-3xl" />
        <div className="relative grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <Title text={f.title} className="max-w-2xl text-[2.6rem] leading-[1.02] md:text-[4rem]" />
            <p className="mt-5 max-w-xl text-lg text-ink-soft">{f.sub}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/login?cadastro=1" className="lx-btn group flex items-center justify-center gap-2 rounded-full px-7 py-4 text-base font-medium">
                {f.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <a href="#ecossistema" className="lx-btn-pearl flex items-center justify-center rounded-full px-7 py-4 text-base">{f.seeEco}</a>
            </div>
            <p className="mt-6 flex items-center gap-1.5 text-sm text-ink-mute"><ShieldCheck className="h-4 w-4" /> {f.note}</p>
          </div>
          <GlassMark size={220} className="mx-auto hidden md:block" />
        </div>
      </div>
    </Reveal>
  );
}

export function Footer() {
  const { lang, s } = useSite();
  const ft = s.footer;
  const links = s.nav.links;
  return (
    <footer className="mt-24 border-t border-white/80 bg-white/40 backdrop-blur">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <ClivaLogo size={30} wordmarkClassName="font-tight text-xl font-medium tracking-[-0.03em] text-ink" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-soft">{ft.tagline}</p>
        </div>
        {[
          { t: ft.product, l: [[links[0], "#produto"], [links[1], "#ecossistema"], [links[2], "#funis"], [links[3], "#planos"], [ft.beauty, BEAUTY_PATH[lang]]] },
          { t: ft.account, l: [[ft.login, "/login"], [ft.signup, "/login?cadastro=1"]] },
          { t: ft.contact, l: [["suporte@cliva.app", "mailto:suporte@cliva.app"], [ft.faq, "#faq"]] },
        ].map((c) => (
          <div key={c.t}>
            <p className="font-spec text-[11px] uppercase tracking-[0.16em] text-ink-mute">{c.t}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
              {c.l.map(([l, h]) => <li key={l}><a href={h} className="hover:text-lagoon-700">{l}</a></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/80 py-6 text-center font-spec text-[11px] text-ink-mute">© {new Date().getFullYear()} Cliva. {ft.rights}<CookiesLink lang={lang} className="ml-3 underline-offset-2 hover:text-ink hover:underline" /></div>
    </footer>
  );
}

/* Pílula fixa embaixo que aparece depois do hero. */
export function StickyCta() {
  const { s } = useSite();
  const { scrollY } = useScroll();
  const [show, setShow] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => {
    const nearEnd = v + window.innerHeight > document.documentElement.scrollHeight - 700;
    setShow(v > 760 && !nearEnd);
  });
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4"
        >
          <div className="lx-glass lx-rim flex items-center gap-3 rounded-full py-1.5 pl-4 pr-1.5">
            <span className="hidden text-sm text-ink-soft sm:block">{s.sticky}</span>
            <Link href="/login?cadastro=1" className="lx-btn flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-medium">
              {s.hero.cta} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
