"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { Check, Minus, Plus, ArrowRight, Sparkles, Link2, Globe, Code2, Download, CalendarDays, Network, ShieldCheck } from "lucide-react";
import { ClivaLogo } from "@/components/brand/logo";
import { Reveal } from "@/components/landing/motion";
import { GlassMark, Title } from "@/components/landing/glass";
import { cn } from "@/lib/utils";
import { PLANS, formatPrice, planLimits } from "@/lib/plans";

/* ============================ ANTES E DEPOIS ============================ */
export function Comparison() {
  const sem = ["Direct cheio de “quanto custa?”", "Ninguém sabe qual anúncio trouxe a paciente", "Oferta feita na consulta se perde no papel", "Retorno lembrado só quando alguém lembra", "Meta no achismo, sem saber quanto falta"];
  const com = ["Paciente chega com o caso explicado", "Origem e conversão de cada funil", "Cada oferta registrada com quem ofereceu", "Fila de follow-up com a mensagem pronta", "Meta com ritmo e projeção do mês"];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Reveal className="h-full">
        <div className="h-full rounded-[2rem] bg-white/35 p-8 ring-1 ring-silver-200">
          <p className="font-spec text-[11px] uppercase tracking-[0.16em] text-ink-mute">Sem o Cliva</p>
          <ul className="mt-6 space-y-4">
            {sem.map((s) => (
              <li key={s} className="flex items-center gap-3 text-ink-mute"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-silver-100 ring-1 ring-silver-200"><Minus className="h-3.5 w-3.5" /></span>{s}</li>
            ))}
          </ul>
        </div>
      </Reveal>
      <Reveal delay={0.1} className="h-full">
        <div className="lx-glass-mint lx-rim h-full rounded-[2rem] p-8">
          <p className="font-spec text-[11px] uppercase tracking-[0.16em] text-lagoon-700">Com o Cliva</p>
          <ul className="mt-6 space-y-4">
            {com.map((s) => (
              <li key={s} className="flex items-center gap-3 text-ink"><span className="lx-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-full"><Check className="h-3.5 w-3.5" /></span>{s}</li>
            ))}
          </ul>
        </div>
      </Reveal>
    </div>
  );
}

/* ============================ PLANOS ============================ */
const PLANOS = PLANS.map((p) => ({ ...p, price: formatPrice(p.priceCents), limits: planLimits(p) }));
const COMUM = [
  { icon: CalendarDays, l: "Agenda e pacientes" }, { icon: Network, l: "Ecossistema de vendas" }, { icon: Sparkles, l: "30+ blocos interativos" },
  { icon: Link2, l: "Link na bio com rastreio" }, { icon: Globe, l: "Domínio próprio" }, { icon: Code2, l: "Pixel e UTMs" }, { icon: Download, l: "Exportação de leads" },
];

