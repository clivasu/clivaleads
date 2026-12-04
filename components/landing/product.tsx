"use client";

import { motion } from "framer-motion";
import {
  CalendarDays, Users, Filter, Link2, BarChart3, LayoutGrid, Network, UserRound, Check, Sparkles, MessageCircle, Clock,
} from "lucide-react";
import { ClivaMark } from "@/components/brand/logo";
import { Reveal } from "@/components/landing/motion";
import { Spec } from "@/components/landing/glass";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/* ============================ JANELA DO PRODUTO (agenda) ============================ */
// Interface ilustrativa com dados fictícios da clínica de demonstração.
const DOCS = [
  { n: "Dr. Rafael", e: "Endocrinologia", c: "#0C7676" },
  { n: "Dra. Helena", e: "Cirurgia plástica", c: "#7C6BC4" },
  { n: "Dra. Camila", e: "Dermatologia", c: "#C27A9A" },
  { n: "Dr. André", e: "Vascular", c: "#3F7FB8" },
];
const HOURS = ["08:00", "09:00", "10:00", "11:00", "12:00"];
// [coluna, início em horas desde 8h, duração em horas, paciente, procedimento, retorno?]
const APPTS: [number, number, number, string, string, boolean?][] = [
  [0, 0, 0.75, "Renata S.", "Consulta endocrinológica"],
  [0, 1, 0.5, "Paula M.", "Retorno endocrinológico", true],
  [0, 2.25, 1, "Marcos T.", "Bioimpedância + plano"],
  [1, 0.5, 1, "Larissa F.", "Consulta cirurgia plástica"],
  [1, 2, 1.5, "Bruna A.", "Retorno pós-operatório", true],
  [2, 0, 1, "Juliana R.", "Consulta dermatológica"],
  [2, 1.25, 0.75, "Fernanda L.", "Toxina botulínica"],
  [2, 3, 1, "Aline C.", "Sessão de peeling", true],
  [3, 0.75, 1, "Sônia P.", "Consulta vascular + doppler"],
  [3, 2.5, 1.25, "Cláudia N.", "Laser de vasinhos"],
];
const NAV = [
  { i: LayoutGrid, l: "Painel" }, { i: CalendarDays, l: "Agenda", on: true }, { i: UserRound, l: "Pacientes" },
  { i: Network, l: "Ecossistema" }, { i: Filter, l: "Funis" }, { i: Link2, l: "Link na bio" }, { i: Users, l: "Leads" }, { i: BarChart3, l: "Análises" },
];
const ROW = 64; // px por hora

