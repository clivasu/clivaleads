"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Target, Users, Stethoscope, Workflow, Crown, ArrowDownRight, Bot, ChevronRight } from "lucide-react";
import { MetalRing } from "@/components/landing/glass";
import { cn } from "@/lib/utils";
import { useSite } from "@/components/landing/site-i18n";
import { Rich } from "@/components/i18n/rich";
import { LOCALE_TAG, fmt } from "@/lib/i18n/config";

const EASE = [0.22, 1, 0.36, 1] as const;

// "R$ 410 mil" / "$410k" / "$410 mil", conforme a língua.
function useMoney() {
  const { lang, s } = useSite();
  return (k: number) => fmt(s.eco.thousand, { n: k.toLocaleString(LOCALE_TAG[lang]) });
}

// Título e descrição de cada aba vêm do dicionário (eco.tabs), na mesma ordem.
const TAB_KEYS = [
  { k: "meta", i: Target },
  { k: "equipe", i: Users },
  { k: "medicos", i: Stethoscope },
  { k: "funis", i: Workflow },
] as const;
type Tab = (typeof TAB_KEYS)[number]["k"];

export function Ecosystem() {
  const { s } = useSite();
  const TABS = TAB_KEYS.map((x, i) => ({ ...x, ...s.eco.tabs[i] }));
  const [tab, setTab] = useState<Tab>("meta");
  return (
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-8">
      <div className="-mx-6 flex snap-x gap-2 overflow-x-auto px-6 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0" role="tablist" aria-label={s.eco.tabsLabel}>
        {TABS.map((x) => {
          const on = x.k === tab;
          return (
            <button
              key={x.k} role="tab" aria-selected={on} onClick={() => setTab(x.k)}
              className={cn(
                "relative min-w-[15rem] snap-start rounded-[1.4rem] p-4 text-left transition-colors lg:min-w-0 lg:p-5",
                on ? "lx-glass lx-rim" : "hover:bg-white/50",
              )}
            >
              <div className="flex items-center gap-3">
                <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl transition-colors", on ? "lx-btn" : "bg-white/70 text-lagoon-600 ring-1 ring-silver-200")}>
                  <x.i className="h-4 w-4" />
                </span>
                <span className="text-[1.05rem] tracking-[-0.02em] text-ink">{x.t}</span>
              </div>
              <p className={cn("mt-2.5 text-sm leading-relaxed text-ink-soft", !on && "lg:hidden")}>{x.d}</p>
            </button>
          );
        })}
      </div>

      <div className="lx-glass lx-rim relative min-h-[460px] overflow-hidden rounded-[2rem] p-5 pb-12 md:p-8 md:pb-14">
        <p className="absolute bottom-5 right-5 font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute md:bottom-6 md:right-8">{s.eco.fictitious}</p>
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4, ease: EASE }}>
            {tab === "meta" && <GoalMock />}
            {tab === "equipe" && <TeamMock />}
            {tab === "medicos" && <DoctorsMock />}
            {tab === "funis" && <FunnelsMock />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ---------- Meta ---------- */
// Valores em milhares; os nomes dos meses vêm do dicionário (eco.goal.months).
const DONE = [371, 396, 397, 423, 424];
const NEED = [426, 443, 461, 480, 500];
const TREND = [437, 450, 463, 476, 489];

function GoalMock() {
  const { s } = useSite();
  const g = s.eco.goal;
  const money = useMoney();
  const H = 190, top = 540;
  const y = (v: number) => H - (v / top) * H;
  const all = [...DONE, ...NEED].map((v, i) => [g.months[i], v] as const);
  const w = 100 / all.length;
  return (
    <div>
      <p className="font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute">{g.label}</p>
      <div className="mt-3 flex flex-wrap items-center gap-5">
        <MetalRing value={0.82} size={84} stroke={8}><span className="text-lg font-light tracking-[-0.03em] text-ink">82%</span></MetalRing>
        <div>
          <p className="text-[2.4rem] font-light leading-none tracking-[-0.05em] text-ink">{g.value}</p>
          <p className="mt-1.5 text-sm text-ink-soft">{g.of}</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <span className="rounded-full bg-white/80 px-3 py-1.5 text-xs text-ink ring-1 ring-silver-200"><Rich text={g.grow} className="font-medium text-lagoon-700" /></span>
          <span className="rounded-full bg-amber-50/80 px-3 py-1.5 text-xs text-amber-800 ring-1 ring-amber-200/70">{fmt(g.pace, { v: money(489) })}</span>
        </div>
      </div>

      <div className="relative mt-8" style={{ height: H + 24 }}>
        {/* linha da meta */}
        <div className="absolute inset-x-0 border-t border-dashed border-rose-300" style={{ top: y(500) }} />
        <span className="absolute left-0 -translate-y-full pb-1 font-spec text-[10px] text-rose-500" style={{ top: y(500) }}>{g.line}</span>
        <svg className="absolute inset-x-0 top-0 overflow-visible" width="100%" height={H} preserveAspectRatio="none" viewBox={`0 0 100 ${H}`}>
          <polyline
            points={[[4, 424] as const, ...TREND.map((v, i) => [5 + i, v] as const)].map(([i, v]) => `${(i + 0.5) * w},${y(v)}`).join(" ")}
            fill="none" stroke="#D99A2B" strokeWidth="1.6" strokeDasharray="3 3" vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div className="absolute inset-x-0 top-0 flex items-end gap-[1.6%]" style={{ height: H }}>
          {all.map(([m, v], i) => {
            const done = i < DONE.length;
            return (
              <div key={m} className="relative flex h-full flex-1 flex-col justify-end">
                <span className="mb-1 hidden text-center font-spec text-[9px] text-ink-mute sm:block">{v}</span>
                <motion.div
                  initial={{ height: 0 }} animate={{ height: `${(v / top) * 100}%` }} transition={{ duration: 0.9, delay: i * 0.05, ease: EASE }}
                  className={cn("w-full shrink-0 rounded-t-lg", done ? "lx-metal-bar" : "border border-dashed border-lagoon-400/60 bg-mint-50/60")}
                />
                <span className="absolute -bottom-6 inset-x-0 text-center font-spec text-[10px] text-ink-mute">{m}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-10 flex flex-wrap gap-4 text-[11px] text-ink-soft">
        <span className="flex items-center gap-1.5"><i className="lx-metal-bar h-2.5 w-2.5 rounded-sm" /> {g.done}</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm border border-dashed border-lagoon-400" /> {g.need}</span>
        <span className="flex items-center gap-1.5"><i className="h-0 w-4 border-t border-dashed border-amber-500" /> {g.trend}</span>
      </div>
    </div>
  );
}

/* ---------- Equipe ---------- */
// Cargo, etiqueta e comissão vêm do dicionário (eco.team), na mesma ordem.
const TEAM_BASE = [
  { n: "Carla Mendes", sold: 96, conv: 41, top: true, ai: false },
  { n: "Bianca Souza", sold: 58, conv: 29, top: false, ai: false },
  { n: "", sold: 31, conv: 22, top: false, ai: true },
];

function TeamMock() {
  const { s } = useSite();
  const tm = s.eco.team;
  const brl = useMoney();
  const TEAM = TEAM_BASE.map((p, i) => ({ ...p, n: p.ai ? tm.ai : p.n, r: tm.roles[i], tag: p.ai ? undefined : tm.tags[i], com: p.ai ? tm.aiCost : tm.commissions[i] }));
  return (
    <div>
      <p className="font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute">{tm.label}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {TEAM.map((p, i) => (
          <motion.div
            key={p.n} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08, duration: 0.5, ease: EASE }}
            className={cn("rounded-2xl p-4 ring-1", p.top ? "bg-white/90 ring-mint-200" : "bg-white/60 ring-silver-200")}
          >
            <div className="flex items-center gap-2.5">
              <span className={cn("flex h-9 w-9 items-center justify-center rounded-full text-sm", p.ai ? "bg-violet-50 text-violet-600 ring-1 ring-violet-200" : "bg-gradient-to-br from-mint-100 to-mint-200 text-lagoon-700")}>
                {p.ai ? <Bot className="h-4 w-4" /> : p.n[0]}
              </span>
              <div className="min-w-0"><p className="truncate text-sm font-medium text-ink">{p.n}</p><p className="text-[11px] text-ink-mute">{p.r}</p></div>
            </div>
            {p.tag && (
              <span className={cn("mt-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium", p.top ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200" : "bg-silver-100 text-ink-soft ring-1 ring-silver-200")}>
                {p.top ? <Crown className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />} {p.tag}
              </span>
            )}
            {p.ai && <span className="mt-3 inline-flex rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-medium text-violet-700 ring-1 ring-violet-200">{tm.aiBadge}</span>}
            <p className="mt-4 text-[1.9rem] font-light leading-none tracking-[-0.05em] text-ink">{brl(p.sold)}</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-silver-100">
              <motion.div className="lx-metal-bar-x h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${(p.sold / 96) * 100}%` }} transition={{ duration: 0.9, delay: 0.2 + i * 0.08, ease: EASE }} />
            </div>
            <div className="mt-3 flex justify-between text-[11px] text-ink-soft"><span>{fmt(tm.conv, { n: p.conv })}</span><span>{p.ai ? p.com : fmt(tm.commission, { v: p.com })}</span></div>
          </motion.div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-gradient-to-r from-violet-50/90 to-white/70 p-4 ring-1 ring-violet-100">
        <Bot className="h-5 w-5 text-violet-600" />
        <p className="text-sm text-ink"><Rich text={tm.aiSummary} /></p>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-mute">{tm.aiNote}</p>
    </div>
  );
}

/* ---------- Médicos ---------- */
// Valor por hora e quadrante vêm do dicionário (eco.doctors), na mesma ordem.
const PROS_BASE = [
  { n: "Dr. Rafael", x: 78, y: 80, c: "#0C7676", v: 860 },
  { n: "Dra. Helena", x: 28, y: 72, c: "#7C6BC4", v: 1240 },
  { n: "Dra. Camila", x: 72, y: 30, c: "#C27A9A", v: 540 },
  { n: "Dr. André", x: 24, y: 22, c: "#3F7FB8", v: 610 },
];

function DoctorsMock() {
  const { s } = useSite();
  const dc = s.eco.doctors;
  const PROS = PROS_BASE.map((p, i) => ({ ...p, ph: dc.rates[i], q: dc.quadrants[i] }));
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,.9fr)]">
      <div>
        <p className="font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute">{dc.scatter}</p>
        <div className="relative mt-4 aspect-square max-h-[320px] w-full rounded-2xl bg-white/50 ring-1 ring-silver-200">
          <div className="absolute inset-y-3 left-1/2 border-l border-dashed border-silver-300" />
          <div className="absolute inset-x-3 top-1/2 border-t border-dashed border-silver-300" />
          {[[dc.sellsMore, "left-3 top-3"], [dc.seesMore, "bottom-3 right-3"]].map(([l, c]) => (
            <span key={l} className={`absolute font-spec text-[9px] uppercase tracking-[0.12em] text-ink-mute ${c}`}>{l}</span>
          ))}
          {PROS.map((p, i) => (
            <motion.div
              key={p.n} className="absolute flex -translate-x-1/2 translate-y-1/2 flex-col items-center"
              style={{ left: `${p.x}%`, bottom: `${p.y}%` }}
              initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.15 + i * 0.1, type: "spring", stiffness: 260, damping: 18 }}
            >
              <span className="h-4 w-4 rounded-full ring-4 ring-white" style={{ background: p.c, boxShadow: `0 6px 16px -4px ${p.c}` }} />
              <span className="mt-1 whitespace-nowrap rounded-full bg-white/90 px-2 py-0.5 text-[10px] text-ink ring-1 ring-silver-200">{p.n}</span>
            </motion.div>
          ))}
        </div>
      </div>
      <div>
        <p className="font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute">{dc.perHour}</p>
        <ul className="mt-4 space-y-2">
          {[...PROS].sort((a, b) => b.v - a.v).map((p, i) => (
            <motion.li key={p.n} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.07 }}
              className="flex items-center gap-3 rounded-xl bg-white/70 px-3.5 py-3 ring-1 ring-silver-200">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.c }} />
              <div className="min-w-0 flex-1"><p className="text-sm text-ink">{p.n}</p><p className="truncate text-[11px] text-ink-mute">{p.q}</p></div>
              <span className="font-spec text-xs text-lagoon-700">{p.ph}</span>
            </motion.li>
          ))}
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-ink-mute">{dc.note}</p>
      </div>
    </div>
  );
}

