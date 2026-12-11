"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useReducedMotion } from "framer-motion";
import {
  Megaphone, MessageSquareText, MessageCircle, CalendarDays, Stethoscope, RotateCcw, Check, X, Play, ArrowDown,
} from "lucide-react";
import type { FlowStep, LeadAnswer } from "@/lib/types";
import { cn } from "@/lib/utils";
import { fmt, LOCALE_TAG } from "@/lib/i18n/config";
import { CLINIC_PREVIEW } from "@/lib/i18n/clinic-preview";
import { useRunnerLang } from "@/components/flow-runner/runner-lang";
import {
  clinicNumbers, recover, matchesFor, answerByKey, travelers, travelerAt,
  MAP_H, MAP_POS, MAP_SECONDS, MAP_W, DAYS, PREVIEW_KEYS, RECOVER_DEFAULT, RECOVER_OPTIONS,
  type ClinicNumbers, type MapMode, type MapNode,
} from "@/lib/clinic-preview";

// Prévia da clínica na Cliva, usada nos quizzes de venda da própria Cliva.
// Três vistas: o Ecossistema em movimento (map), a previsão do mês (forecast)
// e o que a Cliva resolve do que a pessoa marcou (match).

export default function ClinicPreview({ step, steps, answers, score }: { step: FlowStep; steps: FlowStep[]; answers: LeadAnswer[]; score: number }) {
  const c = step.config;
  const keys = c.preview_keys;
  const n = useMemo(() => clinicNumbers(steps, answers, keys), [steps, answers, keys]);
  const view = c.preview_view ?? "map";
  return (
    <div>
      {(c.title || c.subtitle) && (
        <div className="mb-5">
          {c.title && <h1 className="text-2xl font-bold leading-tight tracking-tight text-[color:var(--page-text,#0f172a)]">{c.title}</h1>}
          {c.subtitle && <p className="mt-2 text-slate-500">{c.subtitle}</p>}
        </div>
      )}
      {view === "map" && <MapView n={n} currency={c.preview_currency} />}
      {view === "forecast" && <ForecastView n={n} currency={c.preview_currency} />}
      {view === "match" && <MatchView step={step} picked={answerByKey(steps, answers, keys?.pains || PREVIEW_KEYS.pains)?.answer_value} score={score} />}
    </div>
  );
}

const CARD = "rounded-3xl bg-white p-4 shadow-[0_18px_40px_-24px_rgba(6,48,46,.35)] ring-1 ring-slate-900/5";

function useMoney(currency?: string) {
  const lang = useRunnerLang();
  return useMemo(() => {
    const cur = /^[A-Z]{3}$/.test(currency ?? "") ? currency! : "BRL";
    const f = new Intl.NumberFormat(LOCALE_TAG[lang], { style: "currency", currency: cur, maximumFractionDigits: 0, minimumFractionDigits: 0 });
    return (v: number) => f.format(Math.round(v));
  }, [lang, currency]);
}

function Header({ n, kicker, right }: { n: ClinicNumbers; kicker: string; right?: React.ReactNode }) {
  const D = CLINIC_PREVIEW[useRunnerLang()];
  const name = n.clinic || D.yourClinic;
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[color:var(--brand)] text-base font-bold text-white">{name.charAt(0).toLocaleUpperCase()}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold leading-tight text-slate-900">{name}</p>
        <p className="truncate text-xs text-slate-500">{n.sample ? D.sample : kicker}</p>
      </div>
      {right}
    </div>
  );
}

/* ============================== ECOSSISTEMA ============================== */

const NODE_ICON: Record<Exclude<MapNode, "money">, React.ElementType> = {
  ads: Megaphone, quiz: MessageSquareText, wa: MessageCircle, agenda: CalendarDays, consult: Stethoscope, back: RotateCcw,
};
type Part = keyof typeof NODE_ICON;
const PARTS: Part[] = ["ads", "quiz", "agenda", "wa", "consult", "back"];