export function ProductWindow() {
  return (
    <div className="lx-glass lx-rim overflow-hidden rounded-[1.75rem] md:rounded-[2.25rem]">
      {/* barra da janela */}
      <div className="flex items-center gap-3 border-b border-white/70 bg-white/40 px-4 py-3">
        <div className="flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-silver-200 ring-1 ring-silver-300/60" />)}</div>
        <div className="mx-auto flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 font-spec text-[11px] text-ink-mute ring-1 ring-silver-200">
          cliva.me/agenda
        </div>
        <span className="hidden font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute sm:block">Clínica de demonstração</span>
      </div>

      <div className="grid md:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)_260px]">
        {/* menu lateral */}
        <aside className="hidden border-r border-white/70 bg-white/25 p-4 md:block">
          <div className="flex items-center gap-2 px-2"><ClivaMark size={24} /><span className="text-[15px] font-medium tracking-[-0.02em]">Cliva</span></div>
          <ul className="mt-6 space-y-0.5">
            {NAV.map((n) => (
              <li key={n.l} className={cn("flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px]", n.on ? "bg-white text-ink shadow-sm ring-1 ring-silver-200" : "text-ink-soft")}>
                <n.i className={cn("h-4 w-4", n.on ? "text-lagoon-600" : "text-ink-mute")} /> {n.l}
              </li>
            ))}
          </ul>
        </aside>

        {/* grade da agenda */}
        <div className="min-w-0 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute">Quinta-feira, 3 de dezembro</p>
              <p className="text-lg font-normal tracking-[-0.02em] text-ink">Agenda por profissional</p>
            </div>
            <div className="flex gap-1 rounded-full bg-white/70 p-1 text-[12px] ring-1 ring-silver-200">
              {["Dia", "Semana", "Mês"].map((v, i) => <span key={v} className={cn("rounded-full px-3 py-1", i === 0 ? "lx-btn" : "text-ink-soft")}>{v}</span>)}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto" data-lenis-prevent>
            <div className="min-w-[620px]">
              <div className="grid grid-cols-[48px_repeat(4,minmax(0,1fr))] gap-2">
                <span />
                {DOCS.map((d) => (
                  <div key={d.n} className="flex items-center gap-2 rounded-xl bg-white/60 px-2.5 py-2 ring-1 ring-white">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: d.c }} />
                    <div className="min-w-0"><p className="truncate text-[12px] font-medium text-ink">{d.n}</p><p className="truncate text-[10px] text-ink-mute">{d.e}</p></div>
                  </div>
                ))}
              </div>
              <div className="relative mt-2 grid grid-cols-[48px_repeat(4,minmax(0,1fr))] gap-2" style={{ height: ROW * HOURS.length }}>
                <div className="relative">
                  {HOURS.map((h, i) => <span key={h} className="absolute font-spec text-[10px] text-ink-mute" style={{ top: i * ROW - 6 }}>{h}</span>)}
                </div>
                {DOCS.map((d, col) => (
                  <div key={d.n} className="relative rounded-xl bg-white/25">
                    {HOURS.map((h, i) => <span key={h} className="absolute inset-x-0 border-t border-dashed border-silver-200" style={{ top: i * ROW }} />)}
                    {APPTS.filter((a) => a[0] === col).map(([, start, dur, p, proc, ret], k) => (
                      <motion.div
                        key={p}
                        initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.15 + (col * 3 + k) * 0.05, duration: 0.5, ease: EASE }}
                        className="absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1.5"
                        style={{ top: start * ROW + 2, height: dur * ROW - 4, background: `linear-gradient(160deg, ${d.c}1f, ${d.c}10)`, boxShadow: `inset 2px 0 0 ${d.c}, inset 0 0 0 1px ${d.c}26` }}
                      >
                        <p className="truncate text-[11px] font-medium text-ink">{p}</p>
                        {dur >= 0.75 && <p className="truncate text-[10px] text-ink-soft">{proc}</p>}
                        {ret && dur >= 1 && <p className="mt-0.5 font-spec text-[9px] uppercase tracking-[0.1em]" style={{ color: d.c }}>Retorno</p>}
                      </motion.div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* paciente aberta + oferta registrada na consulta */}
        <div className="hidden border-l border-white/70 bg-white/30 p-5 xl:block">
          <p className="font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute">Na consulta</p>
          <div className="mt-3 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-mint-100 to-mint-200 text-sm text-lagoon-700">R</span>
            <div><p className="text-sm font-medium text-ink">Renata S.</p><p className="text-xs text-ink-mute">Consulta endocrinológica · 08:00</p></div>
          </div>
          <div className="lx-hair my-4" />
          <p className="text-[12px] font-medium text-ink">Oferta do funil</p>
          <div className="mt-2 space-y-2">
            <div className="rounded-xl bg-white/80 p-3 ring-1 ring-mint-200">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] text-ink">Protocolo 6 meses</p>
                <span className="flex items-center gap-1 rounded-full bg-mint-50 px-2 py-0.5 text-[10px] font-medium text-mint-700 ring-1 ring-mint-200"><Check className="h-3 w-3" /> Aceitou</span>
              </div>
              <p className="mt-1 font-spec text-[10px] text-ink-mute">Upsell · ofereceu Carla</p>
            </div>
            <div className="rounded-xl bg-white/50 p-3 ring-1 ring-silver-200">
              <p className="text-[12px] text-ink-soft">Retorno em 30 dias</p>
              <p className="mt-1 flex items-center gap-1 font-spec text-[10px] text-ink-mute"><Clock className="h-3 w-3" /> Convite entra na fila sozinho</p>
            </div>
          </div>
          <div className="lx-hair my-4" />
          <p className="flex items-center gap-1.5 text-[12px] text-lagoon-700"><MessageCircle className="h-3.5 w-3.5" /> Agendada a partir do lead</p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-mute">Nome, telefone e procedimento vieram do funil de pré-atendimento.</p>
        </div>
      </div>
    </div>
  );
}

