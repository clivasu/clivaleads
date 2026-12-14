"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { CircleHelp, LayoutGrid, Maximize2, Minimize2, Minus, Plus, ScanSearch, SlidersHorizontal, Undo2 } from "lucide-react";
import { useI18n } from "@/components/i18n/provider";
import type { AppDict } from "@/lib/i18n/app";
import { fmt } from "@/lib/i18n/config";
import { PLAN_COLOR, initials } from "@/lib/sales/config";
import { brl, kbrl, nodeStat, num, type Metrics, type Model } from "@/lib/sales/engine";
import { CARD_TYPE, CardBody, cardTitle } from "./cards";
import { geom, layout, laneY, LANE_H, LANE_W, LANE_X, pointAt, type BoardEdge, type BoardNode, type Geom } from "./layout";
import s from "./sales.module.css";

// Quadro estilo Miro: faixas por funil, Card ID, linhas com números do período
// e pacientes andando pelas linhas quando algo acontece hoje.

export type Hop = [string, string];
export interface BoardHandle { animate: (hops: Hop[], name: string, color: string) => void; fit: () => void; focus: (id: string) => void }

const EDGE_CLASS: Record<BoardEdge["k"], string> = { flow: s.eFlow, bridge0: s.eFlow, yes: s.eYes, no: s.eNo, reheat: s.eReheat, loop: s.eLoop, bridge: s.eBridge, plan: s.ePlan, ai: s.eAi };
export const AI_COLOR = "#7c3aed";
const MARK: Record<string, string> = { flow: "#94a3b8", yes: "#059669", no: "#e11d48", ora: "#ea580c", loop: "#0d9488", plan: PLAN_COLOR, ai: AI_COLOR };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const REDUCED = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

interface Props {
  model: Model;
  m: Metrics | null;
  periodLabel: string;
  storageKey: string;
  selected: string | null;
  live: boolean;
  hud: string;
  canEdit: boolean;
  onOpen: (id: string | null) => void;
  onRules: () => void;
  onNewFunnel: () => void;
  height: string;
  expanded: boolean;
  onExpand: () => void;
  onTour?: () => void;
  onFocus: (funnelId: string) => void;
  onLive: () => void;
}

