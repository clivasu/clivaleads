import { I18nProvider } from "@/components/i18n/provider";
import { getLocale } from "@/lib/i18n/server";
import { appDicts } from "@/lib/i18n/app";
import type { Locale } from "@/lib/i18n/config";

// Envolve uma tela do sistema com a língua da pessoa (cookie ou navegador).
// `locale` força uma língua (ex.: ?lang=es no link do cadastro).
export async function AppI18n({ children, locale: forced }: { children: React.ReactNode; locale?: Locale }) {
  const locale = forced ?? (await getLocale());
  return <I18nProvider locale={locale} dict={appDicts[locale]}>{children}</I18nProvider>;
}
