"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, X } from "lucide-react";
import { RULE_META } from "@/lib/sales/config";
import { brl, dayOfYmd, dLab, num, stepOf, ymdOf, type Ev, type Model } from "@/lib/sales/engine";
import type { BoardHandle, Hop } from "./board";
import { useSegText } from "@/components/i18n/provider";

// Reviver o dia: o dia (ou o período) escolhido passa de novo no quadro, na ordem
// em que aconteceu, com um relógio acelerado. Cada evento vira uma bolinha no
// caminho dele; ao lado, o que aconteceu e o faturamento correndo.
// Num período, cada dia com movimento ganha o mesmo tempo de tela e as noites
// e os dias parados são pulados.

const BR = 3 * 3600000; // horário de Brasília (UTC-3), como o motor
const HOUR = 3600000;
const BASE_MS = 75000;  // o dia inteiro em 75 s na velocidade 1x
const MAX_DAYS = 31;    // período mais longo que dá para reviver de uma vez
// Tempo de tela de cada dia: 75 s num dia só; num período, menos por dia (mínimo 12 s).
const dayMsFor = (n: number) => (n <= 1 ? BASE_MS : Math.max(12000, Math.round(240000 / n)));
const hhmm = (t: number) => new Date(t - BR).toISOString().slice(11, 16);
const first = (name: string, fallback: string) => name.trim().split(/\s+/)[0] || fallback;

interface Line { key: string; t: number; d: number; text: string; color: string; good?: boolean }
interface Range { from: number; to: number }
type Who = "all" | "ia" | "eq";
const AI_COLOR = "#7c3aed";
// Quem fez: IA do WhatsApp ou uma pessoa da equipe (o que não tem registro fica só em "Todos").
const whoOf = (model: Model, e: Ev): Who | null => (!e.sl ? null : model.ai.ids.has(e.sl) ? "ia" : "eq");
// Pedaço do dia com movimento: da hora cheia antes do 1º evento até 10 min depois do último.
interface Seg { d: number; s: number; e: number }

function describe(model: Model, e: Ev, who0 = "Paciente"): string | null {
  const f = model.byId.get(e.f);
  const who = first(model.people.get(e.p)?.name ?? "", who0);
  const proc = (k: string) => (f ? stepOf(f, k as never)?.procedure : undefined) ?? f?.name ?? "";
  const seller = e.sl ? model.team.find((x) => x.id === e.sl)?.name : undefined;
  const byAi = !!e.sl && model.ai.ids.has(e.sl);
  const by = byAi ? " · pela IA" : seller ? ` · ${seller.split(" ·")[0].split(" ")[0]}` : "";
  switch (e.k) {
    case "entry": return `${who} chegou para ${proc("entry")}${e.s ? ` · ${e.s}` : ""}${by}`;
    case "return": return `${who} voltou para ${proc("entry")}${by}`;
    case "direct": return `${who} fez ${proc(e.n)}${by}`;
    case "offer": return e.a ? `${who} aceitou ${proc(e.n)}${by}` : `${who} disse não para ${proc(e.n)}${by}`;
    case "bridge": return `${who} foi para ${model.byId.get(e.to ?? "")?.name.replace(/^Funil\s+/i, "") ?? "outro funil"}`;
    case "deal": return `IA fechou com ${who}: ${e.r ?? proc("entry")}${e.v ? ` · ${brl(e.v)}` : ""}`;
    case "fu": return e.n === "ia" ? `IA do WhatsApp: follow-up para ${who}` : `${seller ?? "Equipe"}: ${(RULE_META[e.n as keyof typeof RULE_META]?.name ?? "follow-up").toLowerCase()} para ${who}`;
    default: return null;
  }
}

