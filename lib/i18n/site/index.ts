import type { Locale } from "@/lib/i18n/config";
import { sitePt, type SiteDict } from "@/lib/i18n/site/pt";
import { siteEn } from "@/lib/i18n/site/en";
import { siteEs } from "@/lib/i18n/site/es";

export type { SiteDict };
export const siteDicts: Record<Locale, SiteDict> = { pt: sitePt, en: siteEn, es: siteEs };
