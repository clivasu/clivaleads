import type { Metadata } from "next";
import { Inter_Tight, Instrument_Serif, Geist_Mono } from "next/font/google";
import { Snow } from "@/components/brand/snow";
import { SiteI18n } from "@/components/landing/site-i18n";
import { BeautyContent } from "@/components/landing/beauty-page";
import { LOCALE_TAG, type Locale } from "@/lib/i18n/config";
import { siteDicts } from "@/lib/i18n/site";
import { SiteTracking } from "@/components/site/site-tracking";
import { BEAUTY_PATH, beautyDicts } from "@/lib/i18n/site/beauty";

const tight = Inter_Tight({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--font-tight" });
const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-accent" });
const spec = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-spec" });

export function beautyMetadata(lang: Locale): Metadata {
  const m = beautyDicts[lang].meta;
  return {
    title: m.title,
    description: m.description,
    alternates: {
      canonical: BEAUTY_PATH[lang],
      languages: { "pt-BR": BEAUTY_PATH.pt, en: BEAUTY_PATH.en, es: BEAUTY_PATH.es, "x-default": BEAUTY_PATH.pt },
    },
    openGraph: { title: m.title, description: m.description, images: ["/cliva-hero.webp"], locale: LOCALE_TAG[lang].replace("-", "_") },
  };
}

// Página de beleza numa língua. Usada em /beleza, /en/beauty e /es/belleza.
export function BeautyLanding({ lang }: { lang: Locale }) {
  const b = beautyDicts[lang];
  // Planos e dúvidas reaproveitam os componentes do site, com as perguntas da beleza.
  const dict = { ...siteDicts[lang], faq: b.faq.items };
  return (
    <SiteI18n lang={lang} dict={dict}>
      <div className={`${tight.variable} ${accent.variable} ${spec.variable} lx-page lx-grain min-h-screen overflow-x-clip font-tight text-ink antialiased selection:bg-mint-200/70`}>
        <Snow className="z-40" fadeOnScroll />
        <BeautyContent b={b} />
        <SiteTracking lang={lang} watchPlans />
      </div>
    </SiteI18n>
  );
}