/* ---------- Funis de venda ---------- */
// Nomes dos funis, etapas e réguas vêm do dicionário (eco.funnels), na mesma ordem.
const LANES_BASE = [
  { doc: "Dr. Rafael", c: "#0C7676", conv: [100, 38, 21, 14] },
  { doc: "Dra. Camila", c: "#C27A9A", conv: [100, 24, 31, 18] },
];

function FunnelsMock() {
  const { s } = useSite();
  const fu = s.eco.funnels;
  const LANES = LANES_BASE.map((l, li) => ({ ...l, f: fu.lanes[li].f, steps: l.conv.map((conv, i) => [fu.kinds[i], fu.lanes[li].steps[i], conv] as const) }));
  const RULES = fu.rules;
  return (
    <div>
      <p className="font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute">{fu.label}</p>
      <div className="mt-4 space-y-3">
        {LANES.map((l, li) => (
          <div key={l.f} className="rounded-2xl bg-white/55 p-3.5 ring-1 ring-silver-200">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.c }} />
              <p className="text-sm text-ink">{l.f}</p>
              <span className="text-xs text-ink-mute">· {l.doc}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
              {l.steps.map(([k, p, conv], i) => (
                <motion.div key={k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: li * 0.15 + i * 0.06 }}
                  className="relative rounded-xl bg-white/90 p-3 ring-1 ring-white">
                  <p className="font-spec text-[9px] uppercase tracking-[0.12em]" style={{ color: l.c }}>{k}</p>
                  <p className="mt-1 truncate text-[12px] text-ink">{p}</p>
                  <p className="mt-2 font-spec text-[10px] text-ink-mute">{i === 0 ? fu.entry : fmt(fu.accept, { n: conv })}</p>
                  {i < 3 && <ChevronRight className="absolute -right-2.5 top-1/2 z-10 hidden h-4 w-4 -translate-y-1/2 text-silver-300 md:block" />}
                </motion.div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-5 text-[12px] font-medium text-ink">{fu.rulesTitle}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {RULES.map((r) => <span key={r} className="rounded-full bg-white/70 px-2.5 py-1 text-[11px] text-ink-soft ring-1 ring-silver-200">{r}</span>)}
      </div>
    </div>
  );
}
