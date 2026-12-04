"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, ArrowUpRight, Smartphone } from "lucide-react";
import { FlowRunner } from "@/components/flow-runner/flow-runner";
import { demoFlows } from "@/lib/demo-data";
import { SPECIALTIES, specialtyFlows } from "@/lib/specialty-templates";
import { Reveal } from "@/components/landing/motion";
import { cn } from "@/lib/utils";

/* ============================ PARA QUEM ============================ */
const AUDIENCE = [
  { k: "Estética", t: "Clínicas de estética e harmonização", d: "Qualifique quem quer toxina, preenchimento ou bioestimulador antes de passar valor, e monte o funil de venda do full face.", q: "Qual região mais te incomoda hoje?", o: ["Testa e olhos", "Bigode chinês", "Contorno do rosto"] },
  { k: "Dermatologia", t: "Dermatologistas", d: "Triagem de queixas de pele com fotos de antes e depois, e retorno lembrado na hora certa.", q: "Qual destas te incomoda mais?", o: ["Manchas", "Acne e marcas", "Flacidez"] },
  { k: "Endocrinologia", t: "Endocrinologia e emagrecimento", d: "Entenda objetivo e rotina antes da consulta e acompanhe quem fecha protocolo e quem precisa de retorno.", q: "Qual é o seu principal objetivo?", o: ["Emagrecer com saúde", "Equilibrar hormônios", "Melhorar exames"] },
  { k: "Cirurgia plástica", t: "Cirurgiões plásticos", d: "Separe curiosos de quem já quer operar e organize consultas, cirurgias e pós-operatório na mesma agenda.", q: "Em que momento você está?", o: ["Só pesquisando", "Quero agendar avaliação", "Já decidi operar"] },
  { k: "Odontologia", t: "Consultórios odontológicos", d: "Saiba quem precisa de implante, alinhador ou clareamento e o nível de urgência de cada caso.", q: "O que você quer resolver no seu sorriso?", o: ["Repor um dente", "Alinhar os dentes", "Deixar mais branco"] },
  { k: "Nutrição", t: "Nutricionistas", d: "Objetivo, rotina e disposição para acompanhamento antes da primeira consulta, com plano mensal para quem volta.", q: "O que te trouxe até aqui?", o: ["Emagrecer", "Ganhar massa", "Comer melhor"] },
];

