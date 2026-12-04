"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
import { GlassMark, Title } from "@/components/landing/glass";
import { ClivaLogo } from "@/components/brand/logo";
import { staffLogin } from "@/lib/actions/staff-portal";
import { callName } from "@/lib/staff/portal-shared";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;
const LEN = 6;

// Fundo comum: faixa de luz e placas de vidro, como no site.
function Backdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute -top-40 left-1/2 h-[60rem] w-[26rem] -translate-x-1/2 rotate-[28deg] bg-gradient-to-b from-white/0 via-white/70 to-white/0 blur-2xl" />
      <div className="lx-glass-soft absolute -left-24 top-[18%] h-72 w-72 -rotate-[10deg] rounded-[3rem] opacity-80 md:left-[8%]" />
      <div className="lx-glass-mint absolute -right-20 bottom-[10%] h-80 w-64 rotate-[8deg] rounded-[3rem] opacity-80 md:right-[10%]" />
    </div>
  );
}

function Footer() {
  return (
    <p className="relative mt-10 flex items-center justify-center gap-2 text-xs text-ink-mute">
      <ClivaLogo size={18} wordmarkClassName="font-tight text-[0.8rem] font-medium tracking-[-0.02em] text-ink-soft" /> · Área da equipe
    </p>
  );
}

export function StaffNotice({ title, body }: { title: string; body: string }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-5 py-16">
      <Backdrop />
      <div className="relative w-full max-w-md text-center">
        <div className="mx-auto flex w-fit justify-center"><GlassMark size={120} interactive={false} /></div>
        <div className="lx-glass lx-rim mt-8 rounded-[2rem] p-8">
          <h1 className="text-2xl font-light tracking-[-0.03em] text-ink">{title}</h1>
          <p className="mt-3 text-[0.95rem] leading-relaxed text-ink-soft">{body}</p>
        </div>
        <Footer />
      </div>
    </main>
  );
}

export function StaffLogin({ token, name, orgName, orgLogo, roleLabel, hint }: {
  token: string; name: string; orgName: string; orgLogo: string | null; roleLabel: string; hint?: string;
}) {
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(Array(LEN).fill(""));
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [pending, start] = useTransition();
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const first = callName(name) || name;

  useEffect(() => { refs.current[0]?.focus(); }, []);

  const submit = (code: string) => {
    if (code.length !== LEN || pending) return;
    setError(null);
    start(async () => {
      const r = await staffLogin(token, code).catch(() => ({ ok: false, error: "Sem conexão. Tente de novo." }));
      if (r.ok) { router.refresh(); return; }
      setError(r.error ?? "Código incorreto.");
      setShake((s) => s + 1);
      setDigits(Array(LEN).fill(""));
      requestAnimationFrame(() => refs.current[0]?.focus());
    });
  };

  const put = (i: number, raw: string) => {
    const only = raw.replace(/\D/g, "");
    if (!only) { setDigits((d) => d.map((x, k) => (k === i ? "" : x))); return; }
    const next = [...digits];
    for (let k = 0; k < only.length && i + k < LEN; k++) next[i + k] = only[k];
    setDigits(next);
    const pos = Math.min(LEN - 1, i + only.length);
    refs.current[pos]?.focus();
    if (next.every(Boolean)) submit(next.join(""));
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center px-5 py-14">
      <Backdrop />
      <div className="relative w-full max-w-[440px]">
        <motion.div initial={{ opacity: 0, y: 18, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.9, ease: EASE }}
          className="mx-auto flex w-fit justify-center">
          <GlassMark size={132} />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.12, ease: EASE }}
          className="lx-glass lx-rim mt-8 rounded-[2.2rem] p-7 sm:p-9">
          <div className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2.5">
              {orgLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={orgLogo} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-white" />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mint-100 to-mint-200 text-sm font-medium text-lagoon-700">{orgName[0]}</span>
              )}
              <span className="truncate text-sm text-ink-soft">{orgName}</span>
            </span>
            <span className="shrink-0 rounded-full bg-white/70 px-3 py-1 font-spec text-[10px] uppercase tracking-[0.14em] text-lagoon-700 ring-1 ring-mint-200">{roleLabel}</span>
          </div>

          <Title as="h1" text={`Olá, |${first}|.`} className="mt-7 text-[2.6rem] leading-[1] sm:text-[3rem]" />
          <p className="mt-3 text-[0.98rem] leading-relaxed text-ink-soft">Digite o código de 6 números que a clínica te enviou para abrir a sua área.</p>

          <form onSubmit={(e) => { e.preventDefault(); submit(digits.join("")); }} className="mt-7">
            <motion.div key={shake} animate={shake ? { x: [0, -9, 9, -6, 6, 0] } : undefined} transition={{ duration: 0.4 }}
              className="flex justify-between gap-2" role="group" aria-label="Código de acesso">
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => { refs.current[i] = el; }}
                  value={d}
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  aria-label={`Número ${i + 1} de 6`}
                  maxLength={LEN}
                  disabled={pending}
                  onChange={(e) => put(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" && !digits[i] && i > 0) { refs.current[i - 1]?.focus(); setDigits((x) => x.map((v, k) => (k === i - 1 ? "" : v))); }
                    if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
                    if (e.key === "ArrowRight" && i < LEN - 1) refs.current[i + 1]?.focus();
                  }}
                  onFocus={(e) => e.currentTarget.select()}
                  className={cn(
                    "h-14 w-full min-w-0 rounded-2xl border bg-white/75 text-center font-spec text-2xl text-ink shadow-[inset_0_1px_0_rgba(255,255,255,.9),0_10px_24px_-18px_rgba(10,76,77,.45)] outline-none transition sm:h-16",
                    error ? "border-rose-200" : "border-silver-200 focus:border-mint-400 focus:ring-4 focus:ring-mint-200/50",
                    d && "border-mint-300 bg-white",
                  )}
                />
              ))}
            </motion.div>

            <p aria-live="polite" className={cn("mt-3 min-h-[1.25rem] text-sm", error ? "text-rose-600" : "text-ink-mute")}>
              {error ?? hint ?? ""}
            </p>

            <button disabled={pending || digits.some((d) => !d)} className="lx-btn group mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full text-[0.95rem] font-medium disabled:opacity-60">
              {pending ? "Conferindo…" : <>Entrar <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></>}
            </button>
          </form>

          <div className="lx-hair mt-7" />
          <ul className="mt-5 space-y-2 text-[0.82rem] text-ink-mute">
            <li className="flex gap-2"><LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lagoon-600" /> O código vale só para este link. Não compartilhe.</li>
            <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lagoon-600" /> Depois de 5 tentativas erradas, o acesso trava por 15 minutos.</li>
          </ul>
        </motion.div>
        <Footer />
      </div>
    </main>
  );
}