export const Board = forwardRef<BoardHandle, Props>(function Board(
  { model, m, periodLabel, storageKey, selected, live, hud, canEdit, onOpen, onRules, onNewFunnel, height, expanded, onExpand, onTour, onFocus, onLive }, ref,
) {
  const { t } = useI18n();
  const T = t.ecoFocus;
  const base = useMemo(() => layout(model), [model]);
  const posKey = `cliva-eco-pos:${storageKey}`;
  const [pos, setPos] = useState<Record<string, [number, number]>>({});
  const [history, setHistory] = useState<Record<string, [number, number]>[]>([]);
  useEffect(() => {
    try { const raw = localStorage.getItem(posKey); if (raw) setPos(JSON.parse(raw)); } catch { /* navegador sem armazenamento */ }
  }, [posKey]);
  const savePos = (p: Record<string, [number, number]>) => { setPos(p); try { localStorage.setItem(posKey, JSON.stringify(p)); } catch { /* ignore */ } };

  const nodes = useMemo(() => base.nodes.map((n) => (pos[n.id] ? { ...n, x: pos[n.id][0], y: pos[n.id][1] } : n)), [base, pos]);
  const nm = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const nmRef = useRef(nm);
  nmRef.current = nm;
  const laneOf = useCallback((f?: string) => Math.max(0, model.funnels.findIndex((x) => x.id === f)), [model]);
  const geoms = useMemo(() => base.edges.map((e) => ({ e, g: geom(e, nm, laneOf) })).filter((x): x is { e: BoardEdge; g: Geom } => !!x.g), [base, nm, laneOf]);

  const cv = useRef<HTMLDivElement>(null);
  const [V, setV] = useState({ x: 0, y: 0, z: 0.6 });
  const Vref = useRef(V);
  Vref.current = V;
  const [size, setSize] = useState({ w: 800, h: 600 });
  // câmera deslizando até um card (tour); qualquer gesto da pessoa corta o deslize
  const [glide, setGlide] = useState(false);

  // Enquadra tudo o que está desenhado (faixas e cards, inclusive os arrastados).
  const fit = useCallback(() => {
    const el = cv.current; if (!el) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (x: number, y: number, w: number, h: number) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); };
    model.funnels.forEach((_, i) => add(LANE_X, laneY(i), LANE_W, LANE_H));
    nodes.forEach((n) => add(n.x, n.y, n.w, n.h));
    if (!Number.isFinite(x0)) { x0 = base.bounds.x; y0 = base.bounds.y; x1 = x0 + base.bounds.w; y1 = y0 + base.bounds.h; }
    // folga para as linhas que correm por fora das faixas (pontes e plano)
    x0 -= 200; x1 += 40; y0 -= 70; y1 += 70;
    const W = el.clientWidth, H = el.clientHeight, bw = x1 - x0, bh = y1 - y0, pad = 24;
    const z = clamp(Math.min((W - pad * 2) / bw, (H - pad * 2) / bh), 0.15, 1.2);
    setV({ z, x: (W - bw * z) / 2 - x0 * z, y: (H - bh * z) / 2 - y0 * z });
  }, [base, nodes, model.funnels]);
  useEffect(() => {
    const el = cv.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    // Abre mostrando a primeira faixa inteira (no celular, o começo do funil).
    // Com a IA do WhatsApp (Elite), o card dela entra na primeira vista, à esquerda.
    const W = el.clientWidth, H = el.clientHeight, left = model.ai.on ? -680 : LANE_X;
    if (W < 700) setV({ z: 0.42, x: 24, y: 24 });
    else { const z = clamp(Math.min(W / (LANE_X + LANE_W - left + 120), H / (LANE_H * 1.25)), 0.3, 0.85); setV({ z, x: 40 - left * z, y: 30 }); }
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomAt = (k: number, cx: number, cy: number) => setV((v) => {
    const nz = clamp(v.z * k, 0.15, 2.5), wx = (cx - v.x) / v.z, wy = (cy - v.y) / v.z;
    return { z: nz, x: cx - wx * nz, y: cy - wy * nz };
  });

  // wheel: Ctrl/pinça = zoom; roda = mover
  useEffect(() => {
    const el = cv.current; if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setGlide(false);
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
      else setV((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // ponteiros: arrastar o quadro, arrastar card, pinça
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ kind: "pan" | "node" | "pinch"; id?: string; sx: number; sy: number; ox: number; oy: number; moved: boolean; d0?: number; z0?: number } | null>(null);
  const [panning, setPanning] = useState(false);
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("[data-ui]")) return;
    setGlide(false);
    const el = cv.current!; el.setPointerCapture(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      drag.current = { kind: "pinch", sx: (a.x + b.x) / 2, sy: (a.y + b.y) / 2, ox: 0, oy: 0, moved: true, d0: Math.hypot(a.x - b.x, a.y - b.y), z0: Vref.current.z };
      return;
    }
    const nodeEl = (e.target as HTMLElement).closest<HTMLElement>("[data-node]");
    const id = nodeEl?.dataset.node;
    const n = id ? nm.get(id) : undefined;
    if (n) drag.current = { kind: "node", id, sx: e.clientX, sy: e.clientY, ox: n.x, oy: n.y, moved: false };
    else { drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, ox: Vref.current.x, oy: Vref.current.y, moved: false }; setPanning(true); }
  };
  const live_pos = useRef<Record<string, [number, number]> | null>(null);
  const onMove = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId)) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = drag.current; if (!d) return;
    if (d.kind === "pinch" && ptrs.current.size >= 2) {
      const [a, b] = [...ptrs.current.values()], r = cv.current!.getBoundingClientRect();
      const k = Math.hypot(a.x - b.x, a.y - b.y) / (d.d0 || 1), target = clamp((d.z0 ?? 1) * k, 0.15, 2.5);
      zoomAt(target / Vref.current.z, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      return;
    }
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    if (d.kind === "pan") setV((v) => ({ ...v, x: d.ox + dx, y: d.oy + dy }));
    else if (d.kind === "node" && d.id) {
      const z = Vref.current.z;
      const next = { ...(live_pos.current ?? pos), [d.id]: [Math.round(d.ox + dx / z), Math.round(d.oy + dy / z)] as [number, number] };
      live_pos.current = next; setPos(next);
    }
  };
  const onUp = (e: React.PointerEvent) => {
    ptrs.current.delete(e.pointerId);
    const d = drag.current;
    if (ptrs.current.size) return;
    drag.current = null; setPanning(false);
    if (!d) return;
    if (d.kind === "node" && d.moved && live_pos.current) { setHistory((h) => [...h.slice(-30), pos]); savePos(live_pos.current); live_pos.current = null; return; }
    live_pos.current = null;
    if (!d.moved) onOpen(d.kind === "node" ? d.id ?? null : null);
  };

  // tokens (pacientes andando)
  const tokLayer = useRef<HTMLDivElement>(null);
  const nodeEls = useRef(new Map<string, HTMLElement>());
  const toks = useRef<{ el: HTMLElement; hops: Hop[]; i: number; t0: number; dur: number; g: Geom | null }[]>([]);
  const gRef = useRef(geoms); gRef.current = geoms;
  const raf = useRef(0);
  const ping = (id: string) => { const el = nodeEls.current.get(id); if (!el || REDUCED) return; el.classList.remove(s.ping); void el.offsetWidth; el.classList.add(s.ping); };
  const startHop = (t: (typeof toks.current)[number], when: number) => {
    const [a, b] = t.hops[t.i];
    t.g = gRef.current.find((x) => x.e.from === a && x.e.to === b)?.g ?? null;
    t.t0 = when; t.dur = t.g ? clamp(t.g.len / 0.32, 700, 2600) : 0;
  };
  const frame = useCallback((now: number) => {
    for (const t of [...toks.current]) {
      if (now < t.t0) continue;
      const k = t.dur ? Math.min(1, (now - t.t0) / t.dur) : 1;
      if (t.g) { const p = pointAt(t.g, k); t.el.style.transform = `translate(${p.x}px,${p.y}px)`; t.el.style.opacity = "1"; }
      if (k >= 1) {
        ping(t.hops[t.i][1]);
        t.i++;
        if (t.i >= t.hops.length) { t.el.style.opacity = "0"; const el = t.el; setTimeout(() => el.remove(), 400); toks.current = toks.current.filter((x) => x !== t); }
        else startHop(t, now + 220);
      }
    }
    raf.current = toks.current.length ? requestAnimationFrame(frame) : 0;
  }, []);
  // Depois de organizar, enquadra com as posições novas.
  const [fitTick, setFitTick] = useState(0);
  useEffect(() => { if (fitTick) fit(); }, [fitTick]); // eslint-disable-line react-hooks/exhaustive-deps
  useImperativeHandle(ref, () => ({
    fit,
    focus(id) {
      // "lane:<id>" mira o título da faixa (nome do funil, que abre o foco)
      const li = id.startsWith("lane:") ? model.funnels.findIndex((f) => f.id === id.slice(5)) : -1;
      const el = cv.current, n = li >= 0 ? { x: LANE_X, y: laneY(li), w: 640, h: 90 } : nmRef.current.get(id);
      if (!el || !n) return;
      const W = el.clientWidth, H = el.clientHeight;
      const z = clamp(Math.min((W * 0.6) / n.w, (H * 0.42) / n.h, W < 640 ? 0.75 : 1), 0.35, 1);
      setGlide(!REDUCED);
      // no celular o cartão do tour fica embaixo: o card sobe para o terço de cima
      setV({ z, x: W / 2 - (n.x + n.w / 2) * z, y: H * (W < 640 ? 0.18 : 0.36) - (n.y + n.h / 2) * z });
    },
    animate(hops, name, color) {
      if (REDUCED || !tokLayer.current || toks.current.length > 14) return;
      const ok = hops.filter(([a, b]) => gRef.current.some((x) => x.e.from === a && x.e.to === b));
      if (!ok.length) return;
      const el = document.createElement("div");
      el.className = s.tok; el.textContent = initials(name); el.style.background = color; el.style.opacity = "0";
      tokLayer.current.appendChild(el);
      const t = { el, hops: ok, i: 0, t0: 0, dur: 0, g: null as Geom | null };
      startHop(t, performance.now());
      toks.current.push(t);
      if (!raf.current) raf.current = requestAnimationFrame(frame);
    },
  }), [frame, fit, model.funnels]);
  useEffect(() => () => { cancelAnimationFrame(raf.current); }, []);

  const label = (e: BoardEdge) => {
    if (!e.lab || !m) return "";
    const n0 = nm.get(e.from), f = n0?.f ?? "";
    const st = (id: string) => nodeStat(m, id);
    let v = 0, t = "";
    if (e.lab === "src") { v = st(e.from).n; t = num(v); }
    else if (e.lab === "offer") { v = st(`${f}:${e.to.split(":")[1]}`).n; t = `${num(v)} ofertas`; }
    else if (e.lab.startsWith("acc-")) { v = st(`${f}:${e.lab.slice(4)}`).a; t = `${num(v)} sim`; }
    else if (e.lab.startsWith("no-")) { const x = st(`${f}:${e.lab.slice(3)}`); v = x.n - x.a; t = `${num(v)} não`; }
    else if (e.lab === "reheat") { v = st(`${f}:reheat`).a; t = `${num(v)} voltaram`; }
    else if (e.lab === "ret") { v = st(`${f}:ret`).n; t = `${num(v)} retornos`; }
    else if (e.lab === "bridge") { v = st(`${f}:bridge`).n; t = `${num(v)} para ${(model.byId.get(nm.get(e.from)?.to ?? "")?.name ?? "").replace(/^Funil\s+/i, "")}`; }
    else if (e.lab === "plan") { v = m.pjf[f] ?? 0; t = `${num(v)} no plano`; }
    else if (e.lab === "ai") { const to = e.to.split(":")[0], x = m.ai.byF[to]; v = x?.n ?? 0; t = `IA vendeu ${num(v)} · ${kbrl(x?.v ?? 0)}`; }
    return v > 0 ? t : "";
  };
  const markOf = (e: BoardEdge) => (e.k === "bridge" ? `f-${e.to.split(":")[0]}` : e.k === "yes" ? "yes" : e.k === "no" ? "no" : e.k === "reheat" ? "ora" : e.k === "loop" ? "loop" : e.k === "plan" ? "plan" : e.k === "ai" ? "ai" : "flow");
  const lineColor = (e: BoardEdge) => (e.k === "yes" ? MARK.yes : e.k === "no" ? MARK.no : e.k === "reheat" ? MARK.ora : e.k === "loop" ? MARK.loop : e.k === "plan" ? MARK.plan : e.k === "ai" ? MARK.ai : e.k === "bridge" ? model.byId.get(e.to.split(":")[0])?.color ?? MARK.flow : "#566473");
  const ruleOff = (n: BoardNode) => {
    const r = n.t === "cap" ? n.rule : n.t === "wait" ? "reheat" : n.t === "ret" ? "ret" : n.t === "bridge" ? "bridge" : n.t === "plan" ? "plan" : null;
    return r ? model.rules[r]?.enabled === false : false;
  };

  const b = base.bounds;

  const btn = "flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100";
  return (
    <div ref={cv} className={`${s.board} ${panning ? s.panning : ""}`} style={{ height }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      role="application" aria-label="Quadro do ecossistema de funis" data-tour="board">
      <div className={s.world} style={{ transform: `translate(${V.x}px,${V.y}px) scale(${V.z})`, transition: glide ? "transform .6s cubic-bezier(.2,.7,.2,1)" : undefined }}>
        {model.funnels.map((f, i) => (
          <div key={f.id} className={s.lane} style={{ ["--c" as string]: f.color, transform: `translate(${LANE_X}px,${laneY(i)}px)`, width: LANE_W, height: LANE_H }}>
            <button type="button" data-ui data-lane-focus={f.id} className={s.laneBtn} onClick={() => onFocus(f.id)}
              aria-label={fmt(T.open, { name: f.name })} title={fmt(T.open, { name: f.name })}>
              <h2>{f.name}<ScanSearch className={s.laneIcon} aria-hidden="true" /></h2>
            </button>
            <p>{(() => { const dr = f.professionalId && model.pros.find((x) => x.id === f.professionalId); return dr ? `${dr.name} · ` : ""; })()}Porta de entrada: {f.steps.find((x) => x.kind === "entry")?.procedure}</p>
          </div>
        ))}
        <svg className={s.edges} width="3600" height={Math.max(3000, b.h + 800)} aria-hidden="true">
          <defs>
            {Object.entries(MARK).map(([k, c]) => (
              <marker key={k} id={`m-${k}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" style={{ fill: c }} /></marker>
            ))}
            {model.funnels.map((f) => (
              <marker key={f.id} id={`m-f-${f.id}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" style={{ fill: f.color }} /></marker>
            ))}
          </defs>
          <g transform="translate(600 400)">
            {geoms.map(({ e, g }) => {
              const lb = label(e), p = lb ? pointAt(g, 0.5) : null, w = lb.length * 7.2 + 18;
              return (
                <g key={`${e.from}>${e.to}`}>
                  <path d={g.d} className={EDGE_CLASS[e.k]} style={e.k === "bridge" ? { stroke: model.byId.get(e.to.split(":")[0])?.color } : undefined} markerEnd={`url(#m-${markOf(e)})`} />
                  {p && (
                    <g className={s.elab} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
                      <rect x={-w / 2} y={-12} width={w} height={24} rx={12} />
                      <text y={4.5} textAnchor="middle" style={{ fill: lineColor(e) }}>{lb}</text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
        {nodes.map((n) => (
          <div key={n.id} data-node={n.id} ref={(el) => { if (el) nodeEls.current.set(n.id, el); else nodeEls.current.delete(n.id); }}
            className={`${s.nd} ${selected === n.id ? s.sel : ""} ${ruleOff(n) ? s.off : ""}`}
            style={{ transform: `translate(${n.x}px,${n.y}px)`, width: n.w, height: n.h }}
            tabIndex={0} role="button" aria-label={`${CARD_TYPE[n.t]}: ${cardTitle(n, model)}`}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(n.id); } }}>
            <CardBody n={n} model={model} m={m} periodLabel={periodLabel} />
          </div>
        ))}
        <div ref={tokLayer} />
      </div>

      {/* ferramentas */}
      <div data-ui data-tour="tools" className="absolute left-3 top-3 flex flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        <button type="button" className={btn} onClick={onRules} title="Regras de follow-up e venda" aria-label="Regras de follow-up e venda"><SlidersHorizontal className="h-5 w-5" /></button>
        {canEdit && <button type="button" className={btn} onClick={onNewFunnel} title="Novo funil" aria-label="Novo funil"><Plus className="h-5 w-5" /></button>}
        <button type="button" className={btn} onClick={() => { setHistory((h) => [...h.slice(-30), pos]); savePos({}); setFitTick((t) => t + 1); }} title="Organizar os cards" aria-label="Organizar os cards"><LayoutGrid className="h-5 w-5" /></button>
        <button type="button" className={btn} disabled={!history.length} onClick={() => { const last = history[history.length - 1]; if (last) { savePos(last); setHistory((h) => h.slice(0, -1)); } }} title="Desfazer" aria-label="Desfazer movimento"><Undo2 className={`h-5 w-5 ${history.length ? "" : "opacity-30"}`} /></button>
        {onTour && <button type="button" className={btn} onClick={onTour} title="Como funciona o ecossistema" aria-label="Como funciona o ecossistema"><CircleHelp className="h-5 w-5" /></button>}
      </div>

      {/* ao vivo: sempre minimizado numa bolinha; o resumo de hoje aparece ao passar o mouse */}
      <button type="button" data-ui data-tour="hud" onClick={onLive} aria-pressed={live}
        title={`${live ? T.live.on : T.live.off}. ${hud}`} aria-label={`${live ? T.live.pause : T.live.play}. ${hud}`}
        className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm hover:bg-slate-50">
        <span className={`h-3 w-3 rounded-full ${live ? "bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,.22)] motion-safe:animate-pulse" : "bg-slate-300"}`} />
      </button>

      <div data-ui className="absolute bottom-3 right-3 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
          <button type="button" className={btn} onClick={() => zoomAt(1 / 1.2, size.w / 2, size.h / 2)} aria-label="Diminuir zoom"><Minus className="h-5 w-5" /></button>
          <span className="w-12 text-center text-sm font-semibold tabular-nums text-slate-700">{Math.round(V.z * 100)}%</span>
          <button type="button" className={btn} onClick={() => zoomAt(1.2, size.w / 2, size.h / 2)} aria-label="Aumentar zoom"><Plus className="h-5 w-5" /></button>
          <button type="button" className={btn} onClick={onExpand} aria-label={expanded ? "Sair da tela cheia" : "Tela cheia com o ecossistema inteiro"} title={expanded ? "Sair da tela cheia (Esc)" : "Tela cheia"}>
            {expanded ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </div>
  );
});

export const hudText = (m: Metrics, T: AppDict["ecoFocus"], tag: string) => {
  let ent = 0, acc = 0;
  for (const k in m.F) ent += m.F[k].ent;
  for (const k in m.node) if (/:(up|ds1|ds2)$/.test(k)) acc += m.node[k].a;
  const n = (v: number) => v.toLocaleString(tag);
  return fmt(T.live.today, {
    ent: fmt(T.live.ent[ent === 1 ? 0 : 1], { n: n(ent) }),
    acc: fmt(T.live.acc[acc === 1 ? 0 : 1], { n: n(acc) }),
    rev: brl(m.rev),
  });
};
