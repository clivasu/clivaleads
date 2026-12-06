"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LANG_COOKIE, isLocale, type Locale } from "@/lib/i18n/config";

// Página 404 estática: a língua vem do caminho (/en, /es) ou do cookie.
const TEXT: Record<Locale, { msg: string; back: string; home: string }> = {
  pt: { msg: "Funil ou página não encontrada.", back: "Voltar ao início", home: "/" },
  en: { msg: "Funnel or page not found.", back: "Back to home", home: "/en" },
  es: { msg: "Embudo o página no encontrada.", back: "Volver al inicio", home: "/es" },
};

export default function NotFound() {
  const [lang, setLang] = useState<Locale>("pt");
  useEffect(() => {
    const m = /^\/(en|es)(\/|$)/.exec(location.pathname)?.[1];
    const c = new RegExp(`(?:^|; )${LANG_COOKIE}=(\\w+)`).exec(document.cookie)?.[1];
    const l = m ?? c;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- língua só é conhecida no navegador
    if (isLocale(l)) setLang(l);
  }, []);
  const t = TEXT[lang];
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-6 text-center">
      <p className="text-5xl font-bold text-slate-900">404</p>
      <p className="text-slate-500">{t.msg}</p>
      <Link href={t.home}>
        <Button variant="outline">{t.back}</Button>
      </Link>
    </div>
  );
}
