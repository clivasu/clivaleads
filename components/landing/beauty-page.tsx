"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight, Mail, CalendarDays, RefreshCw, MessageCircle, Users, NotebookPen, Link2, Check, X, MousePointerClick, ShieldCheck,
} from "lucide-react";
import { ClivaLogo } from "@/components/brand/logo";
import { SmoothScroll, Reveal } from "@/components/landing/motion";
import { GlassMark, SectionHead, Title } from "@/components/landing/glass";
import { Pricing, Faq } from "@/components/landing/closing";
import { FlowRunner } from "@/components/flow-runner/flow-runner";
import { specialtyFlows, SPECIALTIES } from "@/lib/specialty-templates";
import { useSite } from "@/components/landing/site-i18n";
import { LOCALES, LOCALE_NAME, LOCALE_SHORT, SITE_PATH } from "@/lib/i18n/config";
import { saveLocaleCookie } from "@/lib/i18n/cookie";
import { BEAUTY_PATH, type BeautyDict } from "@/lib/i18n/site/beauty";
import { CookiesLink } from "@/components/site/site-tracking";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;
const SIGNUP = "/login?cadastro=1&segmento=beleza";
const SECTION = "mx-auto max-w-[1240px] px-6 pt-28 md:pt-40";
const enter = (d: number) => ({ initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay: d, ease: EASE } });

// Modelos de funil de beleza, na ordem da galeria.
const BEAUTY_KEYS = ["sobrancelha", "cilios", "unhas", "cabelo", "barba"] as const;
const BEAUTY_MODELS = BEAUTY_KEYS.map((k) => {
  const spec = SPECIALTIES.find((s) => s.key === k)!;
  const flow = specialtyFlows.find((f) => f.slug === `modelo-${k}`)!;
  return { key: k, spec, flow };
}).filter((m) => m.spec && m.flow);

const FEATURE_ICONS = [CalendarDays, RefreshCw, MessageCircle, Users, NotebookPen, Link2];

function Nav({ b }: { b: BeautyDict }) {
  const { lang } = useSite();
  return (
    <header className="sticky top-0 z-50 px-3 pt-3 md:px-6 md:pt-4">
      <nav className="lx-glass lx-rim mx-auto flex h-14 max-w-[1240px] items-center justify-between rounded-full px-3 pl-4 md:h-[60px]">
        <Link href={BEAUTY_PATH[lang]} aria-label="Cliva"><ClivaLogo size={30} wordmarkClassName="font-tight text-[1.2rem] font-medium tracking-[-0.03em] text-ink" /></Link>
        <div className="hidden items-center gap-0.5 lg:flex">
          {b.nav.links.map(([label, href]) => (
            <a key={href} href={href} className="rounded-full px-3.5 py-2 text-[0.9rem] text-ink-soft transition-colors hover:bg-white/70 hover:text-ink">{label}</a>
          ))}
          <a href={SITE_PATH[lang]} className="rounded-full px-3.5 py-2 text-[0.9rem] text-ink-mute transition-colors hover:bg-white/70 hover:text-ink">{b.nav.health}</a>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="hidden items-center gap-0.5 rounded-full bg-white/60 p-0.5 ring-1 ring-silver-200 md:flex">
            {LOCALES.map((l) => (
              <a
                key={l} href={BEAUTY_PATH[l]} hrefLang={l} lang={l} title={LOCALE_NAME[l]} aria-current={l === lang ? "true" : undefined}
                onClick={() => saveLocaleCookie(l)}
                className={cn("rounded-full px-2 py-1 font-spec text-[11px] tracking-[0.08em] transition-colors", l === lang ? "bg-white text-ink shadow-sm" : "text-ink-mute hover:text-ink")}
              >{LOCALE_SHORT[l]}</a>
            ))}
          </div>
          <Link href="/login" className="hidden rounded-full px-4 py-2 text-[0.9rem] text-ink-soft transition-colors hover:text-ink sm:block">{b.nav.login}</Link>
          <Link href={SIGNUP} className="lx-btn group flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-medium">
            <span className="hidden sm:inline">{b.nav.cta}</span><span className="sm:hidden">{b.nav.short}</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </nav>
    </header>
  );
}

