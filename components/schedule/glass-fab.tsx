"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Bell, CalendarClock, Lock, Plus } from "lucide-react";
import s from "./glass-fab.module.css";

// Botão "+" da agenda em vidro líquido. Com o menu ligado, abre uma folha de
// vidro que nasce do botão (agendamento, bloqueio, lembrete). Sem menu, o
// toque já abre o novo agendamento.
//
// Atalhos: N abre o menu (fora de campos de texto); com ele aberto, A, B e L
// escolhem; setas navegam; Esc fecha e devolve o foco ao botão.

type ItemKey = "reminder" | "block" | "appt";
const ITEMS: { k: ItemKey; label: string; hint: string; key: string; icon: typeof Bell; primary?: boolean }[] = [
  { k: "reminder", label: "Lembrete", hint: "Aviso só para a equipe", key: "L", icon: Bell },
  { k: "block", label: "Bloqueio de horário", hint: "Fecha o horário e tira do online", key: "B", icon: Lock },
  { k: "appt", label: "Novo agendamento", hint: "Marcar paciente num horário", key: "A", icon: CalendarClock, primary: true },
];

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function GlassFab({ menu, dateLabel, onAppointment, onBlock, onReminder, hideOnDesktopWithoutMenu = true }: {
  menu: boolean;
  dateLabel: string;
  onAppointment: () => void;
  onBlock: () => void;
  onReminder: () => void;
  hideOnDesktopWithoutMenu?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const [glide, setGlide] = useState<{ y: number; h: number } | null>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();

  const close = useCallback((refocus = true) => {
    setOpen(false);
    setGlide(null);
    if (refocus) fabRef.current?.focus();
  }, []);

  const run = useCallback((k: ItemKey) => {
    setOpen(false);
    setGlide(null);
    if (k === "appt") onAppointment(); else if (k === "block") onBlock(); else onReminder();
  }, [onAppointment, onBlock, onReminder]);

  const moveGlide = (i: number) => {
    const el = itemRefs.current[i];
    if (el) setGlide({ y: el.offsetTop, h: el.offsetHeight });
  };

  const toggle = () => {
    if (!menu) { onAppointment(); return; }
    const next = !open;
    setOpen(next);
    if (!next) { setGlide(null); return; }
    try { navigator.vibrate?.(8); } catch { /* sem vibração */ }
    // foco no item mais usado (o de baixo, perto do polegar)
    setTimeout(() => { itemRefs.current[ITEMS.length - 1]?.focus(); moveGlide(ITEMS.length - 1); }, 60);
  };

  // Teclado: N abre; com o menu aberto, Esc/setas/atalhos.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!open) {
        if (menu && (e.key === "n" || e.key === "N") && !typing(e.target) && !document.querySelector("[role=dialog]")) {
          e.preventDefault();
          toggle();
        }
        return;
      }
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      const idx = itemRefs.current.findIndex((el) => el === document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = ITEMS.length;
        const next = idx < 0 ? n - 1 : (idx + (e.key === "ArrowDown" ? 1 : n - 1)) % n;
        itemRefs.current[next]?.focus();
        moveGlide(next);
        return;
      }
      const hit = ITEMS.find((it) => it.key.toLowerCase() === e.key.toLowerCase());
      if (hit) { e.preventDefault(); run(hit.k); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // toggle muda a cada render, mas só lê "menu" e "open", que já estão nas dependências
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, menu, close, run]);

  // Rolar para baixo encolhe a gota (como as barras novas do iPhone); subir volta.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 12) return;
      setCompact(y > last && y > 120);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Brilho que segue o ponteiro, sem re-renderizar.
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  };

  return (
    <div className={s.dock} data-open={open} data-desktop-hidden={!menu && hideOnDesktopWithoutMenu}>
      {menu && <div className={s.scrim} aria-hidden onClick={() => close(false)} />}

      {menu && (
        <div id={menuId} role="menu" aria-label="Adicionar na agenda" className={s.sheet} inert={!open}
          onBlur={(e) => { if (open && !e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) close(false); }}>
          <div className={s.head}><span>Adicionar</span><span>{dateLabel}</span></div>
          <div className={s.list} onPointerLeave={() => setGlide(null)}>
            <span aria-hidden className={s.glide} data-on={Boolean(glide)}
              style={glide ? { transform: `translateY(${glide.y}px)`, height: glide.h } : undefined} />
            {ITEMS.map((it, i) => (
              <button key={it.k} ref={(el) => { itemRefs.current[i] = el; }} type="button" role="menuitem"
                className={s.item} style={{ "--i": ITEMS.length - 1 - i } as React.CSSProperties}
                onPointerEnter={() => moveGlide(i)} onFocus={() => moveGlide(i)} onClick={() => run(it.k)}>
                <span className={s.chip} data-primary={Boolean(it.primary)}><it.icon className="h-[18px] w-[18px]" /></span>
                <span className="min-w-0">
                  <span className={s.title}>{it.label}</span>
                  <span className={s.hint}>{it.hint}</span>
                </span>
                <kbd className={s.kbd}>{it.key}</kbd>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={s.fabWrap} data-compact={compact && !open}>
        <button ref={fabRef} type="button" className={s.fab} onClick={toggle} onPointerMove={onPointerMove}
          aria-label={!menu ? "Novo agendamento" : open ? "Fechar" : "Adicionar na agenda"}
          title={menu ? "Adicionar (N)" : "Novo agendamento"}
          aria-haspopup={menu ? "menu" : undefined} aria-expanded={menu ? open : undefined} aria-controls={menu ? menuId : undefined}>
          <span aria-hidden className={s.liquid} />
          <Plus className={s.icon} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
