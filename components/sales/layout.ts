import type { Model } from "@/lib/sales/engine";
import { stepOf } from "@/lib/sales/engine";
import type { OfferKind, RuleKey } from "@/lib/sales/types";

// Posição dos cards no quadro e o desenho das linhas entre eles.

export type NodeType = "src" | "score" | "ficha" | "reason" | "tag" | "wait" | "cap" | "ret" | "bridge" | "plan" | "ai";
export interface BoardNode {
  id: string; t: NodeType; f?: string; step?: "entry" | OfferKind; rule?: RuleKey; s?: string; to?: string;
  x: number; y: number; w: number; h: number;
}
export type EdgeKind = "flow" | "yes" | "no" | "reheat" | "loop" | "bridge0" | "bridge" | "plan" | "ai";
export interface BoardEdge { from: string; to: string; k: EdgeKind; lab?: string; fp?: Side; tp?: Side; bus?: "bridge" | "plan" | "ai" }
type Side = "r" | "l" | "t" | "b";
export interface XY { x: number; y: number }
export interface Geom { d: string; pts: XY[]; cum: number[]; len: number }

export const LANE_H = 600, LANE_GAP = 80, LANE_X = -60, LANE_W = 2050;
export const FICHA_H = 204; // card de procedimento (com a linha "IA x Equipe")
const AI_X = -640, AI_BUS = -300; // card da IA à esquerda das faixas e a linha que desce até cada funil
export const laneY = (i: number) => i * (LANE_H + LANE_GAP);

