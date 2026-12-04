"use client";

import { useId, useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from "framer-motion";
import { Reveal } from "@/components/landing/motion";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

// O "C" da Cliva redesenhado em vetor (folha que sobe + ponto), na grade 1024.
export const C_PATH =
  "M826 212C812 300 748 392 664 380C610 372 566 348 508 350C418 352 357 430 357 517C357 610 425 685 515 685C590 685 636 642 684 602C724 570 790 572 790 626C790 662 764 690 738 714C680 770 600 805 512 805C355 805 222 680 222 517C222 360 350 237 515 237C590 237 636 266 690 282C756 300 812 262 826 212Z";

/* Rótulo técnico das seções (fonte mono, como ficha de produto). */
export function Spec({ n, children, className }: { n?: string; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-spec text-[11px] font-medium uppercase tracking-[0.18em] text-ink-mute", className)}>
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inset-0 rounded-full bg-gradient-to-br from-mint-300 to-lagoon-500" />
      </span>
      {n && <span className="text-lagoon-600">{n}</span>}
      {n && <span className="h-px w-5 bg-silver-300" />}
      {children}
    </span>
  );
}

/* Título com uma palavra em serifa itálica metálica: title="Tudo |conectado| num lugar". */
export function Title({ text, as = "h2", className }: { text: string; as?: "h1" | "h2" | "h3"; className?: string }) {
  const parts = text.split("|");
  const Tag = as;
  return (
    <Tag className={cn("text-balance font-tight font-light tracking-[-0.045em] text-ink", className)}>
      {parts.map((p, i) =>
        i % 2 ? <em key={i} className="lx-chrome -mr-[0.14em] pr-[0.1em] font-accent font-normal not-italic [font-style:italic] tracking-[-0.02em]">{p}</em> : <span key={i}>{p}</span>,
      )}
    </Tag>
  );
}

export function SectionHead({ n, label, title, sub, center = false, className }: { n?: string; label: string; title: string; sub?: string; center?: boolean; className?: string }) {
  return (
    <div className={cn(center ? "mx-auto max-w-3xl text-center" : "max-w-3xl", className)}>
      <Reveal><Spec n={n}>{label}</Spec></Reveal>
      <Reveal delay={0.06}>
        <Title text={title} className="mt-5 text-[2.5rem] leading-[1.02] md:text-[3.6rem]" />
      </Reveal>
      {sub && <Reveal delay={0.12}><p className={cn("mt-5 text-[1.0625rem] leading-relaxed text-ink-soft md:text-lg", center && "mx-auto max-w-2xl")}>{sub}</p></Reveal>}
    </div>
  );
}

/* Anel de progresso metálico (meta). */
export function MetalRing({ value, size = 64, stroke = 7, children }: { value: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const id = useId().replace(/:/g, "");
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`rg${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8EE2C0" />
            <stop offset=".45" stopColor="#1A9A79" />
            <stop offset=".7" stopColor="#BDEFD9" />
            <stop offset="1" stopColor="#0C7676" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E3ECE9" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#rg${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          whileInView={{ strokeDashoffset: c * (1 - Math.min(1, value)) }}
          viewport={{ once: true }}
          transition={{ duration: 1.6, ease: EASE }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

/* O logo como objeto de vidro e metal, com leve inclinação 3D que segue o mouse. */
export function GlassMark({ size = 420, interactive = true, className }: { size?: number; interactive?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [14, -6]), { stiffness: 90, damping: 18 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-18, 14]), { stiffness: 90, damping: 18 });
  const glareX = useTransform(mx, [-1, 1], ["20%", "80%"]);
  const glareY = useTransform(my, [-1, 1], ["10%", "60%"]);
  const glare = useTransform([glareX, glareY], ([x, y]) => `radial-gradient(40% 40% at ${x} ${y}, rgba(255,255,255,.55), transparent 70%)`);

  return (
    <div
      ref={ref}
      className={cn("relative", className)}
      style={{ width: size, height: size, perspective: 1200 }}
      onMouseMove={(e) => {
        if (!interactive || reduce) return;
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
        my.set(((e.clientY - r.top) / r.height) * 2 - 1);
      }}
      onMouseLeave={() => { mx.set(0); my.set(0); }}
    >
      {/* sombra colorida no "chão" */}
      <div className="lx-orb-shadow absolute bottom-[-8%] left-[12%] h-[22%] w-[76%]" />
      <motion.div
        className="relative h-full w-full"
        style={{ rotateX: interactive ? rx : 8, rotateY: interactive ? ry : -10, transformStyle: "preserve-3d" }}
        animate={reduce ? undefined : { y: [0, -12, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      >
        <svg viewBox="0 0 1024 1024" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={`body${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#86F2C6" />
              <stop offset=".28" stopColor="#3FD9A7" />
              <stop offset=".58" stopColor="#17B39A" />
              <stop offset=".82" stopColor="#0E9590" />
              <stop offset="1" stopColor="#0B7C82" />
            </linearGradient>
            <radialGradient id={`pearl${id}`} cx=".22" cy=".14" r=".75">
              <stop offset="0" stopColor="#fff" stopOpacity=".5" />
              <stop offset=".35" stopColor="#E9FFF6" stopOpacity=".16" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`sheen${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset=".38" stopColor="#fff" stopOpacity="0" />
              <stop offset=".47" stopColor="#fff" stopOpacity=".24" />
              <stop offset=".53" stopColor="#fff" stopOpacity=".08" />
              <stop offset=".6" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`rim${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity=".95" />
              <stop offset=".3" stopColor="#C9F3E2" stopOpacity=".6" />
              <stop offset=".55" stopColor="#fff" stopOpacity=".85" />
              <stop offset=".8" stopColor="#7FD9BD" stopOpacity=".5" />
              <stop offset="1" stopColor="#E6FBF3" stopOpacity=".9" />
            </linearGradient>
            <linearGradient id={`satin${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset=".6" stopColor="#F4FCF8" />
              <stop offset="1" stopColor="#DDF3EA" />
            </linearGradient>
            <filter id={`lift${id}`} x="-20%" y="-20%" width="140%" height="150%">
              <feDropShadow dx="0" dy="18" stdDeviation="20" floodColor="#05524F" floodOpacity=".38" />
            </filter>
            <filter id={`soft${id}`}><feGaussianBlur stdDeviation="6" /></filter>
            <clipPath id={`clip${id}`}><rect x="32" y="32" width="960" height="960" rx="236" /></clipPath>
          </defs>

          {/* corpo de vidro menta */}
          <rect x="32" y="32" width="960" height="960" rx="236" fill={`url(#body${id})`} />
          <g clipPath={`url(#clip${id})`}>
            <rect x="32" y="32" width="960" height="960" fill={`url(#pearl${id})`} />
            <rect x="32" y="32" width="960" height="960" fill={`url(#sheen${id})`} />
            {/* reflexo curvo do topo */}
            <path d="M60 300C200 120 520 70 960 120L960 32L60 32Z" fill="#fff" opacity=".18" />
            {/* luz interna na base (espessura do vidro) */}
            <rect x="32" y="860" width="960" height="140" fill="#0A5F63" opacity=".18" filter={`url(#soft${id})`} />
          </g>
          {/* aro metálico */}
          <rect x="36" y="36" width="952" height="952" rx="232" fill="none" stroke={`url(#rim${id})`} strokeWidth="8" />
          <rect x="52" y="52" width="920" height="920" rx="218" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="2" />

          {/* C acetinado, levantado do vidro */}
          <g filter={`url(#lift${id})`}>
            <path d={C_PATH} fill={`url(#satin${id})`} />
            <circle cx="716" cy="488" r="50" fill={`url(#satin${id})`} />
          </g>
          <path d={C_PATH} fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="3" />
        </svg>
        {/* brilho que acompanha o mouse */}
        {interactive && (
          <motion.div
            className="pointer-events-none absolute inset-[3%] rounded-[23%] mix-blend-soft-light"
            style={{ background: glare }}
          />
        )}
      </motion.div>
    </div>
  );
}