export function Audience() {
  const [i, setI] = useState(0);
  const a = AUDIENCE[i];
  return (
    <div>
      <div className="-mx-6 flex gap-1.5 overflow-x-auto px-6 pb-1 md:mx-0 md:flex-wrap md:justify-center md:px-0" role="tablist" aria-label="Especialidades">
        {AUDIENCE.map((x, k) => (
          <button key={x.k} role="tab" aria-selected={k === i} onClick={() => setI(k)}
            className={cn("relative shrink-0 rounded-full px-4 py-2 text-sm transition-colors", k === i ? "text-white" : "text-ink-soft hover:text-ink")}>
            {k === i && <motion.span layoutId="aud-pill" className="lx-btn absolute inset-0 rounded-full" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
            <span className="relative">{x.k}</span>
          </button>
        ))}
      </div>
      <div className="lx-glass lx-rim mt-8 grid items-center gap-10 rounded-[2rem] p-6 md:grid-cols-[1.2fr_.8fr] md:p-12">
        <AnimatePresence mode="wait">
          <motion.div key={a.k} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 14 }} transition={{ duration: 0.35 }}>
            <p className="font-spec text-[11px] uppercase tracking-[0.16em] text-lagoon-600">{a.k}</p>
            <h3 className="mt-3 text-3xl font-light tracking-[-0.04em] text-ink md:text-[2.6rem] md:leading-[1.05]">{a.t}</h3>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-ink-soft">{a.d}</p>
            <a href="#modelos" className="mt-6 inline-flex items-center gap-1.5 text-sm text-lagoon-700 underline-offset-4 hover:underline">
              Ver modelos prontos <ArrowUpRight className="h-4 w-4" />
            </a>
          </motion.div>
        </AnimatePresence>
        <AnimatePresence mode="wait">
          <motion.div key={a.k + "p"} initial={{ opacity: 0, y: 18, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.45 }}
            className="lx-rim mx-auto w-full max-w-[260px] rounded-[2rem] bg-gradient-to-b from-white to-silver-100 p-2 shadow-[0_40px_80px_-40px_rgba(10,76,77,.5)]">
            <div className="rounded-[1.6rem] bg-white p-4 ring-1 ring-silver-200">
              <div className="h-1 rounded-full bg-silver-100"><div className="lx-metal-bar-x h-1 w-1/3 rounded-full" /></div>
              <p className="mt-4 text-base font-medium leading-snug text-ink">{a.q}</p>
              <div className="mt-3 space-y-2">
                {a.o.map((o, k) => (
                  <motion.div key={o} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + k * 0.08 }}
                    className={cn("rounded-xl border px-3 py-2.5 text-sm", k === 0 ? "border-mint-300 bg-mint-50 text-lagoon-700" : "border-silver-200 text-ink-soft")}>
                    {o}
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ============================ MODELOS (com funil jogável) ============================ */
const MODEL_TAG: Record<string, string> = {
  "rinomodelacao-clinica-demo": "Avaliação",
  "botox-full-face-clinica-demo": "Avaliação",
  "harmonizacao-facial-clinica-demo": "Quiz completo",
  "preenchimento-labial-clinica-demo": "Avaliação",
  "roleta-clinica-demo": "Gamificação",
  "advertorial-clinica-demo": "Advertorial",
};

// Modelos por especialidade primeiro (com foto), depois os de estética.
const MODEL_FLOWS = [...specialtyFlows, ...demoFlows];
const SPECIALTY_TAG: Record<string, string> = Object.fromEntries(SPECIALTIES.map((s) => [`modelo-${s.key}`, s.specialty]));

export function Models() {
  const [open, setOpen] = useState<string | null>(null);
  const flow = MODEL_FLOWS.find((f) => f.slug === open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.documentElement.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODEL_FLOWS.map((f, i) => {
          const tag = MODEL_TAG[f.slug] ?? SPECIALTY_TAG[f.slug] ?? "Modelo";
          return (
            <Reveal key={f.id} delay={(i % 3) * 0.07}>
              <button onClick={() => setOpen(f.slug)} className="lx-glass lx-rim group block w-full overflow-hidden rounded-[1.75rem] p-2 text-left transition-transform duration-500 hover:-translate-y-1">
                <div className="relative h-44 overflow-hidden rounded-[1.35rem] bg-gradient-to-br from-mint-100 via-pearl-100 to-mint-200">
                  {f.cover_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={f.cover_image_url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  ) : (
                    <div className="absolute inset-x-10 bottom-0 top-8 rounded-t-[1.4rem] border border-b-0 border-white bg-white/90 p-3 shadow-[0_20px_40px_-20px_rgba(10,76,77,.4)] transition-transform duration-500 group-hover:-translate-y-2">
                      <div className="h-1 rounded-full bg-silver-100"><div className="lx-metal-bar-x h-1 w-1/2 rounded-full" /></div>
                      <div className="mt-3 h-2.5 w-4/5 rounded bg-ink/80" />
                      <div className="mt-1.5 h-2.5 w-3/5 rounded bg-ink/80" />
                      <div className="mt-3 space-y-1.5">{[0, 1].map((k) => <div key={k} className="h-6 rounded-lg border border-silver-200" />)}</div>
                    </div>
                  )}
                  <span className="absolute left-3 top-3 rounded-full bg-white/85 px-2.5 py-1 font-spec text-[10px] uppercase tracking-[0.1em] text-ink backdrop-blur">{tag}</span>
                </div>
                <div className="flex items-center justify-between gap-3 px-3 pb-2 pt-4">
                  <div className="min-w-0">
                    <p className="truncate text-[1.02rem] tracking-[-0.02em] text-ink">{f.name.replace(" — Clínica Demo", "")}</p>
                    <p className="truncate text-sm text-ink-mute">{f.procedure}</p>
                  </div>
                  <span className="lx-btn-pearl flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs text-lagoon-700 transition-colors group-hover:text-lagoon-800">
                    <Smartphone className="h-3.5 w-3.5" /> Testar
                  </span>
                </div>
              </button>
            </Reveal>
          );
        })}
      </div>

      <AnimatePresence>
        {flow && (
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setOpen(null)}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-lagoon-900/40 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ y: 40, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 30, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className="relative"
              role="dialog" aria-modal="true" aria-label={`Modelo ${flow.name}`}
            >
              <button onClick={() => setOpen(null)} className="lx-btn-pearl absolute -right-3 -top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full" aria-label="Fechar">
                <X className="h-4 w-4" />
              </button>
              <div className="lx-rim w-[min(360px,90vw)] rounded-[2.6rem] bg-gradient-to-b from-white to-silver-100 p-2.5 shadow-2xl">
                <div className="h-[min(680px,80vh)] overflow-y-auto overflow-x-hidden rounded-[2.1rem] bg-white [&>div]:!min-h-full">
                  <FlowRunner key={flow.slug} flow={flow} preview theme={{ primaryColor: "#0E8481" }} />
                </div>
              </div>
              <p className="mt-3 text-center text-sm text-white/90">Modelo pronto · você edita tudo no construtor</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
