"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bot, ChevronDown, Pencil, Plus, Stethoscope, Target, Users, X } from "lucide-react";
import { initials } from "@/lib/sales/config";
import { brl, kbrl, mLab, monthStart, num, pct, ymdOf, type Metrics, type Model, type Period } from "@/lib/sales/engine";
import { QUAD_LABEL, type GoalView, type ProView, type TeamView } from "@/lib/sales/insights";
import type { SalesGoal, SalesSeller } from "@/lib/sales/types";
import { useStored } from "./seller-pick";
import { useSegText } from "@/components/i18n/provider";

// Painéis de gestão abaixo do quadro: meta, equipe de vendas e médicos.
// Cada seção minimiza e a escolha fica guardada no aparelho.

export const shortName = (s: string) => s.split("·")[0].trim();
const MONTHS_FULL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const monthName = (mi: number) => `${MONTHS_FULL[mi % 12]} de ${Math.floor(mi / 12)}`;

// Aberto/fechado guardado no aparelho.
export function usePersisted(key: string, initial: boolean): [boolean, (v: boolean) => void] {
  const [s, set] = useStored(key);
  return [s === "1" ? true : s === "0" ? false : initial, (x: boolean) => set(x ? "1" : "0")];
}

export function Section({ id, storageKey, title, summary, icon, action, children, defaultOpen = true }: {
  id: string; storageKey: string; title: string; summary?: React.ReactNode; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = usePersisted(`${storageKey}:sec:${id}`, defaultOpen);
  return (
    <section aria-labelledby={`sec-${id}`}>
      <div className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 shadow-sm ring-1 ring-slate-200 md:px-4">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          {icon && <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-teal-50 text-teal-700">{icon}</span>}
          <span className="min-w-0 flex-1">
            <b id={`sec-${id}`} className="block text-base font-bold tracking-tight text-slate-900 md:text-lg">{title}</b>
            {summary && <span className="block truncate text-sm text-slate-500">{summary}</span>}
          </span>
          <span className="flex flex-none items-center gap-1 text-xs font-semibold text-slate-500">
            <span className="hidden sm:inline">{open ? "Minimizar" : "Mostrar"}</span>
            <ChevronDown className={`h-5 w-5 transition ${open ? "rotate-180" : ""}`} />
          </span>
        </button>
        {action}
      </div>
      {open && <div className="mt-3">{children}</div>}
    </section>
  );
}

const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-3xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>{children}</div>
);
const EditBtn = ({ onClick, label }: { onClick: () => void; label: string }) => (
  <button type="button" onClick={onClick} aria-label={label} title={label}
    className="flex h-9 w-9 flex-none items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"><Pencil className="h-4 w-4" /></button>
);

/* ---------------------------------- meta ---------------------------------- */

export function goalSummary(g: GoalView | null) {
  if (!g) return "Defina quanto a clínica quer faturar por mês";
  return `${pct(g.progress)} da meta de ${kbrl(g.target)}/mês em ${mLab(g.targetMi)} · ritmo atual ${kbrl(g.run)}`;
}

export function GoalPanel({ g, storageKey, canEdit, onEdit }: { g: GoalView | null; storageKey: string; canEdit: boolean; onEdit: () => void }) {
  return (
    <Section id="meta" storageKey={storageKey} title="Meta de faturamento" icon={<Target className="h-5 w-5" />} summary={goalSummary(g)}
      action={canEdit ? <EditBtn onClick={onEdit} label="Editar meta" /> : undefined}>
      {!g ? (
        <Card>
          <p className="text-sm text-slate-600">Sem meta definida. Com a meta, o painel mostra o ritmo atual, quanto falta por mês e se a tendência chega lá.</p>
          {canEdit && <button type="button" onClick={onEdit} className="mt-3 rounded-full bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">Definir meta</button>}
        </Card>
      ) : <GoalBody g={g} />}
    </Section>
  );
}

