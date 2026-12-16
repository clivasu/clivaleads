"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

// Proteção contra robôs no login, no cadastro e no "esqueci minha senha"
// (Cloudflare Turnstile, quase sempre invisível). Só aparece com a chave
// pública em NEXT_PUBLIC_TURNSTILE_SITE_KEY. O Supabase confere o token quando
// a proteção estiver ligada em Authentication > Attack Protection.
// Ordem para ligar sem travar ninguém: chave na Vercel, publicar, e só então
// ligar no Supabase com a chave secreta.

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
export const captchaOn = TURNSTILE_SITE_KEY.length > 0;

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

let loading: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error("turnstile")); };
    document.head.appendChild(s);
  });
  return loading;
}

export interface TurnstileHandle { reset: () => void }

// O token vale para uma tentativa só: depois de cada envio, chame reset().
export const Turnstile = forwardRef<TurnstileHandle, { onToken: (token: string) => void; lang?: string; className?: string }>(
  function Turnstile({ onToken, lang, className }, ref) {
    const box = useRef<HTMLDivElement>(null);
    const widget = useRef<string | null>(null);
    const cb = useRef(onToken);
    useEffect(() => { cb.current = onToken; }, [onToken]);

    useImperativeHandle(ref, () => ({
      reset: () => {
        cb.current("");
        if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
      },
    }), []);

    useEffect(() => {
      if (!captchaOn) return;
      let alive = true;
      loadScript().then(() => {
        if (!alive || !box.current || !window.turnstile || widget.current) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: "interaction-only",
          size: "flexible",
          language: lang ?? "auto",
          callback: (t: string) => cb.current(t),
          "expired-callback": () => cb.current(""),
          "error-callback": () => cb.current(""),
        });
      }).catch(() => cb.current(""));
      return () => {
        alive = false;
        if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
        widget.current = null;
      };
    }, [lang]);

    if (!captchaOn) return null;
    return <div ref={box} className={className} />;
  },
);
