"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

// Neve discreta de fim de ano, no estilo da página da Starlink: bolinhas
// pequenas em profundidades diferentes e algumas desfocadas, com vento leve.
// Só liga com <html data-xmas> (ver lib/xmas.ts). Quem pediu menos movimento
// no aparelho não vê nada.

type Flake = { x: number; y: number; r: number; soft: boolean; v: number; amp: number; freq: number; phase: number; alpha: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function flake(w: number, h: number): Flake {
  const kind = Math.random();
  const base = { x: rand(0, w), y: rand(-h * 0.1, h), phase: rand(0, 6.28), freq: rand(0.25, 0.6) };
  // ao fundo (miúda), no meio e bem perto (grande e desfocada)
  if (kind < 0.66) return { ...base, r: rand(0.9, 1.7), soft: false, v: rand(16, 28), amp: rand(4, 10), alpha: rand(0.55, 0.85) };
  if (kind < 0.92) return { ...base, r: rand(1.8, 3), soft: false, v: rand(28, 46), amp: rand(8, 18), alpha: rand(0.8, 1) };
  return { ...base, r: rand(7, 12), soft: true, v: rand(20, 34), amp: rand(10, 24), alpha: rand(0.35, 0.6) };
}

// Floco branco e macio. Como o site é claro, o fundo ganha um tom de céu de
// inverno no Natal (globals.css) e a borda do floco, uma sombra fria bem leve.
function sprite(soft: boolean): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (soft) {
    grad.addColorStop(0, "rgba(255,255,255,.9)");
    grad.addColorStop(0.5, "rgba(255,255,255,.45)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
  } else {
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.5, "rgba(255,255,255,1)");
    grad.addColorStop(0.66, "rgba(218,234,239,.4)");
    grad.addColorStop(1, "rgba(150,185,196,0)");
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export function Snow({ className, fadeOnScroll = false }: { className?: string; fadeOnScroll?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !document.documentElement.hasAttribute("data-xmas")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const crisp = sprite(false), blur = sprite(true);
    let w = 0, h = 0, list: Flake[] = [];
    const size = () => {
      const nw = window.innerWidth, nh = window.innerHeight;
      // no celular a barra do navegador some e volta: não recomeça a neve por isso
      if (nw === w && Math.abs(nh - h) < 140) return;
      w = nw; h = nh;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.max(36, Math.min(150, (w * h) / 8500)));
      list = Array.from({ length: n }, () => flake(w, h));
    };
    size();

    let raf = 0, last = 0, scroll = window.scrollY;
    const t0 = performance.now();
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const t = now / 1000;
      const wind = 6 + 7 * Math.sin(t * 0.13);
      const sy = window.scrollY, ds = sy - scroll;
      scroll = sy;
      const rest = fadeOnScroll ? 1 - 0.65 * Math.min(1, sy / h) : 1;
      const enter = Math.min(1, (now - t0) / 1400);
      ctx.clearRect(0, 0, w, h);
      for (const f of list) {
        f.y += f.v * dt - ds * f.r * 0.05;
        f.x += wind * dt * (0.5 + f.r * 0.12);
        if (f.y > h + 14) { f.y = -14; f.x = rand(0, w); } else if (f.y < -h * 0.2) f.y = h + 12;
        if (f.x > w + 20) f.x = -20;
        const x = f.x + Math.sin(t * f.freq + f.phase) * f.amp;
        const d = f.r * (f.soft ? 2 : 3.2);
        ctx.globalAlpha = f.alpha * rest * enter;
        ctx.drawImage(f.soft ? blur : crisp, x - d / 2, f.y - d / 2, d, d);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", size);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", size); };
  }, [fadeOnScroll]);

  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none fixed left-0 top-0", className)} />;
}
