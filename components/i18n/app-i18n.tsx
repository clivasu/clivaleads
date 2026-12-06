import { I18nProvider } from "@/components/i18n/provider";
import { getAppDict, getLocale } from "@/lib/i18n/server";

// Envolve uma tela do sistema com a língua da pessoa (cookie ou navegador).
export async function AppI18n({ children }: { children: React.ReactNode }) {
  const [locale, dict] = await Promise.all([getLocale(), getAppDict()]);
  return <I18nProvider locale={locale} dict={dict}>{children}</I18nProvider>;
}
