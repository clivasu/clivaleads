"use client";

import { useSyncExternalStore } from "react";
import type { SalesSeller } from "@/lib/sales/types";

// Valor guardado no aparelho (localStorage), igual em todas as telas abertas.
// No servidor e na primeira pintura vale null: a tela não pisca com HTML diferente.
const mem = new Map<string, string>(); // quando o navegador bloqueia o armazenamento
const subs = new Set<() => void>();
const subscribe = (cb: () => void) => {
  subs.add(cb); addEventListener("storage", cb);
  return () => { subs.delete(cb); removeEventListener("storage", cb); };
};
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return mem.get(key) ?? null; } };
export function useStored(key: string): [string | null, (v: string | null) => void] {
  const v = useSyncExternalStore(subscribe, () => read(key), () => null);
  const set = (x: string | null) => {
    try { if (x == null) localStorage.removeItem(key); else localStorage.setItem(key, x); }
    catch { if (x == null) mem.delete(key); else mem.set(key, x); }
    subs.forEach((f) => f());
  };
  return [v, set];
}

// Quem está usando este aparelho (secretária). Fica lembrado para marcar
// ofertas e follow-ups no nome certo sem perguntar toda vez.
export function useSellerChoice(team: SalesSeller[] | undefined): [string | null, (id: string | null) => void] {
  const [id, set] = useStored("cliva:seller");
  const valid = id && team?.some((t) => t.id === id && t.active) ? id : null;
  return [valid, set];
}

export function SellerPicker({ team, value, onChange, label = "Quem está atendendo" }: { team: SalesSeller[]; value: string | null; onChange: (id: string | null) => void; label?: string }) {
  const list = team.filter((t) => t.active);
  if (!list.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      <span className="text-xs font-medium text-slate-500">{label}:</span>
      {list.map((t) => (
        <button key={t.id} type="button" aria-pressed={value === t.id} onClick={() => onChange(value === t.id ? null : t.id)}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${value === t.id ? "text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}
          style={value === t.id ? { background: t.color } : undefined}>
          {value !== t.id && <i className="h-2 w-2 rounded-full" style={{ background: t.color }} />}
          {t.name.split("·")[0].trim().split(" ")[0]}
        </button>
      ))}
    </div>
  );
}
