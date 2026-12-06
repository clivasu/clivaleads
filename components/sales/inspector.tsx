"use client";

import { useEffect, useMemo, useState } from "react";
import { CircleHelp, MessageCircle, Pencil, X } from "lucide-react";
import { BRIDGE_SOURCE, REASON_MSG, REASON_TIPS, RULE_META, STEP_LABEL, fillMsg, firstName, initials } from "@/lib/sales/config";
import { brl, dLab, dayOfYmd, nodeStat, num, pct, stepOf, type Metrics, type Model } from "@/lib/sales/engine";
import type { PlanConfig, RuleConfig, RuleKey, SalesFunnel, SalesGoal, SalesSeller } from "@/lib/sales/types";
import { normalizeWhatsapp } from "@/lib/whatsapp";
import type { CountryCode } from "@/lib/phone";
import { useOrgCountry } from "@/components/org-country";
import { cardId, cardTitle, CARD_TYPE } from "./cards";
import type { BoardNode } from "./layout";

export interface SalesApi {
  saveFunnel: (f: SalesFunnel) => Promise<string | null>; // erro ou null
  deleteFunnel: (id: string) => Promise<string | null>;
  saveRule: (r: RuleConfig) => Promise<string | null>;
  savePlan: (p: PlanConfig) => Promise<string | null>;
  addMember: (patientId: string, fromFunnelId: string | null) => Promise<string | null>;
  endMember: (id: string) => Promise<string | null>;
  logFollowup: (patientId: string | null, patientName: string, rule: RuleKey, sellerId?: string | null) => Promise<string | null>;
  saveSeller: (s: SalesSeller) => Promise<string | null>;
  saveGoal: (g: SalesGoal | null) => Promise<string | null>;
}

// country: país da clínica (useOrgCountry), para números digitados sem o código do país.
export const waLink = (phone: string, text: string, country?: CountryCode) => `https://wa.me/${normalizeWhatsapp(phone, country)}?text=${encodeURIComponent(text)}`;
const input = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-400 focus:outline-none";

export function Panel({ title, onClose, children, wide }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <aside data-ui className={`absolute bottom-3 right-3 top-3 z-20 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl max-md:left-3 max-md:top-auto max-md:max-h-[70%] ${wide ? "md:w-[440px]" : "md:w-[400px]"}`}>
      <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
        <div className="min-w-0">{title}</div>
        <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Fechar"><X className="h-5 w-5" /></button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
    </aside>
  );
}

function Stats({ items }: { items: [string, string][] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map(([k, v]) => (
        <div key={k} className="rounded-xl bg-slate-50 px-3 py-2.5"><span className="block text-xs text-slate-500">{k}</span><b className="text-lg text-slate-900">{v}</b></div>
      ))}
    </div>
  );
}

function Saver({ onSave, disabled }: { onSave: () => Promise<string | null>; disabled?: boolean }) {
  const [st, setSt] = useState<{ busy?: boolean; msg?: string; err?: boolean }>({});
  return (
    <div className="mt-3 flex items-center gap-3">
      <button type="button" disabled={disabled || st.busy} onClick={async () => { setSt({ busy: true }); const e = await onSave(); setSt(e ? { msg: e, err: true } : { msg: "Salvo" }); setTimeout(() => setSt({}), 2500); }}
        className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50">{st.busy ? "Salvando…" : "Salvar"}</button>
      {st.msg && <span className={`text-sm ${st.err ? "text-rose-600" : "text-emerald-700"}`} role="status">{st.msg}</span>}
    </div>
  );
}

