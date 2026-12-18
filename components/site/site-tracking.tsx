"use client";

import { useEffect, useState } from "react";
import {
  CONSENT_EVENT, OPEN_CONSENT_EVENT, pageview, readConsent, saveConsent, setSiteLang, track, trackingOnFor,
  type Consent, type SiteEvent, type SiteLang,
} from "@/lib/site-tracking";

// Aviso de cookies + rastreamento do site da Cliva (veja lib/site-tracking.ts).
// Vai só nas telas públicas (site, login, planos) e no retorno do pagamento:
// nunca dentro do painel da clínica.

type Lang = SiteLang;
const TEXT: Record<Lang, { body: string; accept: string; decline: string; label: string }> = {
  pt: { body: "Usamos cookies para medir as visitas e melhorar nossos anúncios. Nada é ativado sem o seu ok.", accept: "Aceitar", decline: "Recusar", label: "Aviso de cookies" },
  en: { body: "We use cookies to measure visits and improve our ads. Nothing is turned on without your OK.", accept: "Accept", decline: "Decline", label: "Cookie notice" },
  es: { body: "Usamos cookies para medir las visitas y mejorar nuestros anuncios. Nada se activa sin tu permiso.", accept: "Aceptar", decline: "Rechazar", label: "Aviso de cookies" },
};

// pageView=false: só os eventos da tela, sem contar visita (volta do pagamento no painel).
export function SiteTracking({ lang = "pt", watchPlans = false, events = [], pageView = true }: { lang?: Lang; watchPlans?: boolean; events?: SiteEvent[]; pageView?: boolean }) {
  const [choice, setChoice] = useState<Consent | null | "unknown">("unknown");
  const evKey = JSON.stringify(events);
  const trackingOn = trackingOnFor(lang);
  // antes dos efeitos abaixo: o pixel da Meta e o DN.IA olham a língua da tela
  setSiteLang(lang);

  // resposta guardada + reabrir pelo link "Cookies" do rodapé
  useEffect(() => {
    if (!trackingOn) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura única do localStorage na montagem
    setChoice(readConsent());
    const onSet = (e: Event) => setChoice((e as CustomEvent<Consent>).detail);
    const onOpen = () => setChoice(null);
    window.addEventListener(CONSENT_EVENT, onSet);
    window.addEventListener(OPEN_CONSENT_EVENT, onOpen);
    return () => { window.removeEventListener(CONSENT_EVENT, onSet); window.removeEventListener(OPEN_CONSENT_EVENT, onOpen); };
  }, [trackingOn]);

  // visita da página (espera o "Aceitar" se ainda não respondeu)
  useEffect(() => { if (pageView && choice === "granted") pageview(); }, [choice, pageView]);

  // eventos desta tela (ficam esperando a resposta do aviso)
  useEffect(() => {
    if (!trackingOn) return;
    for (const e of JSON.parse(evKey) as SiteEvent[]) track(e);
  }, [evKey, trackingOn]);

  // "viu os planos": quando a seção #planos aparece na tela
  useEffect(() => {
    if (!trackingOn || !watchPlans) return;
    const el = document.getElementById("planos");
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((list) => {
      if (list.some((x) => x.isIntersecting)) { track({ name: "view_plans" }); io.disconnect(); }
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [watchPlans, trackingOn]);

  if (!trackingOn || choice !== null) return null;
  const t = TEXT[lang] ?? TEXT.pt;
  return (
    <div role="dialog" aria-label={t.label}
      className="fixed inset-x-3 bottom-3 z-[90] mx-auto flex max-w-xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 text-sm text-slate-700 shadow-xl backdrop-blur sm:flex-row sm:items-center">
      <p className="flex-1 leading-snug">{t.body}</p>
      <div className="flex shrink-0 gap-2">
        <button type="button" onClick={() => saveConsent("denied")}
          className="rounded-xl border border-slate-200 px-4 py-2 font-medium text-slate-600 hover:bg-slate-50">{t.decline}</button>
        <button type="button" onClick={() => saveConsent("granted")}
          className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700">{t.accept}</button>
      </div>
    </div>
  );
}

// Link do rodapé para rever a escolha.
export function CookiesLink({ className, lang = "pt" }: { className?: string; lang?: Lang }) {
  if (!trackingOnFor(lang)) return null;
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}>
      Cookies
    </button>
  );
}