export function Pricing() {
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-stretch">
        {PLANOS.map((p, i) => (
          <Reveal key={p.name} delay={i * 0.07} className="h-full">
            <div className={cn("lx-rim relative flex h-full flex-col rounded-[2rem] p-6", p.highlight ? "lx-glass-mint" : "lx-glass")}>
              <div className="flex items-center justify-between gap-2">
                <p className="whitespace-nowrap text-xl tracking-[-0.03em] text-ink">Cliva {p.name}</p>
                {p.highlight && <span className="lx-btn whitespace-nowrap rounded-full px-2.5 py-0.5 font-spec text-[10px] uppercase tracking-[0.1em]">Mais escolhido</span>}
              </div>
              <p className="mt-2 text-sm text-ink-soft">{p.desc}</p>
              <p className="mt-7 flex items-end gap-1">
                <span className="pb-2 text-base text-ink-mute">R$</span>
                <span className="text-[3.2rem] font-light leading-none tracking-[-0.06em] text-ink">{p.price}</span>
                <span className="pb-2 text-sm text-ink-mute">/mês</span>
              </p>
              <p className="mt-2 font-spec text-[11px] text-lagoon-700">7 dias grátis para testar</p>
              <div className="lx-hair my-6" />
              <ul className="space-y-3 text-sm">
                {p.limits.map(([l, on]) => (
                  <li key={l} className={cn("flex items-center gap-2.5", on ? "text-ink" : "text-ink-mute line-through decoration-silver-300")}>
                    {on ? <Check className="h-4 w-4 text-lagoon-600" /> : <Minus className="h-4 w-4" />} {l}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-8">
                <Link href={`/login?cadastro=1&plano=${p.key}`}
                  className={cn("flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-medium", p.highlight ? "lx-btn" : "lx-btn-pearl")}>
                  Começar teste grátis <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
      <Reveal delay={0.1}>
        <div className="lx-glass-soft mt-6 rounded-[2rem] p-6">
          <p className="text-center font-spec text-[11px] uppercase tracking-[0.16em] text-ink-mute">Todos os planos incluem</p>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
            {COMUM.map((c) => (
              <div key={c.l} className="flex flex-col items-center gap-2 text-center text-sm text-ink-soft">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 ring-1 ring-silver-200"><c.icon className="h-[18px] w-[18px] text-lagoon-600" /></span>{c.l}
              </div>
            ))}
          </div>
        </div>
      </Reveal>
    </div>
  );
}

/* ============================ FAQ ============================ */
const FAQS = [
  { q: "O que é o Ecossistema?", a: "É a área de vendas do Cliva. Você monta funis de venda por médico (consulta, upsell e downsell), registra as ofertas feitas na consulta e acompanha equipe, médicos e meta do mês em painéis que minimizam quando você não precisa deles." },
  { q: "Preciso saber programar ou contratar um designer?", a: "Não. Você escolhe um modelo, troca textos e imagens e publica. Tudo é visual, arrastando blocos." },
  { q: "Como o paciente chega ao meu WhatsApp?", a: "No fim do funil, o Cliva monta uma mensagem com as respostas da pessoa e abre o seu WhatsApp. Você recebe o contato já com nome, queixa e prazo, e pode agendar direto do lead." },
  { q: "A agenda substitui a que eu uso hoje?", a: "Pode substituir. A agenda do Cliva organiza horários por profissional e procedimento, guarda a ficha da paciente e liga cada consulta às ofertas e aos retornos." },
  { q: "Como funcionam os 7 dias grátis?", a: "Você cria a conta, escolhe o plano e cadastra o cartão. Nada é cobrado nos primeiros 7 dias. Se cancelar antes do fim do teste, não paga nada." },
  { q: "Os dados dos pacientes ficam seguros?", a: "Cada clínica tem a sua conta isolada, e os formulários pedem consentimento conforme a LGPD." },
  { q: "Posso trocar de plano depois?", a: "Pode. Comece no plano que fizer sentido e mude quando a agenda crescer, sem perder nada do que já criou." },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="lx-glass lx-rim mx-auto max-w-3xl rounded-[2rem] px-2">
      {FAQS.map((f, i) => (
        <div key={f.q} className={cn(i > 0 && "border-t border-silver-200/70")}>
          <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left">
            <span className="text-[1.05rem] tracking-[-0.02em] text-ink md:text-lg">{f.q}</span>
            <motion.span animate={{ rotate: open === i ? 45 : 0 }} className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", open === i ? "lx-btn" : "lx-btn-pearl")}>
              <Plus className="h-4 w-4" />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                <p className="px-5 pb-6 leading-relaxed text-ink-soft">{f.a}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

/* ============================ CTA FINAL + RODAPÉ ============================ */
export function FinalCta() {
  return (
    <Reveal>
      <div className="lx-glass-mint lx-rim relative overflow-hidden rounded-[2.5rem] px-6 py-16 md:px-16 md:py-20">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/60 blur-3xl" />
        <div className="relative grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <Title text="Sua próxima paciente está a |um link| de distância." className="max-w-2xl text-[2.6rem] leading-[1.02] md:text-[4rem]" />
            <p className="mt-5 max-w-xl text-lg text-ink-soft">Crie o primeiro funil hoje, receba o lead qualificado e acompanhe a venda até o retorno.</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/login?cadastro=1" className="lx-btn group flex items-center justify-center gap-2 rounded-full px-7 py-4 text-base font-medium">
                Testar 7 dias grátis <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <a href="#ecossistema" className="lx-btn-pearl flex items-center justify-center rounded-full px-7 py-4 text-base">Ver o Ecossistema</a>
            </div>
            <p className="mt-6 flex items-center gap-1.5 text-sm text-ink-mute"><ShieldCheck className="h-4 w-4" /> Sem código · Cancele quando quiser</p>
          </div>
          <GlassMark size={220} className="mx-auto hidden md:block" />
        </div>
      </div>
    </Reveal>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 border-t border-white/80 bg-white/40 backdrop-blur">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <ClivaLogo size={30} wordmarkClassName="font-tight text-xl font-medium tracking-[-0.03em] text-ink" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-soft">Pré-atendimento, agenda e vendas para clínicas de saúde e estética.</p>
        </div>
        {[
          { t: "Produto", l: [["Produto", "#produto"], ["Ecossistema", "#ecossistema"], ["Funis", "#funis"], ["Planos", "#planos"]] },
          { t: "Conta", l: [["Entrar", "/login"], ["Criar conta", "/login?cadastro=1"]] },
          { t: "Contato", l: [["suporte@cliva.app", "mailto:suporte@cliva.app"], ["Dúvidas frequentes", "#faq"]] },
        ].map((c) => (
          <div key={c.t}>
            <p className="font-spec text-[11px] uppercase tracking-[0.16em] text-ink-mute">{c.t}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
              {c.l.map(([l, h]) => <li key={l}><a href={h} className="hover:text-lagoon-700">{l}</a></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/80 py-6 text-center font-spec text-[11px] text-ink-mute">© {new Date().getFullYear()} Cliva. Todos os direitos reservados.</div>
    </footer>
  );
}

/* Pílula fixa embaixo que aparece depois do hero. */
export function StickyCta() {
  const { scrollY } = useScroll();
  const [show, setShow] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => {
    const nearEnd = v + window.innerHeight > document.documentElement.scrollHeight - 700;
    setShow(v > 760 && !nearEnd);
  });
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4"
        >
          <div className="lx-glass lx-rim flex items-center gap-3 rounded-full py-1.5 pl-4 pr-1.5">
            <span className="hidden text-sm text-ink-soft sm:block">Pré-atendimento, agenda e vendas</span>
            <Link href="/login?cadastro=1" className="lx-btn flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-medium">
              Testar 7 dias grátis <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