export function RuleForm({ rule, canEdit, api, compact }: { rule: RuleConfig; canEdit: boolean; api: SalesApi; compact?: boolean }) {
  const [r, setR] = useState(rule);
  const [src, setSrc] = useState(rule);
  if (src !== rule) { setSrc(rule); setR(rule); }
  const meta = RULE_META[rule.rule];
  return (
    <div className={compact ? "" : "mt-5"}>
      {!compact && <h4 className="mb-2 text-sm font-bold text-slate-900">Regra: {meta.name}</h4>}
      <p className="text-sm text-slate-600"><b>Quando:</b> {meta.when}. <b>Canal:</b> {meta.channel}.</p>
      <label className="mt-3 flex items-center justify-between gap-3 text-sm font-medium text-slate-700">
        Regra ligada
        <input type="checkbox" checked={r.enabled} disabled={!canEdit} onChange={(e) => setR({ ...r, enabled: e.target.checked })} className="h-5 w-9 accent-emerald-500" />
      </label>
      {rule.rule !== "ret" && rule.rule !== "bridge" && rule.rule !== "plan" && rule.rule !== "falta" && (
        <label className="mt-3 block text-sm text-slate-600">Prazo ({meta.waitLabel})
          <input type="number" min={0} max={730} value={r.waitDays} disabled={!canEdit} onChange={(e) => setR({ ...r, waitDays: Math.max(0, Math.min(730, Number(e.target.value) || 0)) })} className={`${input} mt-1`} />
        </label>
      )}
      <label className="mt-3 block text-sm text-slate-600">Mensagem (use {"{nome}"}, {"{proc}"} e {"{oferta}"})
        <textarea rows={3} value={r.message} disabled={!canEdit} onChange={(e) => setR({ ...r, message: e.target.value.slice(0, 1000) })} className={`${input} mt-1`} />
      </label>
      {canEdit ? <Saver onSave={() => api.saveRule(r)} /> : <p className="mt-2 text-xs text-slate-500">Só o dono ou um admin altera as regras.</p>}
    </div>
  );
}

