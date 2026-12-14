"use client";

import { useState } from "react";
import { Check, MessageCircle } from "lucide-react";
import { RULE_META, initials } from "@/lib/sales/config";
import { followupQueue, nodeStat, num, type Metrics, type Model, type QueueItem } from "@/lib/sales/engine";
import { RULE_KEYS, type RuleKey } from "@/lib/sales/types";
import { RuleForm, waLink, type SalesApi } from "./inspector";
import { SellerPicker, useSellerChoice } from "./seller-pick";
import { useSegText } from "@/components/i18n/provider";

// Fila do dia: quem cada regra manda chamar agora, com a mensagem pronta.
export function FollowupQueue({ model, api, demo, onRules }: { model: Model; api: SalesApi; demo: boolean; onRules: () => void }) {
  const { w } = useSegText();
  const items = followupQueue(model);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);
  const [only, setOnly] = useState<RuleKey | "all">("all");
  const groups = RULE_KEYS.map((r) => ({ r, list: items.filter((x) => x.rule === r && !done.has(x.key)) }));
  const total = groups.reduce((a, g) => a + g.list.length, 0);
  const shown = groups.filter((g) => g.list.length && (only === "all" || g.r === only));
  const [seller, setSeller] = useSellerChoice(model.team);

  const mark = async (it: QueueItem) => {
    setDone((s) => new Set(s).add(it.key));
    const e = await api.logFollowup(it.patientId, it.name, it.rule, seller);
    if (e) { setErr(e); setDone((s) => { const n = new Set(s); n.delete(it.key); return n; }); }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">{total ? w(`${num(total)} pacientes para chamar hoje`) : "Fila de follow-up em dia"}</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">{w("As 8 regras olham a agenda e as ofertas marcadas e montam a lista com a mensagem pronta. Ao tocar em WhatsApp, a paciente sai da fila e o envio fica registrado no card da regra.")}</p>
          </div>
          <button type="button" onClick={onRules} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Ajustar regras</button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Filtrar por regra">
          <Chip on={only === "all"} onClick={() => setOnly("all")}>Todas · {total}</Chip>
          {groups.filter((g) => g.list.length).map((g) => <Chip key={g.r} on={only === g.r} onClick={() => setOnly(g.r)}>{RULE_META[g.r].name} · {g.list.length}</Chip>)}
        </div>
        {model.team.length > 0 && <div className="mt-4 border-t border-slate-100 pt-3"><SellerPicker team={model.team} value={seller} onChange={setSeller} label="Quem está enviando" /></div>}
        {err && <p className="mt-3 text-sm text-rose-600" role="alert">{w(err)}</p>}
      </section>

      {shown.map(({ r, list }) => (
        <section key={r} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <h3 className="font-bold text-slate-900">{RULE_META[r].name} <span className="font-normal text-slate-500">· {w(RULE_META[r].when)}</span></h3>
          <ul className="mt-2 divide-y divide-slate-100">
            {list.map((it) => {
              const c = model.byId.get(it.f)?.color ?? "#64748b";
              return (
                <li key={it.key} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: c }}>{initials(it.name)}</span>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-sm text-slate-900">{it.name}</b>
                    <span className="block text-xs text-slate-500">{it.sub}</span>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">{w(it.message)}</p>
                  </div>
                  {it.wa && it.phone ? (
                    <a href={waLink(it.phone, w(it.message))} target="_blank" rel="noreferrer" onClick={() => mark(it)}
                      className="flex flex-none items-center gap-1 rounded-full bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</a>
                  ) : (
                    <button type="button" onClick={() => mark(it)} title={it.wa ? w("Paciente sem WhatsApp na ficha") : undefined}
                      className="flex flex-none items-center gap-1 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Check className="h-3.5 w-3.5" />Marcar como feito</button>
                  )}
                </li>
              );
            })}
          </ul>
          {list.length >= 40 && <p className="mt-2 text-xs text-slate-500">Mostrando as 40 primeiras. As outras aparecem quando estas saírem da fila.</p>}
        </section>
      ))}
      {!total && <p className="px-1 text-sm text-slate-500">Ninguém para chamar agora. A fila se atualiza sozinha conforme a agenda anda.</p>}
      {demo && <p className="px-1 text-xs text-slate-500">Dados de exemplo: os números de WhatsApp estão vazios.</p>}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" role="tab" aria-selected={on} onClick={onClick} className={`rounded-full px-3 py-1.5 text-sm font-medium ${on ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{children}</button>;
}

// Painel lateral do quadro com as 8 regras.
export function RulesList({ model, m, canEdit, api }: { model: Model; m: Metrics | null; canEdit: boolean; api: SalesApi }) {
  const { w } = useSegText();
  const [open, setOpen] = useState<RuleKey | null>(null);
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-600">Cada regra vira um card no quadro e alimenta a fila de follow-up. Toque numa regra para mudar o prazo ou a mensagem.</p>
      {RULE_KEYS.map((k) => {
        const r = model.rules[k], st = nodeStat(m, `rule:${k}`), isOpen = open === k;
        return (
          <div key={k} className="rounded-xl border border-slate-200">
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : k)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left">
              <span className="min-w-0"><b className="block text-sm text-slate-900">{RULE_META[k].name}</b><small className="block truncate text-xs text-slate-500">{w(RULE_META[k].when)}</small></span>
              <span className="flex flex-none items-center gap-2">
                <span className="text-xs tabular-nums text-slate-500">{num(st.n)} envios</span>
                <span className={`h-2.5 w-2.5 rounded-full ${r.enabled ? "bg-emerald-500" : "bg-slate-300"}`} aria-label={r.enabled ? "ligada" : "desligada"} />
              </span>
            </button>
            {isOpen && <div className="border-t border-slate-100 px-3 pb-3"><RuleForm rule={r} canEdit={canEdit} api={api} compact /></div>}
          </div>
        );
      })}
    </div>
  );
}