export function layout(model: Model): { nodes: BoardNode[]; edges: BoardEdge[]; bounds: { x: number; y: number; w: number; h: number } } {
  const nodes: BoardNode[] = [], edges: BoardEdge[] = [];
  const lanes = model.funnels.length;
  model.funnels.forEach((f, i) => {
    const y = laneY(i), c = f.id;
    const kinds = (["up", "ds1", "ds2"] as OfferKind[]).filter((k) => stepOf(f, k));
    const srcs = model.topSources.get(f.id) ?? [];
    srcs.forEach((s, j) => nodes.push({ id: `${c}:src:${s}`, t: "src", f: c, s, x: 0, y: y + 130 + j * 96, w: 64, h: 64 }));
    nodes.push({ id: `${c}:score`, t: "score", f: c, x: 500, y: y + 22, w: 470, h: 124 });
    nodes.push({ id: `${c}:entry`, t: "ficha", f: c, step: "entry", x: 170, y: y + 210, w: 240, h: FICHA_H });
    kinds.forEach((k, j) => nodes.push({ id: `${c}:${k}`, t: "ficha", f: c, step: k, x: 500 + 330 * j, y: y + 210, w: 240, h: FICHA_H }));
    const rx = 500 + 330 * kinds.length;
    nodes.push({ id: `${c}:reason`, t: "reason", f: c, x: rx, y: y + 210, w: 220, h: 184 });
    nodes.push({ id: `${c}:tag`, t: "tag", f: c, x: rx + 280, y: y + 280, w: 160, h: 44 });
    nodes.push({ id: `${c}:wait`, t: "wait", f: c, x: rx + 330, y: y + 40, w: 60, h: 60 });
    nodes.push({ id: `${c}:reheat`, t: "cap", f: c, rule: "reheat", x: rx - 240, y: y + 36, w: 256, h: 68 });
    nodes.push({ id: `${c}:posfu`, t: "cap", f: c, rule: "posfu", x: 520, y: y + 452, w: 256, h: 68 });
    nodes.push({ id: `${c}:ret`, t: "ret", f: c, x: 220, y: y + 450, w: 76, h: 76 });
    const to = f.bridgeTo && model.byId.has(f.bridgeTo) ? f.bridgeTo : null;
    if (to) nodes.push({ id: `${c}:bridge`, t: "bridge", f: c, to, x: -34, y: y + 446, w: 156, h: 130 });

    srcs.forEach((s) => edges.push({ from: `${c}:src:${s}`, to: `${c}:entry`, k: "flow", lab: "src" }));
    edges.push({ from: `${c}:entry`, to: `${c}:${kinds[0]}`, k: "flow", lab: "offer" });
    kinds.forEach((k, j) => {
      edges.push({ from: `${c}:${k}`, to: `${c}:posfu`, k: "yes", lab: `acc-${k}`, fp: "b", tp: j === 0 ? "t" : "r" });
      const next = kinds[j + 1];
      edges.push({ from: `${c}:${k}`, to: next ? `${c}:${next}` : `${c}:reason`, k: "no", lab: `no-${k}` });
    });
    edges.push({ from: `${c}:reason`, to: `${c}:tag`, k: "no" });
    edges.push({ from: `${c}:tag`, to: `${c}:wait`, k: "reheat", fp: "t", tp: "b" });
    edges.push({ from: `${c}:wait`, to: `${c}:reheat`, k: "reheat" });
    edges.push({ from: `${c}:reheat`, to: `${c}:${kinds[1] ?? kinds[0]}`, k: "reheat", fp: "l", tp: "t", lab: "reheat" });
    edges.push({ from: `${c}:posfu`, to: `${c}:ret`, k: "loop", lab: "ret" });
    edges.push({ from: `${c}:ret`, to: `${c}:entry`, k: "loop", fp: "t", tp: "b" });
    if (to) {
      edges.push({ from: `${c}:ret`, to: `${c}:bridge`, k: "bridge0" });
      edges.push({ from: `${c}:bridge`, to: `${to}:entry`, k: "bridge", bus: "bridge", lab: "bridge" });
    }
    if (model.plan.enabled) edges.push({ from: `${c}:ret`, to: "plan", k: "plan", bus: "plan", lab: "plan" });
    // IA do WhatsApp (Elite): uma seta até a porta de entrada de cada funil.
    if (model.ai.on) edges.push({ from: "ai", to: `${c}:entry`, k: "ai", bus: "ai", lab: "ai" });
  });
  const totalH = lanes ? laneY(lanes - 1) + LANE_H : 600;
  if (model.plan.enabled && lanes) nodes.push({ id: "plan", t: "plan", x: 2270, y: Math.max(40, totalH / 2 - 110), w: 220, h: 220 });
  if (model.ai.on && lanes) nodes.push({ id: "ai", t: "ai", x: AI_X, y: Math.max(20, Math.min(totalH / 2, 2 * (LANE_H + LANE_GAP)) - 150), w: 260, h: 300 });
  const x0 = model.ai.on && lanes ? AI_X - 40 : -280;
  return { nodes, edges, bounds: { x: x0, y: -150, w: 2540 - x0, h: totalH + 300 } };
}

const DIR: Record<Side, [number, number]> = { r: [1, 0], l: [-1, 0], t: [0, -1], b: [0, 1] };
const port = (n: BoardNode, s: Side): XY => (s === "r" ? { x: n.x + n.w, y: n.y + n.h / 2 } : s === "l" ? { x: n.x, y: n.y + n.h / 2 } : s === "t" ? { x: n.x + n.w / 2, y: n.y } : { x: n.x + n.w / 2, y: n.y + n.h });

function rpath(p: XY[], r: number) {
  let d = `M${p[0].x} ${p[0].y}`;
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1], l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
    if (!l1 || !l2) { d += `L${b.x} ${b.y}`; continue; }
    const k = Math.min(r, l1 / 2, l2 / 2);
    d += `L${b.x + ((a.x - b.x) * k) / l1} ${b.y + ((a.y - b.y) * k) / l1}Q${b.x} ${b.y} ${b.x + ((c.x - b.x) * k) / l2} ${b.y + ((c.y - b.y) * k) / l2}`;
  }
  const z = p[p.length - 1];
  return d + `L${z.x} ${z.y}`;
}
function mkG(pts: XY[], d: string): Geom {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { d, pts, cum, len: cum[cum.length - 1] || 1 };
}