/* ============================ FICHA TÉCNICA (fatos do produto) ============================ */
const FACTS = [
  ["30+", "blocos interativos nos funis"],
  ["4", "designs de link na bio"],
  ["8", "réguas de follow-up prontas"],
  ["7 dias", "grátis para testar"],
];
export function SpecRow() {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-white/60 ring-1 ring-white md:grid-cols-4">
      {FACTS.map(([n, l]) => (
        <div key={l} className="bg-pearl-50/70 px-5 py-6 md:px-7">
          <p className="text-[2.2rem] font-light leading-none tracking-[-0.05em] text-ink md:text-5xl">{n}</p>
          <p className="mt-2 font-spec text-[11px] uppercase tracking-[0.12em] text-ink-mute">{l}</p>
        </div>
      ))}
    </div>
  );
}

/* ============================ TRÊS FRENTES ============================ */
const FRONTS = [
  {
    n: "01", t: "Atrair e qualificar", d: "O paciente responde às perguntas certas antes de falar com a recepção.",
    items: ["Funis de pré-atendimento com 30+ blocos", "Modelos prontos por especialidade", "Link na bio com rastreio de cliques", "Roleta de brinde e gráfico de diagnóstico", "Pixel, UTMs e domínio próprio", "Leads com nível de interesse"],
  },
  {
    n: "02", t: "Agendar e atender", d: "A agenda sabe de onde a paciente veio e o que foi oferecido na consulta.",
    items: ["Agenda por profissional e procedimento", "Ficha da paciente com o histórico", "Oferta registrada durante a consulta", "Retornos e sessões de pacote", "Fila de follow-up com mensagem pronta", "Análises de origem e conversão"],
  },
  {
    n: "03", t: "Vender e crescer", d: "O Ecossistema mostra o que dá lucro e o que falta para bater a meta.", isNew: true,
    items: ["Funis de venda por médico", "Entrada, upsell e downsell", "Equipe comercial com comissão", "Lucro por médico e por hora", "Meta do mês com projeção", "Plano de acompanhamento mensal"],
  },
];

export function Fronts() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {FRONTS.map((f, i) => (
        <Reveal key={f.t} delay={i * 0.08} className="h-full">
          <div className={cn("lx-rim flex h-full flex-col rounded-[2rem] p-7", f.isNew ? "lx-glass-mint" : "lx-glass")}>
            <div className="flex h-7 items-center justify-between">
              <span className="font-spec text-[11px] tracking-[0.14em] text-lagoon-600">{f.n}</span>
              {f.isNew && <span className="flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 font-spec text-[10px] uppercase tracking-[0.12em] text-lagoon-700 ring-1 ring-mint-200"><Sparkles className="h-3 w-3" /> Novo</span>}
            </div>
            <p className="mt-8 text-[1.75rem] font-light leading-tight tracking-[-0.035em] text-ink">{f.t}</p>
            <p className="mt-3 text-[0.95rem] leading-relaxed text-ink-soft">{f.d}</p>
            <div className="lx-hair my-6" />
            <ul className="space-y-3">
              {f.items.map((it) => (
                <li key={it} className="flex items-start gap-3 text-[0.92rem] text-ink">
                  <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-br from-mint-300 to-lagoon-500" />
                  {it}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

export { Spec };
