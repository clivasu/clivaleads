import { AppI18n } from "@/components/i18n/app-i18n";
import { isLocale } from "@/lib/i18n/config";
import { LoginForm } from "./login-form";

// ?lang=es abre o cadastro em espanhol mesmo com o navegador em outra língua
// (o proxy guarda a escolha no cookie para o painel seguir nela).
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  const { lang } = await searchParams;
  return <AppI18n locale={isLocale(lang) ? lang : undefined}><LoginForm /></AppI18n>;
}