const LINKS: Record<MapMode, [MapNode, MapNode][]> = {
  today: [["ads", "wa"], ["wa", "agenda"], ["agenda", "consult"], ["consult", "money"], ["wa", "back"]],
  cliva: [["ads", "quiz"], ["quiz", "wa"], ["wa", "agenda"], ["wa", "back"], ["back", "agenda"], ["agenda", "consult"], ["consult", "money"]],
};
const DOT_NAMES = "JMRAPCLBSFTGDH";

function MapView({ n, currency }: { n: ClinicNumbers; currency?: string }) {
  const D = CLINIC_PREVIEW[useRunnerLang()];
  const M = D.map;
  const money = useMoney(currency);
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<MapMode>("cliva");
  const [run, setRun] = useState(0); // muda para reiniciar
  const [t, setT] = useState(0);
  const [open, setOpen] = useState<Part | null>(null);
  const dots = useRef<(SVGGElement | null)[]>([]);
  const list = useMemo(() => travelers(n, mode), [n, mode]);

  useEffect(() => {
    let raf = 0;
    let last = -1;
    const t0 = performance.now();
    const place = (sec: number) => {
      list.forEach((tr, i) => {
        const el = dots.current[i];
        if (!el) return;
        const p = travelerAt(tr, sec);
        if (!p) { el.style.opacity = "0"; return; }
        el.style.opacity = "1";
        el.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
        el.dataset.lost = tr.kind !== "ok" && (p.to === "back" || p.from === "back") ? "1" : "0";
      });
    };
    const loop = (now: number) => {
      const sec = reduce ? MAP_SECONDS : (now - t0) / 1000;
      if (sec >= MAP_SECONDS) {
        dots.current.forEach((el) => { if (el) el.style.opacity = "0"; });
        setT(MAP_SECONDS);
        return;
      }
      place(sec);
      const tick = Math.floor(sec * 8);
      if (tick !== last) { last = tick; setT(sec); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [list, run, reduce]);

  const p = Math.min(1, t / MAP_SECONDS);
  const day = Math.max(1, Math.round(p * DAYS));
  const rec = recover(n, RECOVER_DEFAULT);
  const base = n.revenue * p;
  const extra = mode === "cliva" ? rec.money * p : 0;
  const top = n.revenue + rec.money;
  const active = new Set(list.map((tr) => travelerAt(tr, t)?.resting).filter(Boolean) as MapNode[]);
  const done = t >= MAP_SECONDS;
  const events = mode === "cliva" ? M.events : M.eventsToday;
  const event = events[Math.min(events.length - 1, Math.floor(p * events.length))];

  const text = (k: Part) => (mode === "today" ? M.nodesToday[k] : undefined) ?? M.nodes[k];
  const count: Partial<Record<Part, number>> = {
    ads: Math.round(n.leads * p),
    agenda: Math.round((n.booked + (mode === "cliva" ? rec.patients : 0)) * p),
    back: Math.round(n.lost * p),
  };
  const restart = (m: MapMode) => { setMode(m); setT(0); setRun((v) => v + 1); };

  return (
    <div>
      <div className={CARD}>
        <Header n={n} kicker={M.kicker} right={<span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-slate-600">{fmt(M.day, { d: day })}</span>} />

        <div role="group" aria-label={M.modeLabel} className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
          {(["today", "cliva"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => restart(m)}
              className={cn("rounded-xl py-2 text-sm font-semibold transition-colors", mode === m ? (m === "cliva" ? "bg-[color:var(--brand)] text-white shadow" : "bg-white text-slate-900 shadow") : "text-slate-500")}>
              {M[m]}
            </button>
          ))}
        </div>

        {/* o que está acontecendo agora */}
        <div className="mt-2.5 flex h-9 items-center rounded-xl bg-slate-50 px-3" aria-live="polite">
          {done ? (
            <button type="button" onClick={() => restart(mode)} className="flex h-full w-full items-center justify-center gap-2 text-[13px] font-semibold text-[color:var(--brand)]">
              <Play className="h-3.5 w-3.5 fill-current" /> {M.replay}
            </button>
          ) : (
            <motion.p key={event} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-slate-800">
              <span className={cn("h-2 w-2 shrink-0 animate-pulse rounded-full", mode === "cliva" ? "bg-emerald-500" : "bg-rose-500")} /> <span className="truncate">{event}</span>
            </motion.p>
          )}
        </div>

        {/* desenho */}
        <div className="relative mt-3 w-full" style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }}>
          <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="absolute inset-0 h-full w-full" aria-hidden>
            {LINKS[mode].map(([a, b]) => {
              const [x0, y0] = MAP_POS[a];
              const [x1, y1] = MAP_POS[b];
              const leak = mode === "today" && b === "back";
              return <line key={a + b} x1={x0} y1={y0} x2={x1} y2={y1} stroke={leak ? "#fda4af" : "var(--brand)"} strokeOpacity={leak ? 1 : 0.35} strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" />;
            })}
            {list.map((tr, i) => (
              <g key={`${mode}-${tr.id}`} ref={(el) => { dots.current[i] = el; }} style={{ opacity: 0 }} className="group">
                <circle r="11" className={cn(mode === "today" ? "group-data-[lost='1']:fill-rose-500" : "group-data-[lost='1']:fill-amber-500")} style={{ fill: undefined }} fill="var(--brand)" stroke="#fff" strokeWidth="2.5" />
                <text textAnchor="middle" y="3.6" fontSize="10" fontWeight="700" fill="#fff">{DOT_NAMES[i % DOT_NAMES.length]}</text>
              </g>
            ))}
          </svg>

          {PARTS.map((k) => {
            const [x, y] = MAP_POS[k];
            const Icon = NODE_ICON[k];
            const tx = text(k);
            const lost = mode === "today" && k === "back";
            const off = mode === "today" && k === "quiz";
            return (
              <button key={k} type="button" onClick={() => setOpen(open === k ? null : k)} aria-expanded={open === k}
                className={cn(
                  "absolute flex w-[42.5%] -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-2xl border bg-white px-2 py-2.5 text-left transition-[border-color,box-shadow,opacity] duration-300",
                  off ? "border-dashed border-slate-300 opacity-60" : lost ? "border-rose-200 bg-rose-50" : "border-slate-200",
                  !off && !lost && (active.has(k) || open === k) && "border-[color:var(--brand)] shadow-[0_0_0_4px_color-mix(in_srgb,var(--brand)_14%,transparent)]",
                )}
                style={{ left: `${(x / MAP_W) * 100}%`, top: `${(y / MAP_H) * 100}%` }}>
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", lost ? "bg-rose-100 text-rose-600" : off ? "bg-slate-100 text-slate-400" : "text-[color:var(--brand)]")}
                  style={lost || off ? undefined : { background: "color-mix(in srgb, var(--brand) 11%, #fff)" }}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11.5px] font-bold leading-tight text-slate-900">{tx.t}</span>
                  <span className={cn("mt-0.5 block text-[11px] leading-tight tabular-nums", lost ? "font-semibold text-rose-600" : "text-slate-500")}>{fmt(tx.n, { n: count[k] ?? 0 })}</span>
                </span>
              </button>
            );
          })}

          {open && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}
              className="absolute inset-x-0 bottom-0 z-10 flex items-start gap-2 rounded-2xl bg-white p-3.5 shadow-[0_16px_40px_-12px_rgba(6,48,46,.45)] ring-1 ring-slate-900/10">
              <p className="flex-1 text-[13px] leading-snug text-slate-600"><b className="text-slate-900">{text(open).t}.</b> {text(open).d}</p>
              <button type="button" onClick={() => setOpen(null)} aria-label={M.close} className="-m-1.5 p-1.5 text-slate-400"><X className="h-4 w-4" /></button>
            </motion.div>
          )}

          {/* faturamento */}
          <div className="absolute inset-x-0 bottom-0 rounded-2xl border border-slate-200 bg-white px-3.5 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[11.5px] font-bold text-slate-900">{M.money}</p>
              <p className="text-lg font-bold leading-none tabular-nums text-[color:var(--brand)]">{money(base + extra)}</p>
            </div>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-[color:var(--brand)]" style={{ width: `${(base / top) * 100}%` }} />
              <div className="h-full bg-emerald-300" style={{ width: `${(extra / top) * 100}%` }} />
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-3 text-[10.5px] text-slate-500">
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[color:var(--brand)]" /> {M.base}</span>
              {mode === "cliva" && <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-emerald-300" /> {M.extra}</span>}
            </div>
          </div>
        </div>

        <p className="mt-2.5 text-center text-xs text-slate-500">{M.hint}</p>
      </div>
      <p className="mt-3 text-center text-[11px] leading-snug text-slate-500">{fmt(M.note, { n: RECOVER_DEFAULT })}</p>
    </div>
  );
}

