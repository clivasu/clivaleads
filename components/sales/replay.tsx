"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, X } from "lucide-react";
import { RULE_META } from "@/lib/sales/config";
import { brl, dLab, num, stepOf, type Ev, type Model } from "@/lib/sales/engine";
import type { BoardHandle, Hop } from "./board";

// Reviver o dia: o dia escolhido passa de novo no quadro, na ordem em que
// aconteceu, com um relógio acelerado. Cada evento vira uma bolinha no caminho
// dele; ao lado, o que aconteceu e o faturamento correndo.

const BR = 3 * 3600000; // horário de Brasília (UTC-3), como o motor
const HOUR = 3600000;
const BASE_MS = 75000;  // o dia inteiro em 75 s na velocidade 1x
const hhmm = (t: number) => new Date(t - BR).toISOString().slice(11, 16);
const first = (name: string) => name.trim().split(/\s+/)[0] || "Paciente";

interface Line { key: string; t: number; text: string; color: string; good?: boolean }

function describe(model: Model, e: Ev): string | null {
  const f = model.byId.get(e.f);
  const who = first(model.people.get(e.p)?.name ?? "");
  const proc = (k: string) => (f ? stepOf(f, k as never)?.procedure : undefined) ?? f?.name ?? "";
  const seller = e.sl ? model.team.find((x) => x.id === e.sl)?.name : undefined;
  const by = seller ? ` · ${seller.split(" ·")[0].split(" ")[0]}` : "";
  switch (e.k) {
    case "entry": return `${who} chegou para ${proc("entry")}${e.s ? ` · ${e.s}` : ""}`;
    case "return": return `${who} voltou para ${proc("entry")}`;
    case "direct": return `${who} fez ${proc(e.n)}`;
    case "offer": return e.a ? `${who} aceitou ${proc(e.n)}${by}` : `${who} disse não para ${proc(e.n)}${by}`;
    case "bridge": return `${who} foi para ${model.byId.get(e.to ?? "")?.name.replace(/^Funil\s+/i, "") ?? "outro funil"}`;
    case "fu": return `${seller ?? "Equipe"}: ${(RULE_META[e.n as keyof typeof RULE_META]?.name ?? "follow-up").toLowerCase()} para ${who}`;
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
    for (const e of model.ev) if (e.t !== undefined && e.t <= model.now && e.d > model.today - 21 && describe(model, e)) n.set(e.d, (n.get(e.d) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[0] - a[0]).slice(0, 6);
  }, [model]);
  // Hoje, se já tem movimento; senão o último dia com movimento.
  const [day, setDay] = useState(() => (days.find(([d, c]) => d === model.today && c >= 6) ?? days.find(([d]) => d < model.today) ?? days[0])?.[0] ?? model.today);
  const [run, setRun] = useState(0);
  // recolhido: vira uma pílula pequena e o dia continua passando no quadro
  const [min, setMin] = useState(false);
  return (
    <ReplayRun key={`${day}:${run}`} model={model} board={board} hops={hops} day={day} days={days} min={min} onMin={setMin}
      onDay={setDay} onRestart={() => setRun((r) => r + 1)} onClose={onClose} />
  );
}