function Hero({ b }: { b: BeautyDict }) {
  const x = b.hero;
  const router = useRouter();
  const [email, setEmail] = useState("");
  const start = (e: React.FormEvent) => {
    e.preventDefault();
    try { if (email.trim()) sessionStorage.setItem("cliva_signup_email", email.trim()); } catch { /* sem armazenamento */ }
    router.push(SIGNUP);
  };
  return (
    <section className="relative overflow-hidden pb-10 pt-12 md:pb-16 md:pt-20">
      <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] lg:gap-6">
        <div className="min-w-0">
          <motion.p {...enter(0)} className="font-spec text-[11px] uppercase tracking-[0.18em] text-lagoon-700">{x.eyebrow}</motion.p>
          <motion.div {...enter(0.06)} className="mt-4">
            <Title as="h1" text={x.title} className="text-[3rem] leading-[0.98] sm:text-[4.2rem] lg:text-[5rem]" />
          </motion.div>
          <motion.p {...enter(0.2)} className="mt-7 max-w-xl text-lg leading-relaxed text-ink-soft">{x.sub}</motion.p>
          <motion.form {...enter(0.3)} onSubmit={start} className="lx-glass lx-rim mt-9 flex max-w-lg flex-col gap-2 rounded-[1.6rem] p-2 sm:flex-row sm:rounded-full">
            <label className="flex flex-1 items-center gap-2.5 px-4">
              <Mail className="h-4 w-4 shrink-0 text-ink-mute" />
              <span className="sr-only">{x.emailLabel}</span>
              <input
                type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={x.emailPlaceholder} autoComplete="email"
                className="h-12 w-full bg-transparent text-base text-ink outline-none placeholder:text-ink-mute"
              />
            </label>
            <button className="lx-btn group flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[0.95rem] font-medium">
              {x.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          </motion.form>
          <motion.p {...enter(0.36)} className="mt-3.5 pl-2 text-sm text-ink-mute">{x.note}</motion.p>
          <motion.ul {...enter(0.44)} className="mt-10 flex flex-wrap gap-2">
            {x.kinds.map((k) => <li key={k} className="lx-glass-soft rounded-full px-3.5 py-1.5 text-[0.82rem] text-ink-soft">{k}</li>)}
          </motion.ul>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 1.1, delay: 0.15, ease: EASE }}
          className="relative mx-auto flex h-[360px] w-full max-w-[560px] items-center justify-center sm:h-[480px] lg:h-[540px]"
        >
          <div className="lx-glass-soft absolute left-[6%] top-[14%] h-[58%] w-[44%] -rotate-[8deg] rounded-[2.4rem]" />
          <div className="lx-glass-mint absolute bottom-[12%] right-[4%] h-[46%] w-[40%] rotate-[7deg] rounded-[2.2rem]" />
          <GlassMark size={280} className="sm:hidden" />
          <GlassMark size={380} className="hidden sm:block" />
          <div className="lx-glass lx-rim absolute left-0 top-[8%] z-20 w-[min(18rem,84%)] rounded-2xl p-3.5 sm:left-[2%]">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mint-100 to-mint-200 text-lagoon-700"><CalendarDays className="h-4 w-4" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{x.card1.title}</p>
                <p className="truncate text-xs text-ink-mute">{x.card1.body}</p>
              </div>
            </div>
          </div>
          <div className="lx-glass lx-rim absolute bottom-[4%] right-0 z-20 w-[min(18rem,84%)] rounded-2xl p-3.5 sm:right-[2%]">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mint-100 to-mint-200 text-lagoon-700"><RefreshCw className="h-4 w-4" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{x.card2.title}</p>
                <p className="truncate text-xs text-ink-mute">{x.card2.body}</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function Pain({ b }: { b: BeautyDict }) {
  const p = b.pain;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Reveal>
        <div className="h-full rounded-[2rem] bg-white/45 p-7 ring-1 ring-silver-200 md:p-9">
          <p className="font-spec text-[11px] uppercase tracking-[0.16em] text-ink-mute">{p.without}</p>
          <ul className="mt-6 space-y-4">
            {p.sem.map((t) => (
              <li key={t} className="flex gap-3 text-ink-soft"><X className="mt-0.5 h-5 w-5 shrink-0 text-silver-400" />{t}</li>
            ))}
          </ul>
        </div>
      </Reveal>
      <Reveal delay={0.08}>
        <div className="lx-glass-mint lx-rim h-full rounded-[2rem] p-7 md:p-9">
          <p className="font-spec text-[11px] uppercase tracking-[0.16em] text-lagoon-700">{p.with}</p>
          <ul className="mt-6 space-y-4">
            {p.com.map((t) => (
              <li key={t} className="flex gap-3 text-ink"><Check className="mt-0.5 h-5 w-5 shrink-0 text-lagoon-600" />{t}</li>
            ))}
          </ul>
        </div>
      </Reveal>
    </div>
  );
}