/* ============================ PREVISÃO DO MÊS ============================ */

// Número que sobe até o valor (e vai direto ao final se a pessoa pediu menos movimento).
function Rolling({ value, format }: { value: number; format: (v: number) => string }) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const a = animate(from.current, value, { duration: reduce ? 0 : 0.9, ease: [0.22, 1, 0.36, 1], onUpdate: (x) => { from.current = x; setV(x); } });
    return () => a.stop();
  }, [value, reduce]);
  return <>{format(v)}</>;
}

function ForecastView({ n, currency }: { n: ClinicNumbers; currency?: string }) {
  const lang = useRunnerLang();
  const D = CLINIC_PREVIEW[lang];
  const F = D.forecast;
  const money = useMoney(currency);
  const [pick, setPick] = useState<number>(RECOVER_DEFAULT);
  const r = recover(n, pick);
  const max = recover(n, RECOVER_OPTIONS[RECOVER_OPTIONS.length - 1]).total;

  // Gráfico: faturamento acumulado dia a dia.
  const W = 320, H = 120;
  const line = (total: number) => `M0 ${H} L${W} ${(H - (total / max) * (H - 10)).toFixed(1)}`;

  return (
    <div>
      <div className={CARD}>
        <Header n={n} kicker={F.kicker} />

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[[n.leads, F.leads, "bg-slate-50 text-slate-900"], [n.booked, F.booked, "bg-emerald-50 text-emerald-700"], [n.lost, F.lost, "bg-rose-50 text-rose-600"]].map(([v, l, c]) => (
            <div key={String(l)} className={cn("rounded-2xl px-1.5 py-3", c as string)}>
              <p className="text-2xl font-bold leading-none tabular-nums">{v}</p>
              <p className="mt-1 text-[11px] leading-tight text-slate-600">{l}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-sm text-slate-600">{F.now}</p>
          <p className="text-right text-xl font-bold leading-none tabular-nums text-slate-900">{money(n.revenue)}<span className="mt-1 block text-[11px] font-normal text-slate-500">{D.perMonth}</span></p>
        </div>

        <div className="my-4 flex items-center gap-2 text-slate-300"><span className="h-px flex-1 bg-slate-200" /><ArrowDown className="h-4 w-4" /><span className="h-px flex-1 bg-slate-200" /></div>

        <p className="text-sm font-bold text-slate-900">{F.ask}</p>
        <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label={F.ask}>
          {RECOVER_OPTIONS.map((o) => (
            <button key={o} type="button" aria-pressed={pick === o} onClick={() => setPick(o)}
              className={cn("rounded-xl border-2 py-2.5 text-[13px] font-semibold transition-colors", pick === o ? "border-[color:var(--brand)] bg-[color:var(--brand)]/5 text-slate-900" : "border-slate-200 text-slate-500")}>
              {fmt(F.option, { n: o })}
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-2xl p-4 text-white" style={{ background: "linear-gradient(140deg, var(--brand), color-mix(in srgb, var(--brand) 70%, #06302E))" }}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm text-white/85">{F.with}</p>
            <span className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold">{fmt(F.plus, { n: r.patients })}</span>
          </div>
          <p className="mt-1 text-[2rem] font-bold leading-none tabular-nums"><Rolling value={r.total} format={money} /></p>
          <p className="mt-1.5 text-xs text-white/80">{money(n.revenue)} + {money(r.money)} {D.perMonth}</p>
          <svg viewBox={`0 0 ${W} ${H + 16}`} className="mt-3 w-full overflow-visible" role="img" aria-label={F.chart}>
            <line x1="0" x2={W} y1={H} y2={H} stroke="#fff" strokeOpacity=".3" />
            <motion.path d={`${line(r.total)} L${W} ${H} Z`} fill="#fff" initial={false} animate={{ d: `${line(r.total)} L${W} ${H} Z` }} fillOpacity=".14" transition={{ duration: 0.7 }} />
            <path d={line(n.revenue)} stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeDasharray="4 5" fill="none" />
            <motion.path d={line(r.total)} initial={{ pathLength: 0, d: line(r.total) }} animate={{ pathLength: 1, d: line(r.total) }} transition={{ duration: 0.9 }} stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
            {[1, 10, 20, 30].map((d) => <text key={d} x={(d / 30) * W} y={H + 14} fontSize="11" fill="#fff" fillOpacity=".8" textAnchor={d === 1 ? "start" : d === 30 ? "end" : "middle"}>{fmt(F.day, { d })}</text>)}
          </svg>
          <p className="mt-1 text-[11px] text-white/80">{F.chart}</p>
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] leading-snug text-slate-500">{F.note}</p>
    </div>
  );
}

/* ======================= O QUE A CLIVA RESOLVE AQUI ======================= */

function MatchView({ step, picked, score }: { step: FlowStep; picked?: string; score: number }) {
  const D = CLINIC_PREVIEW[useRunnerLang()].match;
  const list = matchesFor(step.config.preview_matches ?? [], picked);
  const R = 34;
  const C = 2 * Math.PI * R;
  const value = Math.max(0, Math.min(100, score));
  // Veredito pela pontuação (mesmas faixas do bloco Resultado).
  const tier = [...(step.config.tiers ?? [])].sort((a, b) => b.min - a.min).find((x) => value >= x.min);
  return (
    <div className={CARD}>
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0">
          <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="40" cy="40" r={R} fill="none" stroke="#e8efed" strokeWidth="9" />
            <motion.circle cx="40" cy="40" r={R} fill="none" stroke="var(--brand)" strokeWidth="9" strokeLinecap="round" strokeDasharray={C}
              initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - value / 100) }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
          </svg>
          <p className="absolute inset-0 flex items-center justify-center text-lg font-bold tabular-nums text-slate-900"><Rolling value={value} format={(v) => `${Math.round(v)}%`} /></p>
        </div>
        <div className="min-w-0">
          <p className="text-xs leading-snug text-slate-500">{D.kicker}</p>
          <p className="mt-1 text-[17px] font-bold leading-snug text-slate-900">{tier?.badge ?? ""}</p>
        </div>
      </div>
      {tier?.body && <p className="mt-3 text-sm leading-relaxed text-slate-600">{tier.title && <b className="text-slate-900">{tier.title}. </b>}{tier.body}</p>}
      {list.length === 0 ? (
        <p className="mt-4 text-sm leading-relaxed text-slate-600">{D.none}</p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {list.map((m, i) => (
            <motion.li key={m.value} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.12, duration: 0.4 }} className="rounded-2xl border border-slate-200 p-3.5">
              <p className="flex items-start gap-2 text-[13px] text-slate-500"><X className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" /><span><span className="sr-only">{D.now}: </span>{m.pain}</span></p>
              <p className="mt-1.5 flex items-start gap-2 text-sm font-bold text-slate-900"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--brand)]" /><span><span className="sr-only">{D.with}: </span>{m.title}</span></p>
              <p className="mt-1 pl-6 text-[13px] leading-snug text-slate-600">{m.body}</p>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
