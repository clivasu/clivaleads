"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { Menu, X, ArrowRight } from "lucide-react";
import { ClivaLogo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "#produto", label: "Produto" },
  { href: "#ecossistema", label: "Ecossistema" },
  { href: "#funis", label: "Funis" },
  { href: "#planos", label: "Planos" },
  { href: "#faq", label: "Dúvidas" },
];

export function LandingNav() {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 24));

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 md:px-6 md:pt-4">
      <motion.nav
        animate={{ maxWidth: scrolled ? 1080 : 1240 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "mx-auto flex h-14 items-center justify-between rounded-full px-3 pl-4 transition-[background,box-shadow] duration-300 md:h-[60px]",
          scrolled ? "lx-glass lx-rim" : "bg-transparent",
        )}
      >
        <Link href="/" aria-label="Cliva, início"><ClivaLogo size={30} wordmarkClassName="font-tight text-[1.2rem] font-medium tracking-[-0.03em] text-ink" /></Link>

        <div className="hidden items-center gap-0.5 lg:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="rounded-full px-3.5 py-2 text-[0.9rem] text-ink-soft transition-colors hover:bg-white/70 hover:text-ink">
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <Link href="/login" className="hidden rounded-full px-4 py-2 text-[0.9rem] text-ink-soft transition-colors hover:text-ink sm:block">Entrar</Link>
          <Link href="/login?cadastro=1" className="lx-btn group hidden items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-medium sm:flex">
            Testar 7 dias grátis <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <button onClick={() => setOpen((v) => !v)} className="lx-btn-pearl flex h-10 w-10 items-center justify-center rounded-full lg:hidden" aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open}>
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </motion.nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            className="lx-glass lx-rim mx-auto mt-2 max-w-[1240px] rounded-3xl p-3 lg:hidden"
          >
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 text-base text-ink hover:bg-white/70">{l.label}</a>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link href="/login" className="lx-btn-pearl rounded-2xl py-3 text-center text-sm font-medium">Entrar</Link>
              <Link href="/login?cadastro=1" className="lx-btn rounded-2xl py-3 text-center text-sm font-medium">Testar grátis</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