function Features({ b }: { b: BeautyDict }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {b.features.items.map((f, i) => {
        const Icon = FEATURE_ICONS[i] ?? Check;
        return (
          <Reveal key={f.title} delay={(i % 3) * 0.07}>
            <div className="lx-glass lx-rim h-full rounded-[1.75rem] p-6">
              <span className="lx-btn-pearl flex h-11 w-11 items-center justify-center rounded-2xl text-lagoon-700"><Icon className="h-5 w-5" /></span>
              <p className="mt-5 text-[1.15rem] tracking-[-0.02em] text-ink">{f.title}</p>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{f.body}</p>
            </div>
          </Reveal>
        );
      })}
    </div>
  );
}

// Escolhe o modelo à esquerda e responde o funil de verdade no celular.
function Models({ b }: { b: BeautyDict }) {
  const [key, setKey] = useState<string>(BEAUTY_MODELS[0]?.key ?? "");
  const current = BEAUTY_MODELS.find((m) => m.key === key) ?? BEAUTY_MODELS[0];
  if (!current) return null;
  return (
    <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,.85fr)]">
      <div className="space-y-2">
        {BEAUTY_MODELS.map((m) => (
          <button
            key={m.key} onClick={() => setKey(m.key)} aria-pressed={m.key === current.key}
            className={cn("flex w-full items-center gap-4 rounded-[1.4rem] p-3 text-left transition-all", m.key === current.key ? "lx-glass lx-rim" : "hover:bg-white/55")}
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl" style={{ background: `linear-gradient(135deg, ${m.spec.accent}, ${m.spec.accent}cc)` }}>{m.spec.emoji}</span>
            <span className="min-w-0">
              <span className="block truncate text-[1.05rem] tracking-[-0.02em] text-ink">{b.models.labels[m.key]?.[0] ?? m.spec.specialty}</span>
              <span className="block truncate text-sm text-ink-mute">{b.models.labels[m.key]?.[1] ?? m.spec.procedure}</span>
            </span>
            <ArrowRight className={cn("ml-auto h-4 w-4 shrink-0 transition-opacity", m.key === current.key ? "text-lagoon-600 opacity-100" : "opacity-0")} />
          </button>
        ))}
      </div>
      <Reveal y={40}>
        <div className="relative mx-auto w-full max-w-[340px]">
          <div className="lx-glass-mint absolute -inset-6 -rotate-3 rounded-[3.2rem] md:-inset-10" />
          <div className="lx-rim relative rounded-[2.8rem] bg-gradient-to-b from-white to-silver-100 p-2.5 shadow-[0_50px_100px_-40px_rgba(10,76,77,.55)]">
            <div className="absolute left-1/2 top-4 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-ink/90" />
            <div data-lenis-prevent className="h-[600px] overflow-y-auto overflow-x-hidden rounded-[2.3rem] bg-white ring-1 ring-silver-200 [&>div]:!min-h-full">
              <FlowRunner key={current.key} flow={current.flow} preview theme={{ primaryColor: current.spec.accent }} />
            </div>
          </div>
          <div className="lx-glass lx-rim absolute -left-4 -top-5 z-20 flex -rotate-[6deg] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-ink md:-left-12">
            <MousePointerClick className="h-3.5 w-3.5 text-lagoon-600" /> {b.models.tryIt}
          </div>
        </div>
      </Reveal>
    </div>
  );
}

