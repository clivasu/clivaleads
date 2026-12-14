"use client";

import { useEffect, useRef, useState } from "react";
import { PLAN_COLOR } from "@/lib/sales/config";
import { brl, kbrl, type Metrics, type Model } from "@/lib/sales/engine";
import { useSegText } from "@/components/i18n/provider";

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [s, setS] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setS({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  return [ref, s] as const;
}
const nice = (v: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(v, 1))), r = v / p; return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p; };

export function Legend({ model, plan = true, light }: { model: Model; plan?: boolean; light?: boolean }) {
  return (
    <div className={`flex flex-wrap gap-x-4 gap-y-1 text-sm ${light ? "text-white/85" : "text-slate-600"}`}>
      {model.funnels.map((f) => <span key={f.id} className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: f.color }} />{f.name}</span>)}
      {plan && model.plan.enabled && <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: PLAN_COLOR }} />{model.plan.name}</span>}
    </div>
  );
}

// Faturamento empilhado por funil (e plano) ao longo do período.
export function StackChart({ model, m, height = 260 }: { model: Model; m: Metrics; height?: number }) {
  const [ref, { w: W }] = useSize<HTMLDivElement>();
  const H = height, B = m.B;
  const keys = [...model.funnels.map((f) => ({ k: f.id, c: f.color, name: f.name, v: (i: number) => m.F[f.id].ser[i] })), { k: "plan", c: PLAN_COLOR, name: model.plan.name, v: (i: number) => m.ser.plan[i] }];
  const tot = Array.from({ length: B.n }, (_, i) => keys.reduce((a, k) => a + k.v(i), 0));
  const mx = Math.max(1, ...tot), st = nice(mx / 3), top = Math.ceil(mx / st) * st;
  const L = W < 520 ? 54 : 66, R = 8, T = 10, Bt = 28, cw = W ? (W - L - R) / B.n : 0, bw = Math.min(44, Math.max(2, cw * 0.7)), ih = H - T - Bt;
  const every = Math.max(1, Math.ceil(B.n / Math.max(1, Math.floor((W - L) / (W < 520 ? 58 : 70)))));
  const ticks: number[] = []; for (let v = 0; v <= top + 1e-9; v += st) ticks.push(v);
  return (
    <div ref={ref} style={{ height: H }} className="w-full">
      {W > 0 && (
        <svg width={W} height={H} role="img" aria-label="Faturamento por funil ao longo do período">
          {ticks.map((v) => { const y = T + ih * (1 - v / top); return <g key={v}><line x1={L} x2={W - R} y1={y} y2={y} stroke="#e2e7ed" /><text x={L - 8} y={y + 4} textAnchor="end" fontSize={12} fill="#566473">{kbrl(v)}</text></g>; })}
          {Array.from({ length: B.n }, (_, i) => {
            let y0 = T + ih; const x = L + cw * i + (cw - bw) / 2;
            return (
              <g key={i}>
                {keys.map((k) => {
                  const v = k.v(i); if (!v) return null;
                  const hh = (ih * v) / top; y0 -= hh;
                  return <rect key={k.k} x={x} y={y0} width={bw} height={Math.max(0, hh - 0.6)} rx={bw > 10 ? 2 : 0} fill={k.c}><title>{`${B.lab[i]}: ${k.name} ${brl(v)}`}</title></rect>;
                })}
              </g>
            );
          })}
          {Array.from({ length: B.n }, (_, i) => i).filter((i) => i % every === 0).map((i) => (
            <text key={i} x={L + cw * i + cw / 2} y={H - 8} textAnchor="middle" fontSize={12} fill="#566473">{B.lab[i]}</text>
          ))}
        </svg>
      )}
    </div>
  );
}