// Linhas longas (ponte entre faixas e ida ao plano) correm por fora, em ângulo reto.
function busPts(e: BoardEdge, a: BoardNode, b: BoardNode, laneOf: (f?: string) => number): XY[] {
  if (e.bus === "ai") {
    // sai da direita do card da IA, desce pelo corredor e entra no card de entrada por cima das origens
    const sy = a.y + a.h / 2, ty = b.y - 100, xb = AI_BUS - 6 * laneOf(b.f);
    return [{ x: a.x + a.w, y: sy }, { x: xb, y: sy }, { x: xb, y: ty }, { x: b.x + 40, y: ty }, { x: b.x + 40, y: b.y }];
  }
  const si = laneOf(a.f);
  if (e.bus === "plan") {
    const s = { x: a.x + a.w / 2, y: a.y + a.h }, y1 = laneY(si) + LANE_H - 14, xT = 2150 + 24 * si, ty = b.y + b.h / 2;
    return [s, { x: s.x, y: y1 }, { x: xT, y: y1 }, { x: xT, y: ty }, { x: b.x, y: ty }];
  }
  const ti = laneOf(b.f);
  if (ti > si) {
    const y1 = laneY(si) + LANE_H + 40, tx = b.x + 200;
    return [{ x: a.x + a.w / 2, y: a.y + a.h }, { x: a.x + a.w / 2, y: y1 }, { x: tx, y: y1 }, { x: tx, y: b.y }];
  }
  const k = Math.max(0, si - 1), xT = -160 - 28 * k, yT = laneY(ti) - 40 - 14 * k, tx = b.x + 150 + 30 * k;
  return [{ x: a.x, y: a.y + a.h / 2 }, { x: xT, y: a.y + a.h / 2 }, { x: xT, y: yT }, { x: tx, y: yT }, { x: tx, y: b.y }];
}

export function geom(e: BoardEdge, nm: Map<string, BoardNode>, laneOf: (f?: string) => number): Geom | null {
  const a = nm.get(e.from), b = nm.get(e.to);
  if (!a || !b) return null;
  if (e.bus) { const p = busPts(e, a, b, laneOf); return mkG(p, rpath(p, 18)); }
  let sa = e.fp, sb = e.tp;
  const dx = b.x + b.w / 2 - (a.x + a.w / 2), dy = b.y + b.h / 2 - (a.y + a.h / 2);
  if (Math.abs(dx) >= Math.abs(dy)) { sa = sa ?? (dx > 0 ? "r" : "l"); sb = sb ?? (dx > 0 ? "l" : "r"); }
  else { sa = sa ?? (dy > 0 ? "b" : "t"); sb = sb ?? (dy > 0 ? "t" : "b"); }
  const p0 = port(a, sa), p3 = port(b, sb), k = Math.max(36, Math.hypot(p3.x - p0.x, p3.y - p0.y) * 0.42);
  const p1 = { x: p0.x + DIR[sa][0] * k, y: p0.y + DIR[sa][1] * k }, p2 = { x: p3.x + DIR[sb][0] * k, y: p3.y + DIR[sb][1] * k };
  const pts: XY[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, u = 1 - t;
    pts.push({ x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x, y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y });
  }
  return mkG(pts, `M${p0.x} ${p0.y}C${p1.x} ${p1.y} ${p2.x} ${p2.y} ${p3.x} ${p3.y}`);
}

export function pointAt(g: Geom, t: number): XY {
  const L = g.len * t, c = g.cum, p = g.pts;
  let i = 1;
  while (i < c.length - 1 && c[i] < L) i++;
  const s = c[i] - c[i - 1] || 1, k = Math.min(1, Math.max(0, (L - c[i - 1]) / s));
  return { x: p[i - 1].x + (p[i].x - p[i - 1].x) * k, y: p[i - 1].y + (p[i].y - p[i - 1].y) * k };
}