function FinalCta({ b }: { b: BeautyDict }) {
  const f = b.final;
  return (
    <Reveal>
      <div className="lx-glass-mint lx-rim relative overflow-hidden rounded-[2.5rem] px-6 py-16 md:px-16 md:py-20">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/60 blur-3xl" />
        <div className="relative grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <Title text={f.title} className="max-w-2xl text-[2.6rem] leading-[1.02] md:text-[4rem]" />
            <p className="mt-5 max-w-xl text-lg text-ink-soft">{f.sub}</p>
            <Link href={SIGNUP} className="lx-btn group mt-9 inline-flex items-center justify-center gap-2 rounded-full px-7 py-4 text-base font-medium">
              {f.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <p className="mt-6 flex items-center gap-1.5 text-sm text-ink-mute"><ShieldCheck className="h-4 w-4" /> {f.note}</p>
          </div>
          <GlassMark size={220} className="mx-auto hidden md:block" />
        </div>
      </div>
    </Reveal>
  );
}

function Footer({ b }: { b: BeautyDict }) {
  const { lang } = useSite();
  const ft = b.footer;
  return (
    <footer className="mt-24 border-t border-white/80 bg-white/40 backdrop-blur">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-6 py-14 md:flex-row md:items-start md:justify-between">
        <div>
          <ClivaLogo size={30} wordmarkClassName="font-tight text-xl font-medium tracking-[-0.03em] text-ink" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-soft">{ft.tagline}</p>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-soft">
          <li><a href={SITE_PATH[lang]} className="hover:text-lagoon-700">{ft.health}</a></li>
          <li><Link href="/login" className="hover:text-lagoon-700">{ft.login}</Link></li>
          <li><Link href={SIGNUP} className="hover:text-lagoon-700">{ft.signup}</Link></li>
          <li><a href="mailto:suporte@cliva.app" className="hover:text-lagoon-700">suporte@cliva.app</a></li>
        </ul>
      </div>
      <div className="border-t border-white/80 py-6 text-center font-spec text-[11px] text-ink-mute">© {new Date().getFullYear()} Cliva. {ft.rights}<CookiesLink lang={lang} className="ml-3 underline-offset-2 hover:text-ink hover:underline" /></div>
    </footer>
  );
}

// Página de beleza: mesma Cliva, falando com salão, cílios, sobrancelha, unhas e barbearia.
export function BeautyContent({ b }: { b: BeautyDict }) {
  return (
    <>
      <SmoothScroll />
      <Nav b={b} />
      <main>
        <Hero b={b} />

        <section id="como" className={SECTION}>
          <SectionHead title={b.pain.title} />
          <div className="mt-12"><Pain b={b} /></div>
        </section>

        <section className={SECTION}>
          <SectionHead title={b.features.title} sub={b.features.sub} />
          <div className="mt-14"><Features b={b} /></div>
        </section>

        <section id="modelos" className={SECTION}>
          <SectionHead title={b.models.title} sub={b.models.sub} />
          <div className="mt-14"><Models b={b} /></div>
        </section>

        <section id="planos" className={SECTION}>
          <SectionHead title={b.pricing.title} sub={b.pricing.sub} center />
          <div className="mt-14"><Pricing segment="beleza" signupQuery="&segmento=beleza" /></div>
        </section>

        <section id="faq" className={SECTION}>
          <SectionHead title={b.faq.title} center />
          <div className="mt-12"><Faq /></div>
        </section>

        <section className={SECTION}><FinalCta b={b} /></section>
      </main>
      <Footer b={b} />
    </>
  );
}
