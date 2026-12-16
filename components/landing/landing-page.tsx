import { Inter_Tight, Instrument_Serif, Geist_Mono } from "next/font/google";
import { SmoothScroll, Reveal } from "@/components/landing/motion";
import { LandingNav } from "@/components/landing/nav";
import { Hero } from "@/components/landing/hero";
import { SectionHead } from "@/components/landing/glass";
import { ProductWindow, SpecRow, Fronts } from "@/components/landing/product";
import { Ecosystem } from "@/components/landing/ecosystem";
import { FunnelSteps, LivePhone } from "@/components/landing/funnels";
import { Audience, Models } from "@/components/landing/sections";
import { Comparison, Pricing, Faq, FinalCta, Footer, StickyCta } from "@/components/landing/closing";
import { Snow } from "@/components/brand/snow";
import { SiteI18n } from "@/components/landing/site-i18n";
import { SiteTracking } from "@/components/site/site-tracking";
import type { Locale } from "@/lib/i18n/config";
import { siteDicts } from "@/lib/i18n/site";

// Tipografia só da landing: grotesca fina, serifa itálica de acento e mono de ficha técnica.
const tight = Inter_Tight({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--font-tight" });
const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-accent" });
const spec = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-spec" });

const SECTION = "mx-auto max-w-[1240px] px-6 pt-28 md:pt-40";

// A landing inteira numa língua. Usada em / (pt), /en e /es.
export function LandingPage({ lang }: { lang: Locale }) {
  const s = siteDicts[lang];
  const h = s.sections;
  return (
    <SiteI18n lang={lang} dict={s}>
    <div className={`${tight.variable} ${accent.variable} ${spec.variable} lx-page lx-grain min-h-screen overflow-x-clip font-tight text-ink antialiased selection:bg-mint-200/70`}>
      <SmoothScroll />
      <Snow className="z-40" fadeOnScroll />
      <LandingNav />

      <main>
        <Hero />

        {/* o produto por dentro */}
        <section id="produto" className="mx-auto max-w-[1240px] px-6 pt-10 md:pt-16">
          <Reveal y={50}><ProductWindow /></Reveal>
          <Reveal delay={0.1}><div className="mt-4"><SpecRow /></div></Reveal>
        </section>

        <section className={SECTION}>
          <SectionHead
            title={h.connected.title}
            sub={h.connected.sub}
          />
          <div className="mt-14"><Fronts /></div>
        </section>

        <section id="ecossistema" className={SECTION}>
          <SectionHead
            title={h.ecosystem.title}
            sub={h.ecosystem.sub}
          />
          <div className="mt-14"><Ecosystem /></div>
        </section>

        <section id="funis" className={SECTION}>
          <div className="grid items-center gap-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,.85fr)]">
            <div>
              <SectionHead
                title={h.funnels.title}
                sub={h.funnels.sub}
              />
              <FunnelSteps />
            </div>
            <Reveal y={40}><LivePhone /></Reveal>
          </div>
        </section>

        <section id="modelos" className={SECTION}>
          <SectionHead
            title={h.models.title}
            sub={h.models.sub}
          />
          <div className="mt-14"><Models /></div>
        </section>

        <section className={SECTION}>
          <SectionHead title={h.audience.title} center />
          <div className="mt-12"><Audience /></div>
        </section>

        <section className="mx-auto max-w-5xl px-6 pt-28 md:pt-40">
          <SectionHead title={h.comparison.title} center />
          <div className="mt-12"><Comparison /></div>
        </section>

        <section id="planos" className={SECTION}>
          <SectionHead title={h.pricing.title} sub={h.pricing.sub} center />
          <div className="mt-14"><Pricing /></div>
        </section>

        <section id="faq" className={SECTION}>
          <SectionHead title={h.faq.title} center />
          <div className="mt-12"><Faq /></div>
        </section>

        <section className={SECTION}>
          <FinalCta />
        </section>
      </main>

      <Footer />
      <StickyCta />
      <SiteTracking lang={lang} watchPlans />
    </div>
    </SiteI18n>
  );
}
