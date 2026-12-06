"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { LOCALES, LOCALE_NAME, LOCALE_TAG, type Locale } from "@/lib/i18n/config";
import { saveLocaleCookie } from "@/lib/i18n/cookie";
import { useI18n } from "@/components/i18n/provider";
import { cn } from "@/lib/utils";

// Seletor de língua do sistema. Guarda a escolha e recarrega os textos.
export function LanguageSelect({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const change = (l: Locale) => {
    saveLocaleCookie(l);
    document.documentElement.lang = LOCALE_TAG[l];
    start(() => router.refresh());
  };
  return (
    <label className={cn("relative flex items-center gap-2 text-sm text-slate-600", pending && "opacity-60", className)} title={t.shell.language}>
      <Globe className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
      <span className="sr-only">{t.shell.language}</span>
      <select
        value={locale}
        onChange={(e) => change(e.target.value as Locale)}
        disabled={pending}
        className={cn("min-w-0 flex-1 cursor-pointer appearance-none rounded-lg bg-transparent py-1 pr-5 font-medium outline-none focus-visible:ring-2 focus-visible:ring-emerald-300", compact && "w-12 flex-none")}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>{compact ? l.toUpperCase() : LOCALE_NAME[l]}</option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-1 text-[10px] text-slate-400" aria-hidden>▾</span>
    </label>
  );
}
