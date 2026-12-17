"use client";

import { cn } from "@/lib/utils";
import { useLocaleSafe, useSegText } from "@/components/i18n/provider";

// Tutorial da agenda para quem está começando: 1) escolher um horário,
// 2) preencher os dados, 3) clicar em Agendar. Aparece sozinho uma vez por
// navegador; dá para rever pelo botão "Como agendar".
const DONE_KEY = "cliva_tour_agenda_v1";

export function tourSeen(): boolean {
  try { return Boolean(localStorage.getItem(DONE_KEY)); } catch { return true; }
}
export function markTourSeen() {
  try { localStorage.setItem(DONE_KEY, new Date().toISOString()); } catch { /* noop */ }
}

const TEXT = {
  pt: {
    s1: { title: "Escolha um horário", body: "Clique em Agende aqui para criar seu primeiro agendamento. Depois, é só clicar em qualquer horário livre da agenda." },
    s2: { title: "Preencha os dados", body: "Digite o nome do paciente ou escolha um lead do funil. Depois escolha o procedimento." },
    s3: { title: "Tudo pronto!", body: "Clique em Agendar para salvar o horário." },
    slot: "Agende aqui", skip: "Pular tutorial", replay: "Como agendar",
    done: "Pronto! Seu primeiro agendamento já está na agenda.", ok: "Entendi",
  },
  en: {
    s1: { title: "Pick a time", body: "Click Book here to create your first appointment. After that, just click any free time on the calendar." },
    s2: { title: "Fill in the details", body: "Type the patient's name or pick a lead from your funnel. Then choose the procedure." },
    s3: { title: "All set!", body: "Click the green button to save the appointment." },
    slot: "Book here", skip: "Skip tutorial", replay: "How to book",
    done: "Done! Your first appointment is on the calendar.", ok: "Got it",
  },
  es: {
    s1: { title: "Elige un horario", body: "Haz clic en Agenda aquí para crear tu primera cita. Después, basta con hacer clic en cualquier horario libre de la agenda." },
    s2: { title: "Completa los datos", body: "Escribe el nombre del paciente o elige un lead del embudo. Luego elige el procedimiento." },
    s3: { title: "¡Todo listo!", body: "Haz clic en el botón verde para guardar la cita." },
    slot: "Agenda aquí", skip: "Saltar tutorial", replay: "Cómo agendar",
    done: "¡Listo! Tu primera cita ya está en la agenda.", ok: "Entendido",
  },
};

export function useTourText() {
  const locale = useLocaleSafe();
  const { w } = useSegText(); // beleza: "paciente" vira "cliente" (PT, EN e ES)
  const t = TEXT[locale as keyof typeof TEXT] ?? TEXT.pt;
  return { ...t, s2: { ...t.s2, body: w(t.s2.body) } };
}

type Arrow = "left" | "top" | "bottom" | "none";

export function TourTip({ step, title, body, onSkip, arrow = "none", className }: {
  step: 1 | 2 | 3; title: string; body: string; onSkip: () => void; arrow?: Arrow; className?: string;
}) {
  const t = useTourText();
  return (
    <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}
      className={cn("relative w-72 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 p-4 text-white shadow-[0_18px_40px_-12px_rgba(13,148,136,0.55)]", className)}>
      {arrow !== "none" && (
        <span aria-hidden className={cn("absolute h-3.5 w-3.5 rotate-45",
          arrow === "left" && "-left-1.5 top-6 bg-emerald-500",
          arrow === "top" && "-top-1.5 left-8 bg-emerald-500",
          arrow === "bottom" && "-bottom-1.5 left-8 bg-teal-600")} />
      )}
      <div className="flex items-start justify-between gap-3">
        <p className="text-base font-semibold leading-snug">{title}</p>
        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-emerald-700">{step}/3</span>
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-emerald-50">{body}</p>
      <button type="button" onClick={onSkip} className="mt-3 text-xs font-medium text-white/80 underline-offset-2 hover:text-white hover:underline">{t.skip}</button>
    </div>
  );
}

// Aviso final, no canto da tela.
export function TourDone({ onClose }: { onClose: () => void }) {
  const t = useTourText();
  return (
    <div role="status" className="fixed bottom-24 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 px-4 py-3 text-sm text-white shadow-xl md:bottom-6">
      <span className="flex-1">{t.done}</span>
      <button type="button" onClick={onClose} className="rounded-lg bg-white/20 px-2.5 py-1 text-xs font-semibold hover:bg-white/30">{t.ok}</button>
    </div>
  );
}