export function Replay({ model, board, hops, onClose }: {
  model: Model;
  board: React.RefObject<BoardHandle | null>;
  hops: (e: Ev) => Hop[];
  onClose: () => void;
}) {
  // Dias com movimento (até 6, do mais recente para trás).
  const days = useMemo(() => {
    const n = new Map<number, number>();
    for (const e of [...model.ev, ...model.ai.deals]) if (e.t !== undefined && e.t <= model.now && e.d > model.today - 21 && describe(model, e)) n.set(e.d, (n.get(e.d) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[0] - a[0]).slice(0, 6);
  }, [model]);
  // Hoje, se já tem movimento; senão o último dia com movimento.
  const [range, setRange] = useState<Range>(() => {
    const d = (days.find(([d, c]) => d === model.today && c >= 6) ?? days.find(([d]) => d < model.today) ?? days[0])?.[0] ?? model.today;
    return { from: d, to: d };
  });
  const [run, setRun] = useState(0);
  const [who, setWho] = useState<Who>("all");
  // recolhido: vira uma pílula pequena e o dia continua passando no quadro
  const [min, setMin] = useState(false);
  return (
    <ReplayRun key={`${range.from}:${range.to}:${run}:${who}`} model={model} board={board} hops={hops} range={range} days={days} who={who} onWho={setWho} min={min} onMin={setMin}
      onRange={setRange} onRestart={() => setRun((r) => r + 1)} onClose={onClose} />
  );
}

function ReplayRun({ model, board, hops, range, days, who, onWho, min, onMin, onRange, onRestart, onClose }: {
  model: Model;
  board: React.RefObject<BoardHandle | null>;
  hops: (e: Ev) => Hop[];
  range: Range;
  days: [number, number][];
  who: Who;
  onWho: (w: Who) => void;
  min: boolean;
  onMin: (v: boolean) => void;
  onRange: (r: Range) => void;
  onRestart: () => void;
  onClose: () => void;
}) {
  const { w } = useSegText();
  const { from, to } = range, period = to > from;
  // Em ordem de dia e depois de hora: alguns eventos têm o dia do registro e a hora de outro momento.
  const evs = useMemo(
    () => [...model.ev, ...model.ai.deals].filter((e) => e.d >= from && e.d <= to && e.t !== undefined && e.t <= model.now && (who === "all" || whoOf(model, e) === who) && describe(model, e)).sort((a, b) => a.d - b.d || a.t! - b.t!),
    [model, from, to, who],
  );
  // Linha do tempo "virtual": o dia i vai de i a i+1, e cada evento ganha a posição dele ali.
  const { segs, vts } = useMemo(() => {
    const segs: Seg[] = [], vts: number[] = [];
    for (const e of evs) {
      let g = segs[segs.length - 1];
      if (!g || g.d !== e.d) { g = { d: e.d, s: Math.floor((e.t! - BR) / HOUR) * HOUR + BR, e: 0 }; segs.push(g); }
      g.s = Math.min(g.s, Math.floor((e.t! - BR) / HOUR) * HOUR + BR);
      g.e = Math.max(g.e, e.t! + 10 * 60000, g.s + HOUR);
    }
    if (!segs.length) { const s = from * 86400000 + BR + 7 * HOUR; segs.push({ d: from, s, e: s + 11 * HOUR }); }
    let i = 0;
    for (const e of evs) {
      while (i < segs.length - 1 && segs[i].d !== e.d) i++;
      const g = segs[i];
      vts.push(i + Math.min(1, Math.max(0, (e.t! - g.s) / (g.e - g.s))));
    }
    return { segs, vts };
  }, [evs, from]);
  const V = segs.length;
  const realAt = (v: number) => { const i = Math.max(0, Math.min(V - 1, Math.floor(v || 0))), g = segs[i]; return { d: g.d, t: g.s + Math.min(1, v - i) * (g.e - g.s) }; };

  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [clock, setClock] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [tot, setTot] = useState({ ent: 0, acc: 0, rev: 0 });
  const idx = useRef(0);
  const clockRef = useRef(0);

  useEffect(() => {
    if (!playing) return;
    const rate = speed / dayMsFor(V);
    let raf = 0, last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(100, now - last); last = now;
      const c = Math.min(V, clockRef.current + dt * rate);
      clockRef.current = c;
      const fresh: Line[] = [];
      const add = { ent: 0, acc: 0, rev: 0 };
      let fired = 0;
      // no máximo 3 bolinhas por quadro: o resto sai nos quadros seguintes
      while (idx.current < evs.length && vts[idx.current] <= c && fired < 3) {
        const e = evs[idx.current++];
        const color = whoOf(model, e) === "ia" ? AI_COLOR : model.byId.get(e.f)?.color ?? "#0d9488";
        const h = hops(e);
        if (h.length) { board.current?.animate(h, model.people.get(e.p)?.name ?? "", color); fired++; }
        if (e.k === "entry") add.ent++;
        if ((e.k === "offer" && e.a) || e.k === "direct") add.acc++;
        if (e.k !== "deal") add.rev += e.v || 0; // o fechamento da IA já entra pela agenda e pelas ofertas
        const text = describe(model, e, w("Paciente"));
        if (text) fresh.push({ key: String(idx.current), t: e.t!, d: e.d, text, color, good: (e.k === "offer" && e.a) || e.k === "direct" || e.k === "entry" || e.k === "deal" });
      }
      setClock(c);
      if (fresh.length) {
        setLines((l) => [...fresh.reverse(), ...l].slice(0, 5));
        setTot((x) => ({ ent: x.ent + add.ent, acc: x.acc + add.acc, rev: x.rev + add.rev }));
      }
      if (c >= V && idx.current >= evs.length) { setPlaying(false); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, evs, vts, V, model, hops, board]);

  const ended = !playing && clock >= V;
  const pct = Math.min(100, (clock / V) * 100);
  const now = realAt(clock);
  const dayName = (d: number) => (d === model.today ? "Hoje" : d === model.today - 1 ? "Ontem" : dLab(d));
  const title = period ? `${dLab(from)} a ${dLab(to)}` : from === model.today ? "hoje" : from === model.today - 1 ? "ontem" : `o dia ${dLab(from)}`;

  // Escolher outro dia ou um período (de / até), de quando a clínica começou até hoje.
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState({ from: ymdOf(from), to: ymdOf(to) });
  const okYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  const dF = okYmd(draft.from) ? dayOfYmd(draft.from) : NaN, dT = okYmd(draft.to) ? dayOfYmd(draft.to) : NaN;
  const err = !Number.isFinite(dF) || !Number.isFinite(dT) ? "Escolha as duas datas."
    : dT < dF ? "A data final vem antes da inicial."
    : dF < model.firstDay || dT > model.today ? `Escolha entre ${dLab(model.firstDay)} e hoje.`
    : dT - dF + 1 > MAX_DAYS ? `No máximo ${MAX_DAYS} dias de uma vez.` : null;
  const minYmd = ymdOf(model.firstDay), maxYmd = ymdOf(model.today);

  if (min) return (
    <div data-ui className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-full border border-slate-200 bg-white/95 py-1 pl-3 pr-1 shadow-md backdrop-blur"
      role="region" aria-label="Reviver o dia (recolhido)">
      <span className={`h-2 w-2 rounded-full ${playing ? "animate-pulse bg-violet-500" : "bg-slate-300"}`} />
      <span className="ml-1 text-sm font-semibold tabular-nums text-slate-800">{period ? `${dLab(now.d)} · ` : ""}{hhmm(now.t)}</span>
      <span className="relative mx-2 h-1 w-14 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <span className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-teal-400 to-violet-500" style={{ width: `${pct}%` }} />
      </span>
      {ended ? (
        <button type="button" onClick={onRestart} className="flex h-8 w-8 items-center justify-center rounded-full text-violet-700 hover:bg-violet-50" aria-label="Reviver de novo"><RotateCcw className="h-4 w-4" /></button>
      ) : (
        <button type="button" onClick={() => setPlaying((p) => !p)} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100" aria-label={playing ? "Pausar" : "Continuar"}>
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
      )}
      <button type="button" onClick={() => onMin(false)} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100" aria-label="Mostrar o painel do Reviver" title="Mostrar">
        <ChevronDown className="h-4 w-4" />
      </button>
      <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100" aria-label="Fechar e voltar ao ao vivo"><X className="h-4 w-4" /></button>
    </div>
  );

  return (
    <div data-ui className="absolute right-3 top-3 z-10 w-[min(330px,calc(100%-24px))] rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-lg backdrop-blur"
      role="region" aria-label="Reviver o dia">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <span className={`h-2.5 w-2.5 rounded-full ${playing ? "animate-pulse bg-violet-500" : "bg-slate-300"}`} />
          Revivendo {title}
        </span>
        <span className="flex items-center gap-0.5">
          <button type="button" onClick={() => onMin(true)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Esconder o painel (o dia continua passando)" title="Esconder">
            <ChevronUp className="h-4 w-4" />
          </button>
          <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Fechar e voltar ao ao vivo">
            <X className="h-4 w-4" />
          </button>
        </span>
      </div>

      <div className="mt-2 flex items-end justify-between">
        <p className="text-4xl font-semibold tabular-nums tracking-tight text-slate-900">
          {hhmm(now.t)}{period && <span className="ml-2 text-base font-medium text-slate-500">{dayName(now.d)}</span>}
        </p>
        <p className="pb-1 text-right text-xs text-slate-500">{num(evs.length)} acontecimentos</p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-violet-500" style={{ width: `${pct}%` }} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
        <Box label="Entradas" value={num(tot.ent)} />
        <Box label="Fecharam" value={num(tot.acc)} />
        <Box label="Faturado" value={brl(tot.rev)} strong />
      </div>

      <ul className="mt-3 min-h-[7.5rem] space-y-1">
        {lines.length === 0 && <li className="text-xs text-slate-500">{evs.length ? (period ? "O período começa já já…" : "O dia começa já já…") : period ? "Sem movimento neste período." : "Sem movimento neste dia."}</li>}
        {lines.map((l) => (
          <li key={l.key} className="flex items-start gap-2 text-[13px] leading-snug text-slate-700">
            <span className="mt-1 h-2 w-2 flex-none rounded-full" style={{ background: l.color }} />
            <span className={`${period ? "w-[4.6rem]" : "w-10"} flex-none tabular-nums text-slate-400`}>{period ? `${dLab(l.d)} ` : ""}{hhmm(l.t)}</span>
            <span className={l.good ? "text-slate-900" : ""}>{l.text}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-center gap-1.5">
        {ended ? (
          <button type="button" onClick={onRestart} className="flex h-9 items-center gap-1.5 rounded-xl bg-violet-600 px-3 text-sm font-semibold text-white hover:bg-violet-700">
            <RotateCcw className="h-4 w-4" /> De novo
          </button>
        ) : (
          <button type="button" onClick={() => setPlaying((p) => !p)} className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-slate-700" aria-label={playing ? "Pausar" : "Continuar"}>
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        )}
        <div className="flex rounded-xl bg-slate-100 p-0.5" role="group" aria-label="Velocidade">
          {(period ? [1, 2, 4, 8] : [1, 2, 4]).map((v) => (
            <button key={v} type="button" aria-pressed={speed === v} onClick={() => setSpeed(v)}
              className={`rounded-lg px-2 py-1 text-xs font-semibold ${speed === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>{v}x</button>
          ))}
        </div>
        <select value={picking ? "outro" : period ? "periodo" : from} aria-label="Dia"
          onChange={(e) => { const v = e.target.value; if (v === "outro") { setDraft({ from: ymdOf(from), to: ymdOf(to) }); setPicking(true); } else if (v !== "periodo") { setPicking(false); onRange({ from: Number(v), to: Number(v) }); } }}
          className="ml-auto h-9 min-w-0 max-w-[9.5rem] rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-700">
          {days.map(([d, c]) => <option key={d} value={d}>{dayName(d)} · {num(c)}</option>)}
          {!period && !days.some(([d]) => d === from) && <option value={from}>{dayName(from)}</option>}
          {period && <option value="periodo">{dLab(from)} a {dLab(to)}</option>}
          <option value="outro">Escolher datas…</option>
        </select>
      </div>
      {picking && (
        <form className="mt-2 rounded-xl bg-slate-50 p-2.5" onSubmit={(e) => { e.preventDefault(); if (!err) { setPicking(false); onRange({ from: dF, to: dT }); } }}>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-medium text-slate-600">De
              <input type="date" required min={minYmd} max={maxYmd} value={draft.from}
                onChange={(e) => { const v = e.target.value; setDraft((x) => ({ from: v, to: okYmd(v) && x.to < v ? v : x.to })); }}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-1.5 text-sm text-slate-800" />
            </label>
            <label className="text-xs font-medium text-slate-600">Até
              <input type="date" required min={okYmd(draft.from) ? draft.from : minYmd} max={maxYmd} value={draft.to}
                onChange={(e) => { const v = e.target.value; setDraft((x) => ({ ...x, to: v })); }}
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-1.5 text-sm text-slate-800" />
            </label>
          </div>
          <p className="mt-1.5 min-h-4 text-xs text-slate-500" aria-live="polite">{err ?? (dT > dF ? `${num(dT - dF + 1)} dias, só os com movimento.` : "Um dia só.")}</p>
          <div className="mt-1.5 flex gap-1.5">
            <button type="submit" disabled={!!err} className="h-8 flex-1 rounded-lg bg-violet-600 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-40">Reviver</button>
            <button type="button" onClick={() => setPicking(false)} className="h-8 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100">Cancelar</button>
          </div>
        </form>
      )}
      {model.ai.on && (
        <div className="mt-2 flex rounded-xl bg-slate-100 p-0.5" role="group" aria-label="Quem fez">
          {([["all", "Tudo"], ["ia", "Só a IA"], ["eq", "Só a equipe"]] as [Who, string][]).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={who === k} onClick={() => onWho(k)}
              className={`flex-1 rounded-lg py-1 text-xs font-semibold ${who === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>{label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function Box({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`rounded-xl px-1.5 py-2 ${strong ? "bg-teal-50" : "bg-slate-50"}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-0.5 truncate text-sm font-semibold tabular-nums ${strong ? "text-teal-700" : "text-slate-900"}`}>{value}</p>
    </div>
  );
}