function PeopleList({ model, rec, ctx }: { model: Model; rec: { p: string; d: number; a?: boolean; r?: string }[]; ctx: (r: { p: string; d: number; a?: boolean; r?: string }) => { status: string; msg: string } }) {
  const country = useOrgCountry();
  if (!rec.length) return <p className="text-sm text-slate-500">Nenhuma paciente nesta etapa no período.</p>;
  const list = [...rec].reverse().slice(0, 6);
  return (
    <ul className="divide-y divide-slate-100">
      {list.map((r, i) => {
        const who = model.people.get(r.p); if (!who) return null;
        const c = ctx(r);
        return (
          <li key={`${r.p}-${i}`} className="flex items-center gap-3 py-2.5">
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-white">{initials(who.name)}</span>
            <div className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{who.name}</b><span className="text-xs text-slate-500">{dLab(r.d)} · {c.status}</span></div>
            <a href={waLink(who.phone, c.msg, country)} target="_blank" rel="noreferrer" className="flex flex-none items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">
              <MessageCircle className="h-3.5 w-3.5" />WhatsApp
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function Inspector({ node, model, m, periodLabel, canEdit, api, onClose, onEditFunnel }: {
  node: BoardNode; model: Model; m: Metrics | null; periodLabel: string; canEdit: boolean; api: SalesApi; onClose: () => void; onEditFunnel: (id: string) => void;
}) {
  const f = node.f ? model.byId.get(node.f) : undefined;
  const x = nodeStat(m, node.id);
  const color = node.t === "plan" ? "#d97706" : f?.color ?? "#0d9488";
  const nm = (p: string) => firstName(model.people.get(p)?.name ?? "");
  const title = (
    <>
      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: `${color}22`, color }}>
        <span className="inline-block h-2.5 w-6 rounded-sm opacity-50" style={{ background: `repeating-linear-gradient(90deg, ${color} 0 1.5px, transparent 1.5px 3.5px)` }} />{cardId(node, model)}
      </span>
      <h3 className="mt-2 text-xl font-bold leading-tight text-slate-900">{cardTitle(node, model)}</h3>
      <p className="text-sm text-slate-500">{CARD_TYPE[node.t]}{f ? ` · ${f.name}` : ""} · {periodLabel}</p>
    </>
  );

  let body: React.ReactNode = null;
  switch (node.t) {
    case "ficha": {
      const st = f && stepOf(f, node.step!);
      if (!f || !st) break;
      const F = m?.F[f.id];
      body = (
        <>
          {node.step === "entry"
            ? <Stats items={[["Entradas", num(x.n)], ["Retornos", num(nodeStat(m, `${f.id}:ret`).n)], ["Faturou", brl(x.v + nodeStat(m, `${f.id}:ret`).v)], ["Ticket do funil", brl(F?.ticket ?? 0)]]} />
            : <Stats items={[["Ouviram a oferta", num(x.n)], ["Aceitaram", num(x.a)], ["Taxa de aceite", pct(x.n ? x.a / x.n : 0)], ["Faturou", brl(x.v)]]} />}
          {F?.hot === node.step && x.n > 0 && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-orange-50 p-3 text-sm font-medium text-orange-800"><CircleHelp className="mt-0.5 h-4 w-4 flex-none" />Gargalo do funil: é a etapa com o menor aceite no período. Treine a apresentação desta oferta.</p>
          )}
          <StepEditor key={`${f.id}:${node.step}`} funnel={f} kind={node.step!} canEdit={canEdit} api={api} />
          {canEdit && <button type="button" onClick={() => onEditFunnel(f.id)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"><Pencil className="h-3.5 w-3.5" />Editar ou excluir o {f.name}</button>}
          <h4 className="mb-1 mt-5 text-sm font-bold text-slate-900">Últimas pacientes nesta etapa</h4>
          <PeopleList model={model} rec={x.rec} ctx={(r) => node.step === "entry"
            ? { status: "entrou", msg: `Oi ${nm(r.p)}, tudo bem? Como você está depois da ${st.procedure}?` }
            : r.a ? { status: "aceitou", msg: fillMsg(model.rules.posfu.message, { nome: nm(r.p), proc: st.procedure }) }
              : { status: "recusou", msg: `Oi ${nm(r.p)}, ainda pensando no ${st.procedure}? Posso tirar alguma dúvida?` }} />
        </>
      );
      break;
    }
    case "score": {
      const F = m?.F[f!.id];
      body = (
        <>
          <Stats items={[["Faturamento", brl(F?.rev ?? 0)], ["Lucro", brl(F?.profit ?? 0)], ["Lucro por hora", brl(F?.ph ?? 0)], ["Pacientes", num(F?.np ?? 0)]]} />
          <p className="mt-3 text-sm text-slate-600">Retorno sugerido a cada <b>{f!.returnDays} dias</b>. {f!.bridgeTo && model.byId.get(f!.bridgeTo) ? <>Ponte para o <b>{model.byId.get(f!.bridgeTo)!.name}</b>.</> : "Sem ponte para outro funil."}</p>
          {canEdit && <button type="button" onClick={() => onEditFunnel(f!.id)} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Pencil className="h-4 w-4" />Editar ou excluir funil</button>}
        </>
      );
      break;
    }
    case "reason": {
      const rs = Object.entries(x.rs).sort((a, b) => b[1] - a[1]);
      body = (
        <>
          <Stats items={[["Recusaram tudo", num(x.n)], ["Motivo mais comum", rs[0]?.[0] ?? "nenhum"]]} />
          <ul className="mt-4 space-y-3">
            {rs.map(([k, v]) => (
              <li key={k} className="text-sm"><div className="flex justify-between"><b className="text-slate-900">{k}</b><span className="text-slate-500">{v}</span></div>
                <p className="text-slate-500">{REASON_TIPS[k] ?? "Registre o que a paciente disse para criar uma resposta."}</p></li>
            ))}
          </ul>
          <h4 className="mb-1 mt-5 text-sm font-bold text-slate-900">Quem disse não</h4>
          <PeopleList model={model} rec={x.rec} ctx={(r) => {
            const of = (stepOf(f!, "ds1") ?? stepOf(f!, "up"))?.procedure;
            return { status: r.r ?? "recusou", msg: fillMsg(r.r && REASON_MSG[r.r] ? REASON_MSG[r.r] : model.rules.reheat.message, { nome: nm(r.p), oferta: of }) };
          }} />
        </>
      );
      break;
    }
    case "tag":
      body = <><Stats items={[["Etiquetadas", num(x.n)], ["Reaquecer em", `${model.rules.reheat.waitDays} dias`]]} /><p className="mt-3 text-sm text-slate-600">Quem recusou as ofertas ganha a etiqueta #reaquecer. A regra Reaquecer quem disse não chama de volta depois do prazo.</p><RuleForm rule={model.rules.reheat} canEdit={canEdit} api={api} /></>;
      break;
    case "wait":
    case "cap": {
      const rk: RuleKey = node.t === "wait" ? "reheat" : node.rule!;
      body = (
        <>
          <Stats items={[["Enviadas", num(x.n)], ["Voltaram em 30 dias", num(x.a)]]} />
          <RuleForm rule={model.rules[rk]} canEdit={canEdit} api={api} />
          <h4 className="mb-1 mt-5 text-sm font-bold text-slate-900">Últimos envios</h4>
          <PeopleList model={model} rec={x.rec} ctx={(r) => ({ status: r.a ? "voltou" : "enviada", msg: fillMsg(model.rules[rk].message, { nome: nm(r.p), proc: f ? stepOf(f, "up")?.procedure : undefined }) })} />
        </>
      );
      break;
    }
    case "ret":
      body = (
        <>
          <Stats items={[["Retornos", num(x.n)], ["Faturou", brl(x.v)], ["Prazo do funil", `${f?.returnDays ?? 30} dias`], ["Voltaram no geral", pct(m?.retRate ?? 0)]]} />
          <RuleForm rule={model.rules.ret} canEdit={canEdit} api={api} />
          {canEdit && f && <button type="button" onClick={() => onEditFunnel(f.id)} className="mt-3 text-sm font-semibold text-emerald-700 underline">Mudar o prazo de retorno deste funil</button>}
          <h4 className="mb-1 mt-5 text-sm font-bold text-slate-900">Quem voltou</h4>
          <PeopleList model={model} rec={x.rec} ctx={(r) => ({ status: "voltou", msg: `Oi ${nm(r.p)}, obrigada por voltar! Quer conhecer o ${model.plan.name}?` })} />
        </>
      );
      break;
    case "bridge": {
      const t = model.byId.get(node.to!);
      body = (
        <>
          <Stats items={[["Atravessaram", num(x.n)], ["Destino", t?.name.replace(/^Funil\s+/i, "") ?? ""]]} />
          <p className="mt-3 text-sm text-slate-600">Paciente do {f?.name} que volta é avaliada para o {t?.name} e entra pela {t && stepOf(t, "entry")?.procedure}.</p>
          {canEdit && f && <button type="button" onClick={() => onEditFunnel(f.id)} className="mt-3 text-sm font-semibold text-emerald-700 underline">Trocar o funil de destino</button>}
          <RuleForm rule={model.rules.bridge} canEdit={canEdit} api={api} />
        </>
      );
      break;
    }
    case "plan":
      body = <PlanBox model={model} m={m} canEdit={canEdit} api={api} />;
      break;
    case "src": {
      const so = m?.src[node.s ?? ""];
      body = (
        <>
          <Stats items={[["Pacientes neste funil", num(x.n)], ["Lucro gerado", brl(x.v)], ["Pacientes no total", num(so?.n ?? 0)], ["Faturamento total", brl(so?.v ?? 0)]]} />
          <p className="mt-3 text-sm text-slate-600">{node.s === BRIDGE_SOURCE ? "Pacientes que vieram de outro funil da clínica." : "A origem vem do campo Origem da ficha da paciente. Preencha na Agenda ou em Pacientes para este número ficar certo."}</p>
        </>
      );
      break;
    }
  }
  return <Panel title={title} onClose={onClose}>{body}</Panel>;
}

function StepEditor({ funnel, kind, canEdit, api }: { funnel: SalesFunnel; kind: SalesFunnel["steps"][number]["kind"]; canEdit: boolean; api: SalesApi }) {
  const st = stepOf(funnel, kind)!;
  const [v, setV] = useState(st);
  if (!canEdit) return null;
  const numIn = (k: "price" | "cost" | "minutes", label: string) => (
    <label className="block text-sm text-slate-600">{label}
      <input type="number" min={0} value={v[k]} onChange={(e) => setV({ ...v, [k]: Math.max(0, Number(e.target.value) || 0) })} className={`${input} mt-1`} />
    </label>
  );
  return (
    <div className="mt-5">
      <h4 className="mb-2 text-sm font-bold text-slate-900">{STEP_LABEL[kind]}</h4>
      <label className="block text-sm text-slate-600">Procedimento (mesmo nome da Agenda)
        <input value={v.procedure} onChange={(e) => setV({ ...v, procedure: e.target.value.slice(0, 120) })} className={`${input} mt-1`} />
      </label>
      <div className="mt-2 grid grid-cols-3 gap-2">{numIn("price", "Preço (R$)")}{numIn("cost", "Custo (R$)")}{numIn("minutes", "Minutos")}</div>
      <p className="mt-2 text-xs text-slate-500">Vale para as próximas ofertas. O que já foi marcado fica com o preço do dia.</p>
      <Saver disabled={!v.procedure.trim()} onSave={() => api.saveFunnel({ ...funnel, steps: funnel.steps.map((s) => (s.kind === kind ? { ...v, procedure: v.procedure.trim() } : s)) })} />
    </div>
  );
}

function PlanBox({ model, m, canEdit, api }: { model: Model; m: Metrics | null; canEdit: boolean; api: SalesApi }) {
  const [p, setP] = useState(model.plan);
  const [src, setSrc] = useState(model.plan);
  if (src !== model.plan) { setSrc(model.plan); setP(model.plan); }
  const [q, setQ] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const active = model.members.filter((mb) => !mb.endedAt || dayOfYmd(mb.endedAt) > model.today);
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase(); if (t.length < 2) return [];
    const inPlan = new Set(model.members.filter((mb) => !mb.endedAt || dayOfYmd(mb.endedAt) > model.today).map((a) => a.patientId));
    return [...model.people.values()].filter((x) => x.id && !inPlan.has(x.id) && x.name.toLowerCase().includes(t)).slice(0, 6);
  }, [q, model.people, model.members, model.today]);
  const numIn = (k: "price" | "cost" | "minutes", label: string) => (
    <label className="block text-sm text-slate-600">{label}
      <input type="number" min={0} value={p[k]} disabled={!canEdit} onChange={(e) => setP({ ...p, [k]: Math.max(0, Number(e.target.value) || 0) })} className={`${input} mt-1`} />
    </label>
  );
  return (
    <>
      <Stats items={[["Assinantes ativas", num(m?.planActive ?? active.length)], ["Receita por mês", brl(m?.mrr ?? 0)], ["Entraram no período", num(m?.planJoin ?? 0)], ["Lucro por hora", brl(m?.planPh ?? 0)]]} />
      <h4 className="mb-2 mt-5 text-sm font-bold text-slate-900">Plano</h4>
      <label className="block text-sm text-slate-600">Nome
        <input value={p.name} disabled={!canEdit} onChange={(e) => setP({ ...p, name: e.target.value.slice(0, 80) })} className={`${input} mt-1`} />
      </label>
      <div className="mt-2 grid grid-cols-3 gap-2">{numIn("price", "Mensalidade")}{numIn("cost", "Custo/mês")}{numIn("minutes", "Minutos/mês")}</div>
      <label className="mt-3 flex items-center justify-between text-sm font-medium text-slate-700">Plano ativo
        <input type="checkbox" checked={p.enabled} disabled={!canEdit} onChange={(e) => setP({ ...p, enabled: e.target.checked })} className="h-5 w-9 accent-emerald-500" />
      </label>
      {canEdit && <Saver disabled={!p.name.trim()} onSave={() => api.savePlan(p)} />}
      <h4 className="mb-2 mt-6 text-sm font-bold text-slate-900">Assinantes ({active.length})</h4>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar paciente para incluir no plano" className={input} />
      {hits.length > 0 && (
        <ul className="mt-1 rounded-lg border border-slate-200">
          {hits.map((h) => (
            <li key={h.key}><button type="button" className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50"
              onClick={async () => { setErr(await api.addMember(h.id!, model.lastFunnel.get(h.key) ?? null)); setQ(""); }}>
              <span>{h.name}</span><span className="text-xs font-semibold text-emerald-700">Incluir</span></button></li>
          ))}
        </ul>
      )}
      {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      <ul className="mt-2 divide-y divide-slate-100">
        {active.slice(-12).reverse().map((mb) => (
          <li key={mb.id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <span className="min-w-0 truncate"><b className="text-slate-900">{model.people.get(mb.patientId)?.name ?? "Paciente"}</b><span className="text-slate-500"> · desde {dLab(dayOfYmd(mb.startedAt))}</span></span>
            <button type="button" className="flex-none text-xs font-semibold text-slate-500 hover:text-rose-600" onClick={async () => setErr(await api.endMember(mb.id))}>Encerrar</button>
          </li>
        ))}
      </ul>
    </>
  );
}
