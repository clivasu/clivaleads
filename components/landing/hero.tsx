"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Mail, CalendarDays, MessageCircle, Crown } from "lucide-react";
import { GlassMark, MetalRing, Spec, Title } from "@/components/landing/glass";

const EASE = [0.22, 1, 0.36, 1] as const;

// Notificações de exemplo (simulação da interface, nomes fictícios).
const TOASTS = [
  { name: "Juliana", proc: "Harmonização facial", score: 87 },
  { name: "Renata", proc: "Protocolo de emagrecimento", score: 74 },
  { name: "Beatriz", proc: "Laser de vasinhos", score: 91 },
  { name: "Camila", proc: "Bioestimulador", score: 66 },
];

const MODULES = ["Funis de pré-atendimento", "Link na bio", "Agenda", "Pacientes", "Ecossistema de vendas"];

const enter = (d: number) => ({ initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay: d, ease: EASE } });

export function Hero() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((v) => (v + 1) % TOASTS.length), 3800);
    return () => clearInterval(id);
  }, []);
  const toast = TOASTS[t];

  const start = (e: React.FormEvent) => {
    e.preventDefault();
    try { if (email.trim()) sessionStorage.setItem("cliva_signup_email", email.trim()); } catch { /* sem armazenamento */ }
    router.push("/login?cadastro=1");
  };

  return (
    <section className="relative overflow-hidden pb-10 pt-12 md:pb-16 md:pt-20">
      {/* faixa de luz diagonal, como reflexo em vidro */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[60rem] w-[28rem] -translate-x-1/2 rotate-[28deg] bg-gradient-to-b from-white/0 via-white/70 to-white/0 blur-2xl" />

      <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] lg:gap-6">
        <div className="min-w-0">
          <motion.div {...enter(0)}><Spec>Pré-atendimento, agenda e vendas para clínicas</Spec></motion.div>

          <motion.div {...enter(0.08)}>
            <Title as="h1" text="Do primeiro clique ao paciente que |volta|." className="mt-6 text-[3rem] leading-[0.98] sm:text-[4.2rem] lg:text-[5.4rem]" />
          </motion.div>

          <motion.p {...enter(0.2)} className="mt-7 max-w-xl text-lg leading-relaxed text-ink-soft">
            Funis que qualificam o paciente antes do WhatsApp, agenda por profissional e um Ecossistema de vendas que
            mostra quem vendeu, qual médico dá lucro e quanto falta para a meta do mês.
          </motion.p>

          <motion.form {...enter(0.3)} onSubmit={start} className="lx-glass lx-rim mt-9 flex max-w-lg flex-col gap-2 rounded-[1.6rem] p-2 sm:flex-row sm:rounded-full">
            <label className="flex flex-1 items-center gap-2.5 px-4">
              <Mail className="h-4 w-4 shrink-0 text-ink-mute" />
              <span className="sr-only">Seu e-mail</span>
              <input
                type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Seu melhor e-mail" autoComplete="email"
                className="h-12 w-full bg-transparent text-base text-ink outline-none placeholder:text-ink-mute"
              />
            </label>
            <button className="lx-btn group flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[0.95rem] font-medium">
              Testar 7 dias grátis <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          </motion.form>
          <motion.p {...enter(0.36)} className="mt-3.5 pl-2 text-sm text-ink-mute">
            Nada é cobrado nos 7 primeiros dias. Cancele quando quiser.
          </motion.p>

          <motion.ul {...enter(0.44)} className="mt-10 flex flex-wrap gap-2" aria-label="O que vem no Cliva">
            {MODULES.map((m) => (
              <li key={m} className="lx-glass-soft rounded-full px-3.5 py-1.5 text-[0.82rem] text-ink-soft">{m}</li>
            ))}
          </motion.ul>
        </div>

        {/* objeto de vidro + cartões flutuantes */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 1.1, delay: 0.15, ease: EASE }}
          className="relative mx-auto flex h-[360px] w-full max-w-[560px] items-center justify-center sm:h-[480px] lg:h-[560px]"
        >
          {/* placas de vidro atrás do logo */}
          <div className="lx-glass-soft absolute left-[6%] top-[14%] h-[58%] w-[44%] -rotate-[8deg] rounded-[2.4rem]" />
          <div className="lx-glass-mint absolute bottom-[12%] right-[4%] h-[46%] w-[40%] rotate-[7deg] rounded-[2.2rem]" />

          <GlassMark size={300} className="sm:hidden" />
          <GlassMark size={400} className="hidden sm:block" />

          {/* lead chegando */}
          <div className="absolute -bottom-2 left-1/2 z-20 w-[min(17rem,88%)] -translate-x-1/2 sm:bottom-[1%] sm:left-0 sm:translate-x-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={t}
                initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="lx-glass lx-rim rounded-2xl p-3.5"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mint-100 to-mint-200 text-sm font-medium text-lagoon-700">{toast.name[0]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">Novo lead · {toast.name}</p>
                    <p className="truncate text-xs text-ink-mute">{toast.proc}</p>
                  </div>
                  <span className="font-spec rounded-full bg-mint-50 px-2 py-0.5 text-[11px] font-medium text-lagoon-700 ring-1 ring-mint-200">{toast.score}</span>
                </div>
                <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-lagoon-600">
                  <MessageCircle className="h-3 w-3" /> Chegou no WhatsApp com o caso explicado
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* meta do mês */}
          <motion.div
            initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9, duration: 0.7, ease: EASE }}
            className="lx-glass lx-rim absolute left-0 top-[6%] z-20 hidden items-center gap-3 rounded-2xl p-3 pr-4 sm:flex"
          >
            <MetalRing value={0.82} size={48} stroke={5}><span className="font-spec text-[11px] font-medium text-ink">82%</span></MetalRing>
            <div>
              <p className="font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute">Meta do mês</p>
              <p className="text-sm font-medium text-ink">R$ 410 mil de R$ 500 mil</p>
            </div>
          </motion.div>

          {/* agenda */}
          <motion.div
            initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.05, duration: 0.7, ease: EASE }}
            className="lx-glass lx-rim absolute bottom-[3%] right-0 z-20 hidden w-56 rounded-2xl p-3.5 md:block"
          >
            <p className="flex items-center gap-1.5 font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute"><CalendarDays className="h-3 w-3" /> Agenda de hoje</p>
            {[["14:30", "Consulta dermatológica"], ["15:10", "Retorno endocrinológico"]].map(([h, p], i) => (
              <div key={h} className="mt-2.5 flex items-center gap-2.5">
                <span className={`h-7 w-1 rounded-full ${i ? "bg-silver-300" : "lx-metal-bar"}`} />
                <div className="min-w-0">
                  <p className="font-spec text-[11px] text-lagoon-700">{h}</p>
                  <p className="truncate text-xs text-ink">{p}</p>
                </div>
              </div>
            ))}
          </motion.div>

          {/* quem mais vendeu */}
          <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2, duration: 0.7, ease: EASE }}
            className="lx-glass lx-rim absolute right-[1%] top-[3%] z-20 hidden items-center gap-2.5 rounded-full py-2 pl-2 pr-4 lg:flex"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-amber-100 to-amber-200 text-amber-700"><Crown className="h-3.5 w-3.5" /></span>
            <span className="text-xs text-ink"><b className="font-medium">Carla</b> foi quem mais vendeu</span>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
