"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { LEAD_PERIODS, leadsQuery, type LeadPeriodKey } from "@/lib/leads-period";

// Período dos Leads na URL (?periodo=…&de=…&ate=…): o servidor filtra no banco.
export function LeadPeriodFilter({ current, de, ate }: { current: LeadPeriodKey; de: string; ate: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<LeadPeriodKey | null>(current === "dia" || current === "personalizado" ? current : null);
  const [day, setDay] = useState(de);
  const [from, setFrom] = useState(de);
  const [to, setTo] = useState(ate);

  const go = (periodo: LeadPeriodKey, extra: { de?: string; ate?: string } = {}) => {
    const q = leadsQuery({ periodo, ...extra });
    start(() => router.push(q ? `${pathname}?${q}` : pathname, { scroll: false }));
  };

  return (
    <div className={`flex flex-col gap-2 ${pending ? "opacity-60" : ""}`} aria-busy={pending}>
      <div className="flex flex-wrap gap-1 self-start rounded-full bg-white p-1 text-xs font-medium shadow-sm ring-1 ring-slate-200" role="group" aria-label="Período dos leads">
        {LEAD_PERIODS.map((p) => {
          const picker = p.key === "dia" || p.key === "personalizado";
          const on = picker ? open === p.key : current === p.key && !open;
          return (
            <button
              key={p.key}
              type="button"
              aria-pressed={on}
              onClick={() => { if (picker) setOpen(p.key); else { setOpen(null); go(p.key); } }}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors ${on ? "bg-emerald-500 text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              {picker && <CalendarDays className="h-3.5 w-3.5" />}
              {p.label}
            </button>
          );
        })}
      </div>
      {open === "dia" && (
        <form
          className="flex flex-wrap items-center gap-2 self-start rounded-xl bg-white p-2 text-xs shadow-sm ring-1 ring-slate-200"
          onSubmit={(e) => { e.preventDefault(); if (day) go("dia", { de: day }); }}
        >
          <label className="flex items-center gap-1.5 text-slate-500">Dia
            <input type="date" value={day} onChange={(e) => setDay(e.target.value)} required className="rounded-lg border border-slate-200 px-2 py-1 text-slate-700" />
          </label>
          <button type="submit" className="rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-white hover:bg-emerald-600">Ver leads do dia</button>
        </form>
      )}
      {open === "personalizado" && (
        <form
          className="flex flex-wrap items-center gap-2 self-start rounded-xl bg-white p-2 text-xs shadow-sm ring-1 ring-slate-200"
          onSubmit={(e) => { e.preventDefault(); if (from && to) go("personalizado", { de: from, ate: to }); }}
        >
          <label className="flex items-center gap-1.5 text-slate-500">De
            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} required className="rounded-lg border border-slate-200 px-2 py-1 text-slate-700" />
          </label>
          <label className="flex items-center gap-1.5 text-slate-500">até
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} required className="rounded-lg border border-slate-200 px-2 py-1 text-slate-700" />
          </label>
          <button type="submit" className="rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-white hover:bg-emerald-600">Aplicar</button>
        </form>
      )}
    </div>
  );
}
