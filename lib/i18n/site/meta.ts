import type { Metadata } from "next";
import { LOCALE_TAG, SITE_PATH, type Locale } from "@/lib/i18n/config";
import { siteDicts } from "@/lib/i18n/site";

// Metadados do site em cada língua, com os links hreflang entre as três.
export function siteMetadata(lang: Locale): Metadata {
  const m = siteDicts[lang].meta;
  return {
    title: m.title,
    description: m.description,
    alternates: {
      canonical: SITE_PATH[lang],
      languages: { "pt-BR": SITE_PATH.pt, en: SITE_PATH.en, es: SITE_PATH.es, "x-default": SITE_PATH.pt },
    },
    openGraph: {
      title: m.ogTitle,
      description: m.ogDescription,
      images: ["/cliva-hero.webp"],
      locale: LOCALE_TAG[lang].replace("-", "_"),
    },
  };
}
