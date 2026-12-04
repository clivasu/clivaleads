"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Bot, UserRound, MousePointerClick, HelpCircle, TrendingDown, Eye, CheckCircle2, MessageCircle, CalendarCheck } from "lucide-react";
import { PERIODS, type PortalData, type PortalFlow } from "@/lib/staff/portal-shared";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;
const nf = (n: number) => n.toLocaleString("pt-BR");
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

// Onde mais gente sai: maior queda entre uma etapa e a seguinte (com volume mínimo).
function worstDrop(f: PortalFlow) {
  let best: { at: number; drop: number; lost: number } | null = null;
  for (let i = 0; i < f.steps.length - 1; i++) {
    const a = f.steps[i].views, b = f.steps[i + 1].views;
    if (a < 10) continue;
    const drop = 1 - b / a;
    if (!best || drop > best.drop) best = { at: i, drop, lost: a - b };
  }
  return best;
}

export function PortalFunnels({ data }: { data: PortalData }) {
  const router = useRouter();
  const path = usePathname();
  const f = data.funnels;
  const flows = useMemo(() => (f?.flows ?? []).filter((x) => x.visits > 0 || x.published), [f]);
  const [sel, setSel] = useState<string | null>(null);
  if (!f) return <Empty text="Os números dos funis ainda não estão disponíveis." />;
  const cur = flows.find((x) => x.id === sel) ?? flows[0];
  const tot = flows.reduce((a, x) => ({ v: a.v + x.visits, c: a.c + x.completions, w: a.w + x.whatsapp, s: a.s + x.scheduled, l: a.l + x.leads }), { v: 0, c: 0, w: 0, s: 0, l: 0 });
  const booked = f.booked;
  const bookedMax = Math.max(1, ...booked.map((b) => b.total));
  const bookedTotal = booked.reduce((a, b) => a + b.total, 0);
  const ranking = [...flows].sort((a, b) => a.visits - b.visits);
  const maxVisits = Math.max(1, ...flows.map((x) => x.visits));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p className="text-sm text-ink-soft">Caminho das pessoas nos funis da clínica. Sem valores de venda.</p>
        <div className="flex gap-1 rounded-full bg-white/50 p-1 ring-1 ring-white" role="tablist" aria-label="Período">
          {PERIODS.map((d) => (
            <button key={d} role="tab" aria-selected={f.days === d} onClick={() => router.push(`${path}?p=${d}`, { scroll: false })}
              className={cn("relative rounded-full px-4 py-1.5 text-sm transition-colors", f.days === d ? "text-white" : "text-ink-soft hover:text-ink")}>
              {f.days === d && <motion.span layoutId="period-pill" className="lx-btn absolute inset-0 rounded-full" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <span className="relative">{d} dias</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Big icon={Eye} label="Visitas" value={tot.v} />
        <Big icon={CheckCircle2} label="Terminaram o funil" value={tot.c} sub={`${pct(tot.c, tot.v)}% das visitas`} />
        <Big icon={MessageCircle} label="Foram ao WhatsApp" value={tot.w} sub={`${pct(tot.w, tot.c)}% de quem terminou`} />
        <Big icon={CalendarCheck} label="Leads agendados" value={tot.s} sub={`${pct(tot.s, tot.l)}% dos leads`} mint />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        {/* etapas do funil escolhido */}
        <div className="lx-glass lx-rim rounded-[2rem] p-5 md:p-7">
          <div className="flex flex-wrap gap-1.5">
            {flows.map((x) => (
              <button key={x.id} onClick={() => setSel(x.id)}
                className={cn("rounded-full px-3 py-1.5 text-sm ring-1 transition-colors", x.id === cur?.id ? "bg-white text-ink ring-mint-300 shadow-sm" : "bg-white/40 text-ink-soft ring-white hover:bg-white/70")}>
                {x.name}
              </button>
            ))}
          </div>
          {!cur ? <p className="mt-6 text-sm text-ink-mute">Nenhum funil publicado ainda.</p> : <Steps f={cur} />}
        </div>

        <div className="space-y-5">
          {/* quem marcou */}
          <div className="lx-glass lx-rim rounded-[2rem] p-5 md:p-6">
            <p className="text-lg font-light tracking-[-0.02em] text-ink">Quem marcou os horários</p>
            <p className="text-xs text-ink-mute">Primeiras consultas marcadas nos últimos {f.days} dias ({nf(bookedTotal)}), sem retornos.</p>
            <ul className="mt-4 space-y-3">
              {booked.length === 0 && <li className="text-sm text-ink-mute">Nenhum horário novo no período.</li>}
              {booked.map((b, i) => {
                const Icon = b.kind === "ai" ? Bot : b.kind === "human" ? UserRound : b.kind === "funnel" ? MousePointerClick : HelpCircle;
                return (
                  <li key={b.who}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 text-ink"><Icon className={cn("h-4 w-4 shrink-0", b.kind === "ai" ? "text-violet-600" : "text-lagoon-600")} /><span className="truncate">{b.who}</span></span>
                      <span className="shrink-0 font-spec text-xs text-ink-soft">{nf(b.total)} · {pct(b.total, bookedTotal)}%</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-silver-100">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${(b.total / bookedMax) * 100}%` }} transition={{ duration: 0.9, delay: i * 0.08, ease: EASE }}
                        className={cn("h-full rounded-full", b.kind === "ai" ? "bg-gradient-to-r from-violet-300 to-violet-500" : "lx-metal-bar-x")} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* onde chega menos gente */}
          <div className="lx-glass lx-rim rounded-[2rem] p-5 md:p-6">
            <p className="text-lg font-light tracking-[-0.02em] text-ink">Onde chega menos gente</p>
            <p className="text-xs text-ink-mute">Visitas por funil no período, do menor para o maior.</p>
            <ul className="mt-4 space-y-2.5">
              {ranking.map((x) => (
                <li key={x.id} className="text-sm">
                  <div className="flex justify-between gap-2"><span className="truncate text-ink">{x.name}</span><span className="font-spec text-xs text-ink-soft">{nf(x.visits)}</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-silver-100"><div className="h-full rounded-full bg-mint-300" style={{ width: `${(x.visits / maxVisits) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function Steps({ f }: { f: PortalFlow }) {
  const max = Math.max(1, ...f.steps.map((s) => s.views));
  const worst = worstDrop(f);
  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xl font-light tracking-[-0.03em] text-ink">{f.name}</p>
          <p className="text-sm text-ink-mute">{nf(f.visits)} visitas · {nf(f.starts)} começaram · {nf(f.completions)} terminaram · {nf(f.scheduled)} agendados</p>
        </div>
        {worst && (
          <span className="flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-xs text-rose-700 ring-1 ring-rose-200">
            <TrendingDown className="h-3.5 w-3.5" /> Mais saem depois de “{f.steps[worst.at].label}”: {Math.round(worst.drop * 100)}%
          </span>
        )}
      </div>
      {f.steps.length === 0 ? (
        <p className="mt-6 text-sm text-ink-mute">Sem passagens pelas etapas neste período.</p>
      ) : (
        <ol className="mt-5 space-y-1">
          {f.steps.map((s, i) => {
            const nextViews = f.steps[i + 1]?.views;
            const drop = nextViews !== undefined && s.views > 0 ? 1 - nextViews / s.views : null;
            const isWorst = worst?.at === i;
            return (
              <li key={s.index}>
                <div className="flex items-center gap-3">
                  <span className="w-6 shrink-0 text-right font-spec text-[11px] text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
                  <div className="relative h-9 min-w-0 flex-1 overflow-hidden rounded-xl bg-white/50 ring-1 ring-white">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(2, (s.views / max) * 100)}%` }} transition={{ duration: 0.9, delay: i * 0.05, ease: EASE }}
                      className={cn("absolute inset-y-0 left-0 rounded-xl", isWorst ? "bg-gradient-to-r from-rose-200 to-rose-300" : "bg-gradient-to-r from-mint-200 to-mint-300")} />
                    <span className="relative flex h-full items-center justify-between gap-2 px-3 text-sm">
                      <span className="truncate text-ink">{s.label}</span>
                      <span className="shrink-0 font-spec text-xs text-ink-soft">{nf(s.views)}</span>
                    </span>
                  </div>
                </div>
                {drop !== null && drop > 0.005 && (
                  <p className={cn("ml-9 py-0.5 text-[11px]", isWorst ? "font-medium text-rose-600" : "text-ink-mute")}>
                    ↓ {Math.round(drop * 100)}% saíram aqui ({nf(s.views - (nextViews ?? 0))})
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function Big({ icon: Icon, label, value, sub, mint }: { icon: typeof Eye; label: string; value: number; sub?: string; mint?: boolean }) {
  return (
    <div className={cn("lx-rim rounded-[1.6rem] p-4 md:p-5", mint ? "lx-glass-mint" : "lx-glass")}>
      <p className="flex items-center gap-1.5 font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute"><Icon className="h-3 w-3" /> {label}</p>
      <p className="mt-2 text-3xl font-light tracking-[-0.04em] text-ink">{nf(value)}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-mute">{sub}</p>}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="lx-glass lx-rim rounded-[2rem] p-10 text-center text-sm text-ink-mute">{text}</div>;
}
