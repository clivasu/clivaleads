"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import {
  AWAY_OPTIONS, PATIENT_SORTS, SITUATIONS, patientsQuery,
  type PatientFilters as Filters, type Situation,
} from "@/lib/patient-insights";
import { useSegText } from "@/components/i18n/provider";

const SIT_COLOR: Record<Situation | "todos", string> = {
  todos: "bg-slate-900 text-white",
  agendado: "bg-emerald-500 text-white",
  ativo: "bg-sky-500 text-white",
  sumido: "bg-amber-500 text-white",
  sem_resposta: "bg-rose-500 text-white",
  nunca: "bg-slate-500 text-white",
};

const num = (v: string) => (/^\d{1,4}$/.test(v.trim()) ? Number(v.trim()) : null);

// Filtros da lista de Pacientes na URL: o servidor recalcula a lista.
export function PatientFilters({ filters, counts }: { filters: Filters; counts: Record<Situation | "todos", number> }) {
  const { w } = useSegText();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(filters.q);
  const [min, setMin] = useState(filters.min?.toString() ?? "");
  const [max, setMax] = useState(filters.max?.toString() ?? "");
  const [dias, setDias] = useState(filters.dias?.toString() ?? "");
  const extra = filters.min !== null || filters.max !== null || filters.dias !== null;
  const [more, setMore] = useState(extra);

  const go = (patch: Partial<Filters>) => {
    const query = patientsQuery({ ...filters, ...patch });
    start(() => router.push(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  };
  const applyNumbers = () => go({ min: num(min), max: num(max), dias: num(dias) });
  const clearNumbers = () => { setMin(""); setMax(""); setDias(""); go({ min: null, max: null, dias: null }); };

  const sits: { key: Situation | "todos"; label: string; hint?: string }[] = [{ key: "todos", label: "Todos" }, ...SITUATIONS];

  return (
    <div className={`mb-4 space-y-3 ${pending ? "opacity-60" : ""}`} aria-busy={pending}>
      <form
        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-sm"
        role="search"
        onSubmit={(e) => { e.preventDefault(); go({ q: q.trim() }); }}
      >
        <Search className="h-4 w-4 text-slate-400" />
        <input name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, telefone, CPF ou e-mail" className="h-11 flex-1 bg-transparent text-sm focus:outline-none" />
        {filters.q && <button type="button" onClick={() => { setQ(""); go({ q: "" }); }} className="text-xs text-slate-400 hover:text-slate-600">limpar</button>}
      </form>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={w("Situação do paciente")}>
        {sits.map((s) => {
          const on = filters.situacao === s.key;
          return (
            <button
              key={s.key}
              type="button"
              title={s.hint}
              aria-pressed={on}
              onClick={() => go({ situacao: s.key })}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-colors ${on ? `${SIT_COLOR[s.key]} ring-transparent` : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}
            >
              {s.label}
              <span className={`rounded-full px-1.5 text-[10px] font-semibold ${on ? "bg-white/25" : "bg-slate-100 text-slate-500"}`}>{counts[s.key].toLocaleString("pt-BR")}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="flex items-center gap-1.5 text-slate-500">Ordenar por
          <select value={filters.ordem} onChange={(e) => go({ ordem: e.target.value as Filters["ordem"] })} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-slate-700">
            {PATIENT_SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-slate-500" title="Prazo usado para separar quem está em dia de quem está há muito tempo sem vir.">
          &ldquo;Muito tempo sem vir&rdquo; =
          <select value={filters.sem} onChange={(e) => go({ sem: Number(e.target.value) })} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-slate-700">
            {AWAY_OPTIONS.map((d) => <option key={d} value={d}>mais de {d >= 365 ? "1 ano" : `${d} dias`}</option>)}
          </select>
        </label>
        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          aria-expanded={more}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium ${extra ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" /> Quantas vezes / quantos dias
        </button>
      </div>

      {more && (
        <form
          className="flex flex-wrap items-end gap-3 rounded-xl bg-white p-3 text-xs shadow-sm ring-1 ring-slate-200"
          onSubmit={(e) => { e.preventDefault(); applyNumbers(); }}
        >
          <fieldset className="flex items-end gap-2">
            <legend className="mb-1 font-medium text-slate-600">Atendido quantas vezes</legend>
            <label className="flex flex-col gap-1 text-slate-500">de
              <input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="0" className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-slate-700" />
            </label>
            <label className="flex flex-col gap-1 text-slate-500">até
              <input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="sem limite" className="w-24 rounded-lg border border-slate-200 px-2 py-1.5 text-slate-700" />
            </label>
          </fieldset>
          <label className="flex flex-col gap-1 text-slate-500"><span className="font-medium text-slate-600">Atendido em pelo menos</span>
            <span className="flex items-center gap-1.5">
              <input inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="0" className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-slate-700" />
              dias diferentes
            </span>
          </label>
          <button type="submit" className="rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-white hover:bg-emerald-600">Aplicar</button>
          {extra && (
            <button type="button" onClick={clearNumbers} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-slate-500 hover:bg-slate-50">
              <X className="h-3.5 w-3.5" /> Limpar
            </button>
          )}
        </form>
      )}
    </div>
  );
}
