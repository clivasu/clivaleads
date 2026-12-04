"use client";

import { MousePointerClick } from "lucide-react";
import { FlowRunner } from "@/components/flow-runner/flow-runner";
import { demoFlows } from "@/lib/demo-data";
import { Reveal } from "@/components/landing/motion";

const STEPS = [
  ["Escolha um modelo", "Comece por um funil pronto da sua especialidade, com perguntas que já funcionam."],
  ["Ajuste os blocos", "Troque textos e fotos, inclua roleta, vídeo, antes e depois ou gráfico de diagnóstico."],
  ["Publique o link", "Use na bio, no anúncio ou no seu domínio, com Pixel e UTMs para medir cada campanha."],
  ["Receba no WhatsApp", "A pessoa chega com nome, caso e nível de interesse. Dali, vira horário na agenda."],
];

export function FunnelSteps() {
  return (
    <ol className="mt-10 space-y-2">
      {STEPS.map(([t, d], i) => (
        <Reveal key={t} delay={i * 0.06}>
          <li className="group flex gap-5 rounded-[1.4rem] p-4 transition-colors hover:bg-white/55">
            <span className="font-spec mt-1 text-[11px] tracking-[0.14em] text-lagoon-600">0{i + 1}</span>
            <div>
              <p className="text-[1.2rem] font-normal tracking-[-0.025em] text-ink">{t}</p>
              <p className="mt-1 text-[0.95rem] leading-relaxed text-ink-soft">{d}</p>
            </div>
          </li>
        </Reveal>
      ))}
    </ol>
  );
}

// Celular de vidro com um funil de verdade rodando (dá para responder).
export function LivePhone() {
  const flow = demoFlows.find((f) => f.slug === "rinomodelacao-clinica-demo") ?? demoFlows[0];
  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      <div className="lx-glass-mint absolute -inset-6 -rotate-3 rounded-[3.2rem] md:-inset-10" />
      <div className="lx-rim relative rounded-[2.8rem] bg-gradient-to-b from-white to-silver-100 p-2.5 shadow-[0_50px_100px_-40px_rgba(10,76,77,.55)]">
        <div className="absolute left-1/2 top-4 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-ink/90" />
        <div data-lenis-prevent className="h-[600px] overflow-y-auto overflow-x-hidden rounded-[2.3rem] bg-white ring-1 ring-silver-200 [&>div]:!min-h-full">
          <FlowRunner flow={flow} preview theme={{ primaryColor: "#0E8481" }} />
        </div>
      </div>
      <div className="lx-glass lx-rim absolute -left-4 -top-5 z-20 flex -rotate-[6deg] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-ink md:-left-12">
        <MousePointerClick className="h-3.5 w-3.5 text-lagoon-600" /> Experimente: é um funil de verdade
      </div>
    </div>
  );
}
