"use client";

import { useState } from "react";
import { Bell, Lock, Trash2, X } from "lucide-react";
import type { Block, Doctor } from "@/lib/demo-schedule";
import { cn } from "@/lib/utils";

// Bloqueio de horário ou lembrete interno. Mesmo visual dos outros modais da agenda.
export type BlockDraft = Omit<Block, "id"> & { id?: string; endDate?: string };

const toHHMM = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const fromHHMM = (t: string) => (/^\d{2}:\d{2}$/.test(t) ? Number(t.slice(0, 2)) + Number(t.slice(3)) / 60 : NaN);

const field = "h-10 w-full rounded-lg border-2 border-[var(--shell-line,#e2e5ea)] bg-white px-3 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none";

export function BlockModal({ draft, doctors, onSave, onDelete, onClose }: {
  draft: BlockDraft;
  doctors: Doctor[];
  onSave: (d: BlockDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [d, setD] = useState<BlockDraft>(draft);
  const [err, setErr] = useState("");
  const set = (p: Partial<BlockDraft>) => { setD((x) => ({ ...x, ...p })); setErr(""); };
  const reminder = d.kind === "reminder";

  const submit = () => {
    if (!d.title.trim()) return setErr("Dê um título.");
    if (!reminder && !d.allDay && !(d.end > d.start)) return setErr("O fim precisa ser depois do início.");
    if (d.endDate && d.endDate < d.date) return setErr("A data final precisa ser depois da inicial.");
    onSave({ ...d, title: d.title.trim(), end: reminder ? Math.min(24, d.start + 0.25) : d.end });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={reminder ? "Lembrete" : "Bloqueio de horário"} onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[var(--shell-line,#e2e5ea)] px-5 py-4">
          <h2 className="font-semibold text-slate-900">{d.id ? "Editar" : "Novo"} {reminder ? "lembrete" : "bloqueio de horário"}</h2>
          <button onClick={onClose} aria-label="Fechar" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-4 px-5 py-4">
          {!d.id && (
            <div className="grid grid-cols-2 gap-1 rounded-lg border-2 border-[var(--shell-line,#e2e5ea)] p-0.5 text-sm font-semibold">
              {(["block", "reminder"] as const).map((k) => (
                <button key={k} type="button" onClick={() => set({ kind: k, title: d.title || "" })}
                  className={cn("flex items-center justify-center gap-1.5 rounded-md py-1.5", d.kind === k ? "bg-emerald-600 text-white" : "text-slate-500 hover:text-slate-800")}>
                  {k === "block" ? <Lock className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
                  {k === "block" ? "Bloqueio de horário" : "Lembrete"}
                </button>
              ))}
            </div>
          )}
          <p className="text-xs text-slate-500">
            {reminder ? "Aviso só para a equipe. Não ocupa o horário." : "O horário fica fechado na agenda e some do agendamento online."}
          </p>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">Título</span>
            <input autoFocus className={field} maxLength={120} value={d.title} placeholder={reminder ? "Ligar para o fornecedor" : "Reunião, folga, curso…"} onChange={(e) => set({ title: e.target.value })} />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">{reminder ? "Para" : "Profissional"}</span>
            <select className={field} value={d.doctorId ?? ""} onChange={(e) => set({ doctorId: e.target.value || null })}>
              <option value="">Clínica toda</option>
              {doctors.map((doc) => <option key={doc.id} value={doc.id}>{doc.name}</option>)}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="col-span-2 block sm:col-span-1">
              <span className="mb-1 block text-xs font-medium text-slate-500">Dia</span>
              <input type="date" className={field} value={d.date} onChange={(e) => set({ date: e.target.value })} />
            </label>
            {!d.allDay && (
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-500">{reminder ? "Hora" : "Início"}</span>
                <input type="time" step={900} className={field} value={toHHMM(d.start)} onChange={(e) => { const h = fromHHMM(e.target.value); if (!Number.isNaN(h)) set({ start: h, ...(d.end <= h ? { end: Math.min(24, h + 1) } : {}) }); }} />
              </label>
            )}
            {!d.allDay && !reminder && (
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-500">Fim</span>
                <input type="time" step={900} className={field} value={toHHMM(d.end)} onChange={(e) => { const h = fromHHMM(e.target.value); if (!Number.isNaN(h)) set({ end: h }); }} />
              </label>
            )}
            {d.allDay && !reminder && (
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-500">Até o dia</span>
                <input type="date" min={d.date} className={field} value={d.endDate ?? d.date} onChange={(e) => set({ endDate: e.target.value })} />
              </label>
            )}
          </div>

          {!reminder && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={d.allDay} onChange={(e) => set({ allDay: e.target.checked, ...(e.target.checked ? {} : { endDate: undefined }) })} />
              Dia inteiro (férias, feriado da clínica)
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">Observações</span>
            <textarea rows={2} maxLength={1000} className={cn(field, "h-auto py-2")} value={d.notes} onChange={(e) => set({ notes: e.target.value })} />
          </label>
          {err && <p className="text-sm text-rose-600">{err}</p>}
        </div>

        <div className="flex items-center gap-2 border-t border-[var(--shell-line,#e2e5ea)] px-5 py-3">
          {onDelete && (
            <button type="button" onClick={onDelete} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50">
              <Trash2 className="h-4 w-4" /> Excluir
            </button>
          )}
          <button type="button" onClick={onClose} className="ml-auto rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="button" onClick={submit} className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Salvar</button>
        </div>
      </div>
    </div>
  );
}