function GoalBody({ g }: { g: GoalView }) {
  const gap = Math.max(0, g.target - g.run), done = g.run >= g.target;
  const onTrack = g.projected != null && g.projected >= g.target;
  const endTarget = monthStart(g.targetMi + 1) - 1;
  const stats: [string, string, string][] = [
    ["Falta por mês", done ? "Meta batida" : brl(gap), done ? `${kbrl(g.run - g.target)} acima da meta` : `para chegar a ${kbrl(g.target)}`],
    g.needGrowth != null
      ? ["Crescimento necessário", `${(g.needGrowth * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% ao mês`, `por ${g.monthsLeft} ${g.monthsLeft === 1 ? "mês" : "meses"}, até ${mLab(g.targetMi)}`]
      : ["Mês da meta", MONTHS_FULL[g.targetMi % 12], g.monthsLeft < 0 ? "já passou: defina a próxima" : "é este mês"],
    g.projected != null
      ? ["No ritmo atual", kbrl(g.projected), `em ${mLab(g.targetMi)}: ${onTrack ? "chega na meta" : `faltariam ${kbrl(g.target - g.projected)}`}`]
      : ["No ritmo atual", "—", "precisa de 3 meses fechados"],
    ["Agenda marcada", num(g.ahead), `horários até ${ymdOf(endTarget).split("-").reverse().slice(0, 2).join("/")}`],
  ];
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <Card>
        <p className="text-sm text-slate-500">Últimos 30 dias</p>
        <div className="flex flex-wrap items-baseline gap-x-3"><b className="text-4xl font-extrabold tracking-tight text-slate-900">{kbrl(g.run)}</b><span className="text-sm text-slate-500">de {kbrl(g.target)} por mês em {monthNameShort(g.targetMi)}</span></div>
        <div className="mt-3 h-4 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, g.progress) * 100)} aria-label="Progresso da meta">
          <i className="block h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500" style={{ width: `${Math.max(2, Math.min(100, g.progress * 100))}%` }} />
        </div>
        <p className="mt-1.5 text-sm font-semibold text-teal-700">{pct(g.progress)} da meta</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {stats.map(([l, v, s]) => (
            <div key={l} className="rounded-2xl bg-slate-50 px-3 py-2.5">
              <span className="block text-xs text-slate-500">{l}</span>
              <b className={`block text-lg font-extrabold tracking-tight ${l === "No ritmo atual" && g.projected != null ? (onTrack ? "text-emerald-700" : "text-amber-700") : "text-slate-900"}`}>{v}</b>
              <span className="block text-xs text-slate-500">{s}</span>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <b className="text-sm text-slate-900">Faturamento por mês e o caminho até a meta</b>
        <GoalChart g={g} />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-teal-600" />realizado</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm border border-dashed border-teal-600" />necessário para a meta</span>
          {g.slope != null && <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-4 bg-amber-500" />tendência</span>}
          <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-4 bg-rose-500" />meta</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">* mês em andamento. A tendência usa os últimos meses fechados; o necessário cresce no mesmo ritmo todo mês.</p>
      </Card>
    </div>
  );
}

const monthNameShort = (mi: number) => `${MONTHS_FULL[mi % 12]}/${String(Math.floor(mi / 12)).slice(2)}`;

function GoalChart({ g }: { g: GoalView }) {
  const future: { mi: number; v: number }[] = [];
  for (let k = 1; k <= g.monthsLeft && k <= 12; k++) future.push({ mi: g.curMi + k, v: g.run * (1 + (g.needGrowth ?? 0)) ** k });
  const cols = [...g.months.map((x) => ({ mi: x.mi, v: x.v, kind: x.partial ? "partial" : "done" })), ...future.map((x) => ({ ...x, kind: "need" }))];
  const W = 640, H = 220, L = 8, R = 8, T = 24, B = 26;
  const max = Math.max(g.target * 1.14, ...cols.map((c) => c.v * 1.06)) || 1;
  const cw = (W - L - R) / Math.max(1, cols.length), bw = Math.min(44, cw * 0.62);
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const x = (i: number) => L + cw * i + cw / 2;
  const trend = g.slope != null && g.projected != null ? cols.map((c, i) => ({ i, v: g.projected! - g.slope! * (g.targetMi - c.mi) })) : [];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label={`Faturamento mensal e meta de ${kbrl(g.target)}`}>
      {cols.map((c, i) => {
        const h = Math.max(1, H - B - y(c.v));
        return (
          <g key={c.mi}>
            {c.kind === "need"
              ? <rect x={x(i) - bw / 2} y={y(c.v)} width={bw} height={h} rx={6} fill="#f0fdfa" stroke="#0d9488" strokeDasharray="4 3" />
              : <rect x={x(i) - bw / 2} y={y(c.v)} width={bw} height={h} rx={6} fill="#0d9488" opacity={c.kind === "partial" ? 0.4 : 1} />}
            <text x={x(i)} y={y(c.v) - 6} textAnchor="middle" fontSize={11} fontWeight={700} fill={c.kind === "need" ? "#0f766e" : "#0f172a"}>{Math.round(c.v / 1000)}k</text>
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill={c.mi === g.targetMi ? "#be123c" : "#64748b"} fontWeight={c.mi === g.targetMi ? 700 : 400}>{mLab(c.mi)}{c.kind === "partial" ? "*" : ""}</text>
          </g>
        );
      })}
      {trend.length > 1 && <polyline points={trend.map((p) => `${x(p.i)},${y(Math.max(0, p.v))}`).join(" ")} fill="none" stroke="#f59e0b" strokeWidth={2} strokeDasharray="2 4" strokeLinecap="round" />}
      <line x1={L} x2={W - R} y1={y(g.target)} y2={y(g.target)} stroke="#f43f5e" strokeWidth={1.5} strokeDasharray="6 4" />
      <text x={L + 2} y={y(g.target) - 6} textAnchor="start" fontSize={11} fontWeight={700} fill="#be123c">meta {kbrl(g.target)}</text>
    </svg>
  );
}

export function GoalEditor({ goal, today, onSave, onClose }: { goal: SalesGoal | null; today: number; onSave: (g: SalesGoal | null) => Promise<string | null>; onClose: () => void }) {
  const cur = ymdOf(today).slice(0, 7);
  const [target, setTarget] = useState(goal ? String(Math.round(goal.target)) : "");
  const [month, setMonth] = useState(goal ? goal.month.slice(0, 7) : cur);
  const [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const v = Number(target.replace(/\D/g, ""));
  const save = async (g: SalesGoal | null) => { setBusy(true); const e = await onSave(g); setBusy(false); if (e) setErr(e); else onClose(); };
  return (
    <Modal title="Meta de faturamento" onClose={onClose}>
      <label className="block text-sm font-medium text-slate-700">Faturamento por mês (R$)
        <input inputMode="numeric" value={target ? Number(target.replace(/\D/g, "") || 0).toLocaleString("pt-BR") : ""} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))} placeholder="500.000" className={inp} />
      </label>
      <label className="mt-3 block text-sm font-medium text-slate-700">Até o mês
        <input type="month" value={month} min={cur} onChange={(e) => setMonth(e.target.value)} className={inp} />
      </label>
      {err && <p className="mt-3 text-sm text-rose-700">{err}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {goal && <button type="button" disabled={busy} onClick={() => save(null)} className="mr-auto rounded-full px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Remover meta</button>}
        <button type="button" onClick={onClose} className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button>
        <button type="button" disabled={busy || !(v > 0) || !month} onClick={() => save({ target: v, month: `${month}-01` })}
          className="rounded-full bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50">Salvar</button>
      </div>
    </Modal>
  );
}

/* --------------------------------- equipe --------------------------------- */

export function teamSummary(t: TeamView) {
  const parts: string[] = [];
  if (t.best) parts.push(`${shortName(t.best.t.name).split(" ")[0]} vendeu mais`);
  if (t.worst) parts.push(`${shortName(t.worst.t.name).split(" ")[0]} vendeu menos`);
  if (t.ai.length && t.aiSaved > 0) parts.push(`IA economizou ${kbrl(t.aiSaved)}`);
  return parts.join(" · ") || `${t.rows.length} pessoas na equipe`;
}

export function TeamPanel({ t, model, p, storageKey, canEdit, onEdit }: { t: TeamView; model: Model; p: Period; storageKey: string; canEdit: boolean; onEdit: () => void }) {
  const { w } = useSegText();
  const mxSold = Math.max(1, ...t.rows.map((r) => r.s.sold));
  return (
    <Section id="equipe" storageKey={storageKey} title="Equipe comercial" icon={<Users className="h-5 w-5" />} summary={`${p.lab}: ${teamSummary(t)}`}
      action={canEdit ? <EditBtn onClick={onEdit} label="Editar equipe" /> : undefined}>
      {!t.rows.length ? (
        <Card>
          <p className="text-sm text-slate-600">Cadastre as secretárias e a IA do WhatsApp para ver quem mais vende, a comissão de cada uma e quanto a IA economiza.</p>
          {canEdit && <button type="button" onClick={onEdit} className="mt-3 rounded-full bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">Cadastrar equipe</button>}
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {t.rows.map((r) => {
              const badge = r === t.best ? ["Mais vendeu", "bg-emerald-50 text-emerald-700"] : r === t.worst ? ["Vendeu menos", "bg-rose-50 text-rose-700"] : r.t.kind === "ai" ? ["IA", "bg-violet-50 text-violet-700"] : null;
              const cells: [string, string, string?][] = [
                ["Atendimentos", num(r.touch)],
                ["Ofertas feitas", num(r.s.offers)],
                ["Aceitas", num(r.s.acc), r.s.offers ? pct(r.conv) : undefined],
                [r.t.kind === "ai" ? "Comissão" : `Comissão (${r.t.commissionPct.toLocaleString("pt-BR")}%)`, brl(r.commission)],
                ["Follow-ups", num(r.s.fu), r.s.fu ? `${pct(r.s.fuBack / r.s.fu)} voltaram` : undefined],
                ["Horários marcados", num(r.s.books)],
              ];
              return (
                <Card key={r.t.id} className={r.t.kind === "ai" ? "ring-1 ring-violet-200" : ""}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: r.t.color }}>
                      {r.t.kind === "ai" ? <Bot className="h-5 w-5" /> : initials(shortName(r.t.name))}
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-slate-900">{r.t.name}</b>
                      <span className="block truncate text-xs text-slate-500">{r.t.role || (r.t.kind === "ai" ? "IA" : "Equipe")}{!r.t.active ? " · saiu da equipe" : ""}</span>
                    </div>
                    {badge && <span className={`flex-none rounded-full px-2.5 py-1 text-xs font-bold ${badge[1]}`}>{badge[0]}</span>}
                  </div>
                  <div className="mt-4 flex items-baseline justify-between gap-2"><span className="text-sm text-slate-500">Vendido</span><b className="text-2xl font-extrabold tracking-tight text-slate-900">{brl(r.s.sold)}</b></div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100"><i className="block h-full rounded-full" style={{ width: `${Math.max(2, (r.s.sold / mxSold) * 100)}%`, background: r.t.color }} /></div>
                  {r.s.viaFu > 0 && <p className="mt-1 text-xs text-slate-500">{brl(r.s.viaFu)} vieram de follow-up</p>}
                  <dl className="mt-4 grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-3">
                    {cells.map(([l, v, s]) => (
                      <div key={l} className="min-w-0"><dt className="truncate text-xs text-slate-500">{l}</dt><dd className="font-bold tabular-nums text-slate-900">{v}{s && <span className="block text-xs font-medium text-slate-500">{s}</span>}</dd></div>
                    ))}
                  </dl>
                  <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    Custo no período: <b className="text-slate-700">{brl(r.cost)}</b>{r.touch ? <> · <b className="text-slate-700">{brl(r.perTouch)}</b> por atendimento</> : null}
                  </p>
                </Card>
              );
            })}
          </div>

          {t.ai.length > 0 && t.humans.length > 0 && (
            <div className="rounded-3xl bg-gradient-to-r from-violet-700 to-indigo-600 p-5 text-white shadow-md">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-white/85">Economia da IA {p.inl}</p>
                  <b className="block text-3xl font-extrabold tracking-tight">{brl(Math.max(0, t.aiSaved))}</b>
                  <p className="mt-1 text-sm text-white/85">
                    A IA atendeu {num(t.aiTouch)}{w(" pacientes, o trabalho de ")}{t.aiEquiv.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} {Math.round(t.aiEquiv * 10) > 10 ? "secretárias" : "secretária"}, e vendeu {brl(t.aiSold)}.
                  </p>
                </div>
                <div className="grid flex-none grid-cols-2 gap-2 text-sm">
                  <div className="rounded-2xl bg-white/15 px-3 py-2"><span className="block text-xs text-white/80">Atendimento da equipe</span><b>{brl(t.humanPerTouch)}</b></div>
                  <div className="rounded-2xl bg-white/15 px-3 py-2"><span className="block text-xs text-white/80">Atendimento da IA</span><b>{brl(t.aiTouch ? t.aiCost / t.aiTouch : 0)}</b></div>
                </div>
              </div>
              <p className="mt-3 text-xs text-white/75">
                Conta: {num(t.aiTouch)} atendimentos × {brl(t.humanPerTouch)} (salário e comissão da equipe por atendimento) − {brl(t.aiCost)} da IA no período.
              </p>
            </div>
          )}

          {t.orphan && <p className="px-1 text-xs text-slate-500">{num(t.orphan.offers)} ofertas e {num(t.orphan.fu)} follow-ups {p.inl} estão sem responsável marcado e não entram na conta de ninguém.</p>}
          {model.team.length > 0 && <p className="px-1 text-xs text-slate-500">{w("Atendimento: cada paciente atendida num dia, por oferta, follow-up ou horário marcado. Comissão sobre o valor das ofertas aceitas.")}</p>}
        </div>
      )}
    </Section>
  );
}