// Para onde vão as pacientes de cada funil: outro funil, plano ou ficam.
export function Sankey({ model, m, height = 300 }: { model: Model; m: Metrics; height?: number }) {
  const { w } = useSegText();
  const [ref, { w: W }] = useSize<HTMLDivElement>();
  const H = height, Lw = W < 520 ? 104 : 180, Rw = W < 520 ? 130 : 225, x0 = Lw, x1 = W - Rw, gap = 10, xm = (x0 + x1) / 2;
  const color = (k: string) => (k === "plan" ? PLAN_COLOR : k === "stay" ? "#94a3b8" : model.byId.get(k)?.color ?? "#94a3b8");
  const short = (k: string) => (model.byId.get(k)?.name ?? "").replace(/^Funil\s+/i, "");
  const left = model.funnels.map((f) => ({ k: f.id, v: m.F[f.id].ent, y: 0, h: 0, c: 0 })).filter((x) => x.v > 0);
  const flows: { a: string; b: string; v: number }[] = [];
  for (const f of model.funnels) {
    const e = m.F[f.id].ent; if (!e) continue;
    let used = 0;
    for (const g of model.funnels) { const v = m.br[`${f.id}>${g.id}`] ?? 0; if (v) { flows.push({ a: f.id, b: g.id, v }); used += v; } }
    const pj = m.pjf[f.id] ?? 0; if (pj) { flows.push({ a: f.id, b: "plan", v: pj }); used += pj; }
    flows.push({ a: f.id, b: "stay", v: Math.max(0, e - used) });
  }
  const right = [...model.funnels.map((f) => f.id), "plan", "stay"].map((k) => ({ k, v: flows.filter((x) => x.b === k).reduce((a, x) => a + x.v, 0), y: 0, h: 0, c: 0 })).filter((x) => x.v > 0);
  const tl = left.reduce((a, x) => a + x.v, 0), tr = right.reduce((a, x) => a + x.v, 0);
  const sc = (H - 8 - gap * (Math.max(left.length, right.length) - 1)) / Math.max(tl, tr, 1);
  let y = 4; for (const n of left) { n.y = y; n.h = Math.max(3, n.v * sc); n.c = y; y += n.h + gap; }
  y = 4; for (const n of right) { n.y = y; n.h = Math.max(3, n.v * sc); n.c = y; y += n.h + gap; }
  const LN = Object.fromEntries(left.map((n) => [n.k, n])), RN = Object.fromEntries(right.map((n) => [n.k, n]));
  const RL = (k: string) => (k === "plan" ? "Entrou no plano" : k === "stay" ? "Ficou em um funil" : `Foi para ${W < 520 ? short(k).slice(0, 9) : short(k)}`);
  const paths = flows.map((f) => {
    const a = LN[f.a], b = RN[f.b]; if (!a || !b || !f.v) return null;
    const hh = Math.max(1.2, f.v * sc), ya = a.c, yb = b.c; a.c += hh; b.c += hh;
    return <path key={`${f.a}>${f.b}`} d={`M${x0} ${ya}C${xm} ${ya} ${xm} ${yb} ${x1} ${yb}L${x1} ${yb + hh}C${xm} ${yb + hh} ${xm} ${ya + hh} ${x0} ${ya + hh}Z`}
      fill={f.b === "stay" ? "#94a3b8" : color(f.a)} opacity={f.b === "stay" ? 0.16 : 0.42}><title>{`${short(f.a)} para ${f.b === "plan" ? "o plano" : f.b === "stay" ? "nenhum outro" : short(f.b)}: ${f.v}`}</title></path>;
  });
  return (
    <div ref={ref} style={{ height: H }} className="w-full">
      {W > 0 && (left.length ? (
        <svg width={W} height={H} role="img" aria-label={w("Fluxo de pacientes entre funis")}>
          {paths}
          {left.map((n) => <g key={n.k}><rect x={x0 - 10} y={n.y} width={10} height={n.h} rx={3} fill={color(n.k)} /><text x={x0 - 16} y={n.y + n.h / 2 + 4} textAnchor="end" fontSize={13} fontWeight={600} fill="#0f172a">{(W < 520 ? short(n.k).slice(0, 9) : short(n.k))} {n.v}</text></g>)}
          {right.map((n) => <g key={n.k}><rect x={x1} y={n.y} width={10} height={n.h} rx={3} fill={color(n.k)} /><text x={x1 + 16} y={n.y + n.h / 2 + 4} fontSize={13} fontWeight={600} fill="#0f172a">{RL(n.k)} {n.v}</text></g>)}
        </svg>
      ) : <p className="flex h-full items-center justify-center text-sm text-slate-500">Sem entradas no período.</p>)}
    </div>
  );
}