function ReplayRun({ model, board, hops, day, days, min, onMin, onDay, onRestart, onClose }: {
  model: Model;
  board: React.RefObject<BoardHandle | null>;
  hops: (e: Ev) => Hop[];
  day: number;
  days: [number, number][];
  min: boolean;
  onMin: (v: boolean) => void;
  onDay: (d: number) => void;
  onRestart: () => void;
  onClose: () => void;
}) {
  const evs = useMemo(
    () => model.ev.filter((e) => e.d === day && e.t !== undefined && e.t <= model.now && describe(model, e)).sort((a, b) => a.t! - b.t!),
    [model, day],
  );
  const t0 = evs.length ? Math.floor((evs[0].t! - BR) / HOUR) * HOUR + BR : day * 86400000 + BR + 7 * HOUR;
  const t1 = evs.length ? Math.max(evs[evs.length - 1].t! + 10 * 60000, t0 + HOUR) : t0 + 11 * HOUR;

  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [clock, setClock] = useState(t0);
  const [lines, setLines] = useState<Line[]>([]);
  const [tot, setTot] = useState({ ent: 0, acc: 0, rev: 0 });
  const idx = useRef(0);
  const clockRef = useRef(t0);

  useEffect(() => {
    if (!playing) return;
    const rate = ((t1 - t0) / BASE_MS) * speed;
    let raf = 0, last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(100, now - last); last = now;
      const c = Math.min(t1, clockRef.current + dt * rate);
      clockRef.current = c;
      const fresh: Line[] = [];
      const add = { ent: 0, acc: 0, rev: 0 };
      let fired = 0;
      // no máximo 3 bolinhas por quadro: o resto sai nos quadros seguintes
      while (idx.current < evs.length && evs[idx.current].t! <= c && fired < 3) {
        const e = evs[idx.current++];
        const color = model.byId.get(e.f)?.color ?? "#0d9488";
        const h = hops(e);
        if (h.length) { board.current?.animate(h, model.people.get(e.p)?.name ?? "", color); fired++; }
        if (e.k === "entry") add.ent++;
        if ((e.k === "offer" && e.a) || e.k === "direct") add.acc++;
        add.rev += e.v || 0;
        const text = describe(model, e);
        if (text) fresh.push({ key: String(idx.current), t: e.t!, text, color, good: (e.k === "offer" && e.a) || e.k === "direct" || e.k === "entry" });
      }
      setClock(c);
      if (fresh.length) {
        setLines((l) => [...fresh.reverse(), ...l].slice(0, 5));
        setTot((x) => ({ ent: x.ent + add.ent, acc: x.acc + add.acc, rev: x.rev + add.rev }));
      }
      if (c >= t1 && idx.current >= evs.length) { setPlaying(false); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, evs, t0, t1, model, hops, board]);

  const ended = !playing && clock >= t1;
  const pct = Math.min(100, ((clock - t0) / (t1 - t0)) * 100);
  const dayName = (d: number) => (d === model.today ? "Hoje" : d === model.today - 1 ? "Ontem" : dLab(d));
  const title = day === model.today ? "hoje" : day === model.today - 1 ? "ontem" : `o dia ${dLab(day)}`;

  if (min) return (
    <div data-ui className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-full border border-slate-200 bg-white/95 py-1 pl-3 pr-1 shadow-md backdrop-blur"
      role="region" aria-label="Reviver o dia (recolhido)">
      <span className={`h-2 w-2 rounded-full ${playing ? "animate-pulse bg-violet-500" : "bg-slate-300"}`} />
      <span className="ml-1 text-sm font-semibold tabular-nums text-slate-800">{hhmm(clock)}</span>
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
        <p className="text-4xl font-semibold tabular-nums tracking-tight text-slate-900">{hhmm(clock)}</p>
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
        {lines.length === 0 && <li className="text-xs text-slate-500">{evs.length ? "O dia começa já já…" : "Sem movimento neste dia."}</li>}
        {lines.map((l) => (
          <li key={l.key} className="flex items-start gap-2 text-[13px] leading-snug text-slate-700">
            <span className="mt-1 h-2 w-2 flex-none rounded-full" style={{ background: l.color }} />
            <span className="w-10 flex-none tabular-nums text-slate-400">{hhmm(l.t)}</span>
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
          {[1, 2, 4].map((v) => (
            <button key={v} type="button" aria-pressed={speed === v} onClick={() => setSpeed(v)}
              className={`rounded-lg px-2 py-1 text-xs font-semibold ${speed === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>{v}x</button>
          ))}
        </div>
        <select value={day} onChange={(e) => onDay(Number(e.target.value))} aria-label="Dia"
          className="ml-auto h-9 rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-700">
          {days.map(([d, c]) => <option key={d} value={d}>{dayName(d)} · {num(c)}</option>)}
          {!days.some(([d]) => d === day) && <option value={day}>{dayName(day)}</option>}
        </select>
      </div>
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