const KIND_OPTS: { k: SalesSeller["kind"]; label: string }[] = [{ k: "human", label: "Pessoa" }, { k: "ai", label: "IA" }];
const COLORS = ["#0ea5e9", "#f59e0b", "#7c3aed", "#10b981", "#e11d48", "#64748b"];
const blank = (i: number): SalesSeller => ({ id: "", name: "", kind: "human", role: "Secretária", commissionPct: 3, monthlyCost: 0, color: COLORS[i % COLORS.length], active: true });

export function TeamEditor({ team, onSave, onClose }: { team: SalesSeller[]; onSave: (s: SalesSeller) => Promise<string | null>; onClose: () => void }) {
  const [edit, setEdit] = useState<SalesSeller | null>(null);
  const [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const save = async (s: SalesSeller) => { setBusy(true); const e = await onSave(s); setBusy(false); if (e) setErr(e); else { setErr(null); setEdit(null); } };
  return (
    <Modal title="Equipe comercial" onClose={onClose}>
      {!edit ? (
        <>
          <p className="text-sm text-slate-500">Quem oferece procedimentos, faz follow-up e marca horários. A comissão é sobre as ofertas aceitas.</p>
          <ul className="mt-3 divide-y divide-slate-100">
            {team.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2.5">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: s.color }}>{s.kind === "ai" ? <Bot className="h-4 w-4" /> : initials(shortName(s.name))}</span>
                <div className="min-w-0 flex-1"><b className={`block truncate text-sm ${s.active ? "text-slate-900" : "text-slate-400 line-through"}`}>{s.name}</b><span className="block truncate text-xs text-slate-500">{s.role || "—"} · {s.commissionPct.toLocaleString("pt-BR")}% · {brl(s.monthlyCost)}/mês</span></div>
                <button type="button" onClick={() => setEdit(s)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50">Editar</button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setEdit(blank(team.length))} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"><Plus className="h-4 w-4" />Adicionar</button>
        </>
      ) : (
        <SellerForm s={edit} busy={busy} onCancel={() => { setEdit(null); setErr(null); }} onSave={save} />
      )}
      {err && <p className="mt-3 text-sm text-rose-700">{err}</p>}
    </Modal>
  );
}

function SellerForm({ s: init, busy, onSave, onCancel }: { s: SalesSeller; busy: boolean; onSave: (s: SalesSeller) => void; onCancel: () => void }) {
  const [s, set] = useState(init);
  const up = (p: Partial<SalesSeller>) => set((x) => ({ ...x, ...p }));
  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">Nome<input value={s.name} maxLength={60} onChange={(e) => up({ name: e.target.value })} className={inp} /></label>
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Tipo">
        {KIND_OPTS.map((o) => <button key={o.k} type="button" aria-pressed={s.kind === o.k} onClick={() => up({ kind: o.k, ...(o.k === "ai" ? { commissionPct: 0, role: s.role || "IA do WhatsApp" } : {}) })} className={`flex-1 rounded-lg py-1.5 text-sm font-semibold ${s.kind === o.k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}>{o.label}</button>)}
      </div>
      <label className="block text-sm font-medium text-slate-700">Função<input value={s.role} maxLength={60} onChange={(e) => up({ role: e.target.value })} className={inp} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium text-slate-700">Comissão (%)<input type="number" min={0} max={100} step={0.5} value={s.commissionPct} onChange={(e) => up({ commissionPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} className={inp} /></label>
        <label className="block text-sm font-medium text-slate-700">{s.kind === "ai" ? "Mensalidade (R$)" : "Salário (R$/mês)"}<input type="number" min={0} step={50} value={s.monthlyCost} onChange={(e) => up({ monthlyCost: Math.max(0, Number(e.target.value) || 0) })} className={inp} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Cor">
        {COLORS.map((c) => <button key={c} type="button" aria-label={`Cor ${c}`} aria-pressed={s.color === c} onClick={() => up({ color: c })} className={`h-8 w-8 rounded-full ring-offset-2 ${s.color === c ? "ring-2 ring-slate-900" : ""}`} style={{ background: c }} />)}
      </div>
      {s.id && (
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={!s.active} onChange={(e) => up({ active: !e.target.checked })} />Saiu da equipe (o histórico fica)</label>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Voltar</button>
        <button type="button" disabled={busy || !s.name.trim()} onClick={() => onSave({ ...s, name: s.name.trim(), role: s.role.trim() })} className="rounded-full bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50">Salvar</button>
      </div>
    </div>
  );
}

/* --------------------------------- médicos --------------------------------- */

export function proSummary(v: ProView) {
  const parts: string[] = [];
  if (v.topRev) parts.push(`${shortName(v.topRev.p.name)} vende mais`);
  if (v.topN) parts.push(`${shortName(v.topN.p.name)} atende mais`);
  if (v.topProfit && v.topProfit !== v.topRev) parts.push(`${shortName(v.topProfit.p.name)} tem o maior lucro`);
  return parts.join(" · ") || `${v.rows.length} profissionais`;
}

export function DoctorsPanel({ v, model, m, p, storageKey }: { v: ProView; model: Model; m: Metrics; p: Period; storageKey: string }) {
  const { w } = useSegText();
  if (!v.rows.length) return null;
  const colorOf = (id: string) => model.funnels.find((f) => f.professionalId === id)?.color ?? "#64748b";
  const hl: [string, string | null, string][] = [
    ["Quem mais vende", v.topRev && shortName(v.topRev.p.name), v.topRev ? brl(v.topRev.s.rev) : ""],
    ["Quem mais atende", v.topN && shortName(v.topN.p.name), v.topN ? `${num(v.topN.s.n)} atendimentos` : ""],
    ["Quem menos atende", v.lowN && shortName(v.lowN.p.name), v.lowN ? `${num(v.lowN.s.n)} atendimentos` : ""],
    ["Maior lucro com os funis", v.topProfit && shortName(v.topProfit.p.name), v.topProfit ? `${brl(v.topProfit.profit)} · ${brl(v.topProfit.ph)}/h` : ""],
  ];
  return (
    <Section id="medicos" storageKey={storageKey} title="Médicos" icon={<Stethoscope className="h-5 w-5" />} summary={`${p.lab}: ${proSummary(v)}`}>
      <div className="space-y-4">
        {v.rows.filter((r) => r.q).length >= 2 && (
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {hl.map(([l, who, s]) => who && (
              <div key={l} className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <span className="block text-xs text-slate-500">{l}</span>
                <b className="block truncate text-base text-slate-900">{who}</b>
                <span className="block truncate text-xs font-semibold text-teal-700">{s}</span>
              </div>
            ))}
          </div>
        )}
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          {v.rows.filter((r) => r.q).length >= 2 && (
            <Card>
              <b className="text-sm text-slate-900">Atende × vende</b>
              <p className="text-xs text-slate-500">Cada ponto é um médico. As linhas são a média da clínica {p.inl}.</p>
              <Scatter v={v} colorOf={colorOf} />
            </Card>
          )}
          <Card className="overflow-hidden !p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead><tr className="text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-4 py-3 font-medium">Médico</th><th className="px-2 py-3 text-right font-medium">Atendimentos</th><th className="px-2 py-3 text-right font-medium">Faturamento</th>
                  <th className="px-2 py-3 text-right font-medium">Lucro</th><th className="px-2 py-3 text-right font-medium">Lucro/h</th><th className="px-2 py-3 text-right font-medium">Por atend.</th><th className="px-4 py-3 text-right font-medium">Aceite</th>
                </tr></thead>
                <tbody>
                  {v.rows.map((r) => (
                    <tr key={r.p.id} className="border-t border-slate-100 align-top">
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: colorOf(r.p.id) }} /><b className="text-slate-900">{r.p.name}</b></span>
                        {r.funnels.length > 0 && <span className="block pl-[18px] text-xs text-slate-500">{r.funnels.map((f) => f.name).join(", ")}</span>}
                        {r.q && <span className={`ml-[18px] mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${QUAD_CLS[r.q]}`}>{QUAD_LABEL[r.q]}</span>}
                      </td>
                      <td className="px-2 py-3 text-right tabular-nums">{num(r.s.n)}<span className="block text-xs text-slate-500">{num(r.s.pts.size)}{w(" pacientes")}</span></td>
                      <td className="px-2 py-3 text-right font-semibold tabular-nums text-slate-900">{brl(r.s.rev)}</td>
                      <td className="px-2 py-3 text-right tabular-nums">{brl(r.profit)}</td>
                      <td className="px-2 py-3 text-right tabular-nums">{brl(r.ph)}</td>
                      <td className="px-2 py-3 text-right tabular-nums">{brl(r.ticket)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.s.offers ? pct(r.conv) : "—"}<span className="block text-xs text-slate-500">{num(r.s.acc)} de {num(r.s.offers)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              Atendimento: cada horário atendido (consulta, retorno, procedimento ou sessão). Faturamento e lucro vêm dos funis{m.planRev ? "; o plano mensal fica fora" : ""}. Lucro/h usa o tempo de cadeira dos procedimentos.
            </p>
          </Card>
        </div>
      </div>
    </Section>
  );
}

const QUAD_CLS: Record<string, string> = { mm: "bg-emerald-50 text-emerald-700", lm: "bg-sky-50 text-sky-700", ml: "bg-amber-50 text-amber-800", ll: "bg-slate-100 text-slate-600" };

function Scatter({ v, colorOf }: { v: ProView; colorOf: (id: string) => string }) {
  const pts = v.rows.filter((r) => r.q);
  const W = 420, H = 300, L = 14, R = 14, T = 14, B = 14;
  const mxN = Math.max(1, ...pts.map((r) => r.s.n)) * 1.15, mxR = Math.max(1, ...pts.map((r) => r.s.rev)) * 1.15;
  const x = (n: number) => L + (W - L - R) * (n / mxN), y = (r: number) => T + (H - T - B) * (1 - r / mxR);
  const ax = x(v.avgN), ay = y(v.avgRev);
  const corner = (t: string, cx: number, cy: number, anchor: "start" | "end") => <text x={cx} y={cy} textAnchor={anchor} fontSize={10.5} fill="#94a3b8" fontWeight={600}>{t}</text>;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto mt-3 h-auto w-full max-w-[460px]" role="img" aria-label="Atendimentos e faturamento por médico">
      <rect x={L} y={T} width={W - L - R} height={H - T - B} rx={12} fill="#f8fafc" />
      <line x1={ax} x2={ax} y1={T} y2={H - B} stroke="#cbd5e1" strokeDasharray="4 4" />
      <line x1={L} x2={W - R} y1={ay} y2={ay} stroke="#cbd5e1" strokeDasharray="4 4" />
      {corner("atende menos, vende mais", L + 8, T + 16, "start")}
      {corner("atende mais, vende mais", W - R - 8, T + 16, "end")}
      {corner("atende menos, vende menos", L + 8, H - B - 8, "start")}
      {corner("atende mais, vende menos", W - R - 8, H - B - 8, "end")}
      {pts.map((r) => {
        const cx = x(r.s.n), cy = y(r.s.rev), right = cx > W * 0.62;
        return (
          <g key={r.p.id}>
            <circle cx={cx} cy={cy} r={9} fill={colorOf(r.p.id)} stroke="#fff" strokeWidth={2.5} />
            <text x={right ? cx - 14 : cx + 14} y={cy + 4} textAnchor={right ? "end" : "start"} fontSize={12} fontWeight={700} fill="#0f172a">{shortName(r.p.name)}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------------------------------- base ---------------------------------- */

const inp = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-3"><b className="text-lg text-slate-900">{title}</b>
          <button type="button" onClick={onClose} aria-label="Fechar" className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
