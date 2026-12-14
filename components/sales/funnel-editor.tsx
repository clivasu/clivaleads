"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { FUNNEL_COLORS, PROFESSIONS, STEP_LABEL, templatesOf } from "@/lib/sales/config";
import type { SalesFunnel, SalesPro, SalesStep, StepKind } from "@/lib/sales/types";
import { useSegText } from "@/components/i18n/provider";

const input = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-400 focus:outline-none";
const blank = (kind: StepKind): SalesStep => ({ kind, procedure: "", price: 0, cost: 0, minutes: 60 });

// Criar ou editar um funil: nome, código da pulseira, cor, prazo de retorno, ponte e etapas.
export function FunnelEditor({ funnel, funnels, procedures, pros = [], onSave, onDelete, onClose }: {
  funnel: SalesFunnel | null;
  funnels: SalesFunnel[];
  procedures: string[];
  pros?: SalesPro[]; // médicos da Agenda (com a 0022): o funil mostra de quem é
  onSave: (f: SalesFunnel) => Promise<string | null>;
  onDelete?: (id: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const used = new Set(funnels.map((f) => f.color));
  const [f, setF] = useState<SalesFunnel>(funnel ?? {
    id: "", name: "", code: "", color: FUNNEL_COLORS.find((c) => !used.has(c)) ?? FUNNEL_COLORS[0], returnDays: 30, bridgeTo: null, position: funnels.length, active: true,
    steps: [blank("entry"), blank("up"), blank("ds1")],
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const set = (p: Partial<SalesFunnel>) => setF((x) => ({ ...x, ...p }));
  const setStep = (k: StepKind, p: Partial<SalesStep>) => setF((x) => ({ ...x, steps: x.steps.map((s) => (s.kind === k ? { ...s, ...p } : s)) }));
  const has = (k: StepKind) => f.steps.some((s) => s.kind === k);
  const autoCode = (name: string) => name.replace(/^funil\s+/i, "").normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
  const valid = f.name.trim() && /^[A-Z]{2,4}$/.test(f.code) && f.steps.every((s) => s.procedure.trim());

  const save = async () => {
    setBusy(true); setErr(null);
    const e = await onSave({ ...f, name: f.name.trim(), steps: f.steps.map((s) => ({ ...s, procedure: s.procedure.trim() })) });
    setBusy(false);
    if (e) setErr(e); else onClose();
  };

  return (
    <div data-ui className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/30 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={funnel ? "Editar funil" : "Novo funil"}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">{funnel ? "Editar funil" : "Novo funil"}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Fechar"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-5 px-5 py-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
            <label className="block text-sm text-slate-600">Nome do funil
              <input value={f.name} placeholder="Funil Pele" onChange={(e) => set({ name: e.target.value.slice(0, 80), ...(funnel ? {} : { code: autoCode(e.target.value) }) })} className={`${input} mt-1`} />
            </label>
            <label className="block text-sm text-slate-600">Código
              <input value={f.code} maxLength={4} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) })} className={`${input} mt-1 font-semibold tracking-wider`} />
            </label>
          </div>
          <div>
            <span className="text-sm text-slate-600">Cor</span>
            <div className="mt-1 flex flex-wrap gap-2">
              {FUNNEL_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => set({ color: c })} aria-label={`Cor ${c}`} aria-pressed={f.color === c}
                  className={`h-9 w-9 rounded-full ring-offset-2 ${f.color === c ? "ring-2 ring-slate-900" : ""}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-slate-600">Convidar para retorno depois de (dias)
              <input type="number" min={7} max={730} value={f.returnDays} onChange={(e) => set({ returnDays: Math.max(7, Math.min(730, Number(e.target.value) || 30)) })} className={`${input} mt-1`} />
            </label>
            <label className="block text-sm text-slate-600">Ponte para o funil
              <select value={f.bridgeTo ?? ""} onChange={(e) => set({ bridgeTo: e.target.value || null })} className={`${input} mt-1`}>
                <option value="">Nenhum</option>
                {funnels.filter((x) => x.id !== f.id && x.active).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            {pros.length > 0 && (
              <label className="block text-sm text-slate-600 sm:col-span-2">Médico do funil
                <select value={f.professionalId ?? ""} onChange={(e) => set({ professionalId: e.target.value || null })} className={`${input} mt-1`}>
                  <option value="">Vários ou nenhum (atendimento geral)</option>
                  {pros.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </label>
            )}
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900">Escada de procedimentos</h3>
            <p className="text-sm text-slate-500">Use o mesmo nome do procedimento da Agenda: é assim que a Cliva reconhece a entrada e os retornos.</p>
            <datalist id="sales-procs">{procedures.map((p) => <option key={p} value={p} />)}</datalist>
            <div className="mt-3 space-y-3">
              {f.steps.map((s) => (
                <div key={s.kind} className="rounded-xl border border-slate-200 p-3" style={{ borderLeft: `4px solid ${f.color}` }}>
                  <div className="mb-2 flex items-center justify-between">
                    <b className="text-sm text-slate-800">{STEP_LABEL[s.kind]}</b>
                    {(s.kind === "ds2" || (s.kind === "ds1" && !has("ds2"))) && (
                      <button type="button" onClick={() => setF((x) => ({ ...x, steps: x.steps.filter((y) => y.kind !== s.kind) }))} className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" />Tirar</button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_100px_100px_90px]">
                    <label className="col-span-2 block text-xs text-slate-500 sm:col-span-1">Procedimento
                      <input list="sales-procs" value={s.procedure} onChange={(e) => setStep(s.kind, { procedure: e.target.value.slice(0, 120) })} className={`${input} mt-1`} />
                    </label>
                    <label className="block text-xs text-slate-500">Preço (R$)<input type="number" min={0} value={s.price} onChange={(e) => setStep(s.kind, { price: Math.max(0, Number(e.target.value) || 0) })} className={`${input} mt-1`} /></label>
                    <label className="block text-xs text-slate-500">Custo (R$)<input type="number" min={0} value={s.cost} onChange={(e) => setStep(s.kind, { cost: Math.max(0, Number(e.target.value) || 0) })} className={`${input} mt-1`} /></label>
                    <label className="block text-xs text-slate-500">Minutos<input type="number" min={0} value={s.minutes} onChange={(e) => setStep(s.kind, { minutes: Math.max(0, Math.min(6000, Number(e.target.value) || 0)) })} className={`${input} mt-1`} /></label>
                  </div>
                </div>
              ))}
              {!has("ds2") && (
                <button type="button" onClick={() => setF((x) => ({ ...x, steps: [...x.steps, blank(has("ds1") ? "ds2" : "ds1")] }))}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                  <Plus className="h-4 w-4" />Adicionar {has("ds1") ? "downsell 2" : "downsell 1"}
                </button>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-500">Pacote: some os minutos de todas as sessões. Cada downsell custa menos que a oferta anterior e ainda resolve parte do problema.</p>
          </div>
          {err && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{err}</p>}
        </div>
        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t bg-white px-5 py-4">
          {asking && funnel && onDelete ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 px-4 py-3" role="alertdialog" aria-label={`Excluir o ${funnel.name}`}>
              <p className="min-w-0 flex-1 text-sm text-rose-800"><b>Excluir o {funnel.name}?</b> Se ele já tem ofertas marcadas, só sai do quadro e o histórico continua no painel.</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setAsking(false)} disabled={busy} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
                <button type="button" disabled={busy} onClick={async () => { setBusy(true); setErr(null); const e = await onDelete(funnel.id); setBusy(false); if (e) { setErr(e); setAsking(false); } else onClose(); }}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">{busy ? "Excluindo…" : "Sim, excluir"}</button>
              </div>
            </div>
          ) : (
            <>
              {funnel && onDelete ? (
                <button type="button" onClick={() => setAsking(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" />Excluir funil</button>
              ) : <span />}
              <button type="button" disabled={!valid || busy} onClick={save} className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50">{busy ? "Salvando…" : "Salvar funil"}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Escolher modelos prontos da área ou começar do zero. Sem funis, ocupa a tela;
// com funis, abre pelo botão + do quadro (modal com onClose).
export function FunnelOnboarding({ onTemplates, onBlank, canEdit, onClose, existing = [] }: { onTemplates: (keys: string[]) => Promise<string | null>; onBlank: () => void; canEdit: boolean; onClose?: () => void; existing?: string[] }) {
  const { w } = useSegText();
  const [prof, setProf] = useState(PROFESSIONS[0].key);
  const list = templatesOf(prof);
  // Modelo com o mesmo nome de um funil do quadro começa desmarcado.
  const has = (name: string) => existing.some((x) => x.trim().toLowerCase() === name.trim().toLowerCase());
  const fresh = (k: string) => templatesOf(k).filter((t) => !has(t.f.name)).map((t) => t.key);
  const [pick, setPick] = useState<string[]>(() => fresh(PROFESSIONS[0].key));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const choose = (k: string) => { setProf(k); setPick(fresh(k)); setErr(null); };
  return (
    <div className={`relative rounded-3xl border border-slate-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 ${onClose ? "p-5 md:p-8" : "p-6 md:p-10"}`}>
      {onClose && <button type="button" onClick={onClose} aria-label="Fechar" className="absolute right-3 top-3 rounded-full p-2 text-slate-500 hover:bg-white hover:text-slate-800"><X className="h-5 w-5" /></button>}
      <h2 className="pr-10 text-2xl font-bold tracking-tight text-slate-900">{onClose ? "Novo funil" : "Monte o ecossistema de vendas da clínica"}</h2>
      <p className="mt-2 max-w-2xl text-slate-600">{onClose ? "Use um modelo pronto da sua área ou comece um funil do zero. Os modelos entram no quadro ao lado dos funis que você já tem." : w("Cada funil é uma escada: o procedimento que a paciente procura, o próximo passo do tratamento e duas ofertas menores para quem disser não. Os funis se ligam por pontes e levam ao plano de manutenção.")}</p>
      {canEdit ? (
        <>
          <p className="mt-6 text-sm font-semibold text-slate-700">Escolha a sua área para ver os modelos prontos</p>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Área de atuação">
            {PROFESSIONS.map((p) => (
              <button key={p.key} type="button" role="radio" aria-checked={prof === p.key} onClick={() => choose(p.key)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${prof === p.key ? "bg-teal-600 text-white shadow-sm" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {list.map((t) => {
              const on = pick.includes(t.key);
              return (
                <button key={t.key} type="button" aria-pressed={on} onClick={() => setPick((p) => (on ? p.filter((k) => k !== t.key) : [...p, t.key]))}
                  className={`rounded-2xl border-2 bg-white p-4 text-left transition ${on ? "shadow-md" : "opacity-60"}`} style={{ borderColor: on ? t.f.color : "#e2e8f0" }}>
                  <b style={{ color: t.f.color }}>{t.f.name}</b>
                  {has(t.f.name) && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">Já no quadro</span>}
                  <ol className="mt-2 space-y-1 text-sm text-slate-600">
                    {t.f.steps.map((s) => <li key={s.kind}><span className="text-slate-400">{STEP_LABEL[s.kind]}:</span> {s.procedure}</li>)}
                  </ol>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm text-slate-500">Os preços dos modelos são exemplos. Depois é só tocar num card para ajustar.</p>
          {err && <p className="mt-3 text-sm text-rose-600" role="alert">{err}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" disabled={!pick.length || busy} onClick={async () => { setBusy(true); const e = await onTemplates(pick); setBusy(false); setErr(e); }}
              className="rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50">{busy ? "Criando…" : `Usar ${pick.length} ${pick.length === 1 ? "modelo" : "modelos"}`}</button>
            <button type="button" onClick={onBlank} className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Começar do zero</button>
          </div>
        </>
      ) : <p className="mt-6 text-sm text-slate-600">Peça ao dono da clínica ou a um admin para montar os funis.</p>}
    </div>
  );
}
