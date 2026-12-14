"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, CalendarClock, ChevronDown, Plus, X } from "lucide-react";
import { useI18n } from "@/components/i18n/provider";
import { REASON_KEY } from "@/lib/i18n/app/eco-focus";
import { fmt } from "@/lib/i18n/config";
import { initials } from "@/lib/sales/config";
import { DAY, brl, stepOf, type Ev, type Metrics, type Model, type Period, type PeriodKey } from "@/lib/sales/engine";
import { AiChatLink, useConvByPerson } from "./ai-chat";
import { OUTCOMES, journeys, matchesOf, procOf, type Journey, type Outcome } from "@/lib/sales/focus";
import type { OfferKind, RuleKey, SalesFunnel } from "@/lib/sales/types";

// Foco: um ou mais funis em tela cheia, campo por campo, com o percurso de
// cada paciente. Segue o período escolhido no quadro.

const PERIOD_KEYS: PeriodKey[] = ["hoje", "semana", "mes", "ano"];
const OUT_STYLE: Record<Outcome, string> = {
  more: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ret: "bg-sky-50 text-sky-700 ring-sky-200",
  entry: "bg-slate-100 text-slate-700 ring-slate-200",
  no: "bg-rose-50 text-rose-700 ring-rose-200",
  touch: "bg-amber-50 text-amber-700 ring-amber-200",
};
const RULES: RuleKey[] = ["posfu", "reheat", "ret", "bridge", "plan", "indic", "resgate", "falta"];
const short = (name: string) => name.replace(/^Funil\s+/i, "");

function useFx() {
  const { t, tag } = useI18n();
  const T = t.ecoFocus;
  const nf = (v: number) => Math.round(v || 0).toLocaleString(tag);
  const pl = (arr: string[], n: number) => fmt(arr[n === 1 ? 0 : 1], { n: nf(n) });
  const day = (d: number) => new Date(d * DAY).toLocaleDateString(tag, { day: "numeric", month: "short", timeZone: "UTC" });
  return { T, nf, pl, day };
}

export function FunnelFocus({ model, m, p, pk, onPeriod, ids, onIds, onClose }: {
  model: Model;
  m: Metrics;
  p: Period;
  pk: PeriodKey;
  onPeriod: (k: PeriodKey) => void;
  ids: string[];
  onIds: (ids: string[]) => void;
  onClose: () => void;
}) {
  const { T } = useFx();
  const shown = ids.filter((id) => model.byId.has(id));
  const [warn, setWarn] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", k);
    return () => { document.body.style.overflow = prev; removeEventListener("keydown", k); };
  }, [onClose]);

  const toggle = (id: string) => {
    if (shown.includes(id)) {
      if (shown.length === 1) { setWarn(true); setTimeout(() => setWarn(false), 2200); return; }
      onIds(shown.filter((x) => x !== id));
    } else onIds([...shown, id]);
  };
  const add = (id: string) => { if (!shown.includes(id)) onIds([...shown, id]); };
  const multi = shown.length > 1;
  const chip = "rounded-full px-3 py-1.5 text-sm font-medium";

  return createPortal(
    <div className="fixed inset-0 z-[65] flex flex-col bg-slate-50" role="dialog" aria-modal="true" aria-label={T.aria}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5" role="group" aria-label={T.pick}>
          {model.funnels.map((f) => {
            const on = shown.includes(f.id);
            return (
              <button key={f.id} type="button" aria-pressed={on} onClick={() => toggle(f.id)}
                className={`${chip} inline-flex items-center gap-1.5 ring-1 transition ${on ? "text-white" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}
                style={on ? { background: f.color, boxShadow: `0 0 0 1px ${f.color}` } : undefined}>
                {!on && <span className="h-2 w-2 rounded-full" style={{ background: f.color }} />}
                {short(f.name)}
              </button>
            );
          })}
          <span className="ml-1 hidden text-xs text-slate-500 lg:inline" role="status">{warn ? T.keepOne : T.pickHint}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={T.periodAria}>
          {PERIOD_KEYS.map((k) => (
            <button key={k} type="button" aria-pressed={pk === k} onClick={() => onPeriod(k)}
              className={`${chip} ${pk === k ? "bg-teal-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}>{T.periods[k]}</button>
          ))}
          {pk === "custom" && <span className={`${chip} bg-teal-600 text-white`}>{T.periods.custom}</span>}
        </div>
        <button type="button" onClick={onClose} aria-label={T.close} title={T.close}
          className="flex h-10 w-10 flex-none items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
      </header>
      {warn && <p className="bg-amber-50 px-6 py-1.5 text-xs text-amber-800 lg:hidden" role="status">{T.keepOne}</p>}

      <div className={multi ? "flex min-h-0 flex-1 gap-4 overflow-x-auto p-4 sm:p-6" : "min-h-0 flex-1 overflow-y-auto p-4 sm:p-6"}>
        {shown.map((id) => (
          <section key={id} className={multi ? "flex min-w-[min(88vw,400px)] flex-1 flex-col overflow-y-auto rounded-3xl" : "mx-auto max-w-6xl"}>
            <Column f={model.byId.get(id)!} model={model} m={m} p={p} compact={multi} shown={shown} onAdd={add}
              onRemove={multi ? () => toggle(id) : undefined} />
          </section>
        ))}
      </div>
    </div>,
    document.body,
  );
}

function Column({ f, model, m, p, compact, shown, onAdd, onRemove }: {
  f: SalesFunnel; model: Model; m: Metrics; p: Period; compact: boolean; shown: string[];
  onAdd: (id: string) => void; onRemove?: () => void;
}) {
  const { T, nf, pl } = useFx();
  const F = m.F[f.id];
  const node = (k: string) => m.node[`${f.id}:${k}`] ?? { n: 0, a: 0, v: 0, ser: [], rec: [], rs: {} };
  const dr = f.professionalId ? model.pros.find((x) => x.id === f.professionalId) : undefined;
  const entry = stepOf(f, "entry");
  const kinds = (["up", "ds1", "ds2"] as OfferKind[]).filter((k) => stepOf(f, k));
  const offers = kinds.reduce((a, k) => a + node(k).n, 0), acc = kinds.reduce((a, k) => a + node(k).a, 0);
  const matches = useMemo(() => matchesOf(model, m, f.id), [model, m, f.id]);
  const card = "rounded-3xl border border-slate-200 bg-white p-4 sm:p-5";

  const kpis: [string, string][] = [
    [T.kpi.rev, brl(F.rev)],
    [T.kpi.profit, brl(F.profit)],
    [T.kpi.ph, brl(F.ph)],
    [T.kpi.pts, nf(F.np)],
    [T.kpi.ent, nf(node("entry").n)],
    [T.kpi.ret, nf(node("ret").n)],
    [T.kpi.acc, `${nf(acc)}/${nf(offers)}`],
    [T.kpi.ticket, brl(F.ticket)],
  ];

  // campos do caminho, na ordem em que a paciente anda
  const srcs = Object.entries(m.node).filter(([k]) => k.startsWith(`${f.id}:src:`)).map(([k, x]) => ({ s: k.slice(f.id.length + 5), n: x.n })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const srcN = srcs.reduce((a, x) => a + x.n, 0);
  const rs = Object.entries(node("reason").rs).sort((a, b) => b[1] - a[1]);
  const reasonName = (r: string) => (REASON_KEY[r] ? T.reasons[REASON_KEY[r]] : r);
  let fuN = 0, fuA = 0;
  for (const r of RULES) { const x = m.node[`${f.id}:${r}`]; if (x) { fuN += x.n; fuA += x.a; } }
  const to = f.bridgeTo ? model.byId.get(f.bridgeTo) : undefined;
  const fields: { k: string; label: string; big: string; cap: string; sub?: string; tone?: string }[] = [
    { k: "src", label: T.path.src, big: nf(srcN), cap: pl(T.path.srcCap, srcN), sub: srcs.slice(0, 3).map((x) => `${x.s} ${nf(x.n)}`).join(" · ") },
    { k: "entry", label: T.path.entry, big: nf(node("entry").n), cap: pl(T.path.entryCap, node("entry").n), sub: entry?.procedure },
    ...kinds.map((k) => ({ k, label: T.path[k], big: nf(node(k).a), cap: fmt(T.path.offerCap, { a: nf(node(k).a), n: nf(node(k).n) }), sub: stepOf(f, k)?.procedure, tone: "emerald" })),
    { k: "reason", label: T.path.reason, big: nf(node("reason").n), cap: pl(T.path.reasonCap, node("reason").n), sub: rs.slice(0, 2).map(([r, n]) => `${reasonName(r)} ${nf(n)}`).join(" · "), tone: "rose" },
    { k: "fu", label: T.path.fu, big: nf(fuN), cap: fmt(T.path.fuCap, { a: nf(fuA), n: nf(fuN) }), tone: "amber" },
    { k: "ret", label: T.path.ret, big: nf(node("ret").n), cap: pl(T.path.retCap, node("ret").n), tone: "sky" },
    ...(to ? [{ k: "bridge", label: T.path.bridge, big: nf(node("bridge").n), cap: fmt(T.path.bridgeCap, { name: short(to.name) }) }] : []),
    ...(model.plan.enabled ? [{ k: "plan", label: T.path.plan, big: nf(m.pjf[f.id] ?? 0), cap: pl(T.path.planCap, m.pjf[f.id] ?? 0), sub: model.plan.name }] : []),
  ];
  const toneText: Record<string, string> = { emerald: "text-emerald-700", rose: "text-rose-700", amber: "text-amber-700", sky: "text-sky-700" };

  return (
    <div className="space-y-4">
      <div className={`${card} relative overflow-hidden`}>
        <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: f.color }} aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className={`font-semibold leading-tight tracking-tight ${compact ? "text-xl" : "text-2xl sm:text-3xl"}`} style={{ color: f.color }}>{f.name}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {dr && <>{fmt(T.doctor, { name: dr.name })} · </>}
              {entry && fmt(T.entryDoor, { proc: entry.procedure })}
            </p>
          </div>
          {onRemove && (
            <button type="button" onClick={onRemove} aria-label={fmt(T.remove, { name: short(f.name) })} title={fmt(T.remove, { name: short(f.name) })}
              className="flex h-9 w-9 flex-none items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
          )}
        </div>
        {matches.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">
            <span className="text-slate-500">{T.matches}</span>
            {matches.map(({ id, n }) => {
              const g = model.byId.get(id)!, on = shown.includes(id);
              return (
                <button key={id} type="button" disabled={on} onClick={() => onAdd(id)} title={n ? pl(T.matchHint, n) : T.sideBySide}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60">
                  <span className="h-2 w-2 rounded-full" style={{ background: g.color }} />{short(g.name)}
                  {n > 0 && <span className="text-xs text-slate-500">· {nf(n)}</span>}
                  {!on && <Plus className="h-3.5 w-3.5 text-slate-400" aria-label={T.sideBySide} />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className={`grid gap-2 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
        {kpis.map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <span className="block text-xs text-slate-500">{k}</span>
            <b className="text-xl tabular-nums text-slate-900">{v}</b>
          </div>
        ))}
      </div>

      <div className={card}>
        <h3 className="text-sm font-semibold text-slate-900">{T.path.title}</h3>
        <ol className={`mt-3 grid gap-2 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"}`}>
          {fields.map((x, i) => (
            <li key={x.k} className="relative rounded-2xl bg-slate-50 px-3.5 py-3">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{x.label}</span>
              <b className={`mt-0.5 block text-2xl tabular-nums ${x.tone ? toneText[x.tone] : "text-slate-900"}`}>{x.big}</b>
              <span className="block text-xs text-slate-600">{x.cap}</span>
              {x.sub && <span className="mt-1 block truncate text-xs text-slate-400" title={x.sub}>{x.sub}</span>}
              {!compact && i < fields.length - 1 && <ArrowRight className="absolute -right-2.5 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-slate-300 lg:block" aria-hidden="true" />}
            </li>
          ))}
        </ol>
      </div>

      <Chart color={f.color} ser={F.ser} lab={m.B.lab} />

      <Journeys model={model} f={f} p={p} compact={compact} />
    </div>
  );
}

function Chart({ color, ser, lab }: { color: string; ser: number[]; lab: string[] }) {
  const { T } = useFx();
  const mx = Math.max(0, ...ser);
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-slate-900">{T.chart.title}</h3>
      {mx <= 0 ? <p className="mt-2 text-sm text-slate-500">{T.chart.empty}</p> : (
        <>
          <div className="mt-3 flex h-28 items-end gap-[3px]" role="img" aria-label={T.chart.title}>
            {ser.map((v, i) => (
              <div key={i} className="group relative flex-1 rounded-t" style={{ height: `${Math.max(2, (v / mx) * 100)}%`, background: v ? color : "#e2e8f0", opacity: v ? 0.85 : 1 }} title={`${lab[i]}: ${brl(v)}`} />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-slate-400"><span>{lab[0]}</span><span>{lab[lab.length - 1]}</span></div>
        </>
      )}
    </div>
  );
}

function Journeys({ model, f, p, compact }: { model: Model; f: SalesFunnel; p: Period; compact: boolean }) {
  const { T, nf } = useFx();
  const list = useMemo(() => journeys(model, f.id, p.from, p.to), [model, f.id, p.from, p.to]);
  const [only, setOnly] = useState<Outcome | null>(null);
  const [all, setAll] = useState(false);
  const count = (o: Outcome) => list.filter((j) => j.outcome === o).length;
  const rows = only ? list.filter((j) => j.outcome === only) : list;
  const LIMIT = compact ? 8 : 16;
  const vis = all ? rows : rows.slice(0, LIMIT);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-slate-900">{T.journeys.title}</h3>
      <p className="mt-0.5 text-xs text-slate-500">{T.journeys.sub}</p>
      {list.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={T.journeys.filterAria}>
          <button type="button" aria-pressed={!only} onClick={() => setOnly(null)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${!only ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200"}`}>{T.journeys.all} {nf(list.length)}</button>
          {OUTCOMES.map((o) => count(o) > 0 && (
            <button key={o} type="button" aria-pressed={only === o} onClick={() => setOnly(only === o ? null : o)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${OUT_STYLE[o]} ${only === o ? "ring-2" : ""}`}>{T.journeys.outcomes[o]} {nf(count(o))}</button>
          ))}
        </div>
      )}
      {!list.length ? <p className="mt-3 text-sm text-slate-500">{T.journeys.empty}</p>
        : !rows.length ? <p className="mt-3 text-sm text-slate-500">{T.journeys.emptyFilter}</p> : (
          <ul className="mt-3 space-y-2">
            {vis.map((j) => <Person key={j.p} j={j} model={model} p={p} f={f} />)}
          </ul>
        )}
      {rows.length > LIMIT && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 text-sm font-semibold text-teal-700 hover:underline">
          {all ? T.journeys.showLess : fmt(T.journeys.showAll, { n: nf(rows.length) })}
        </button>
      )}
    </div>
  );
}

function Person({ j, model, p, f }: { j: Journey; model: Model; p: Period; f: SalesFunnel }) {
  const { T, pl, day } = useFx();
  const [open, setOpen] = useState(false);
  const [past, setPast] = useState(false);
  const name = j.name || T.ev.patient;
  const evs = past ? j.ev : j.ev.filter((e) => e.d >= p.from);
  const conv = useConvByPerson(model).get(j.p);
  return (
    <li className="rounded-2xl ring-1 ring-slate-200">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={fmt(T.journeys.open, { name })}
        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-slate-50">
        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: f.color }}>{initials(name)}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <b className="truncate text-sm text-slate-900">{name}</b>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${OUT_STYLE[j.outcome]}`}>{T.journeys.outcomes[j.outcome]}</span>
          </span>
          <span className="mt-0.5 block truncate text-xs text-slate-500">
            {j.bought.length ? fmt(T.journeys.bought, { list: j.bought.join(", ") }) : fmt(T.journeys.spent, { v: brl(j.spent) })}
          </span>
        </span>
        <span className={`hidden flex-none items-center gap-1 text-xs sm:flex ${j.next != null ? "text-teal-700" : "text-slate-400"}`}>
          <CalendarClock className="h-3.5 w-3.5" />{j.next != null ? fmt(T.journeys.next, { date: day(j.next) }) : T.journeys.noNext}
        </span>
        <ChevronDown className={`h-4 w-4 flex-none text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-slate-100 px-3 pb-3 pt-2">
          {conv && <div className="mb-2 flex"><AiChatLink conv={conv} /></div>}
          <p className={`mb-2 text-xs sm:hidden ${j.next != null ? "text-teal-700" : "text-slate-400"}`}>{j.next != null ? fmt(T.journeys.next, { date: day(j.next) }) : T.journeys.noNext}</p>
          {j.before > 0 && (
            <button type="button" onClick={() => setPast((v) => !v)} className="mb-2 text-xs font-semibold text-teal-700 hover:underline">
              {past ? T.journeys.showLess : pl(T.journeys.before, j.before)}
            </button>
          )}
          <ol className="relative space-y-1.5 border-l border-slate-200 pl-4">
            {evs.map((e, i) => {
              const old = e.d < p.from, c = model.byId.get(e.f)?.color ?? "#94a3b8";
              return (
                <li key={i} className={`relative text-sm ${old ? "text-slate-400" : "text-slate-700"}`}>
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ background: c, opacity: old ? 0.5 : 1 }} />
                  <span className="mr-2 inline-block min-w-[3.5rem] text-xs tabular-nums text-slate-400">{day(e.d)}</span>
                  <EvLabel e={e} model={model} />
                  {e.v > 0 && e.k !== "plan" && <span className="ml-1.5 text-xs text-slate-400">{brl(e.v)}</span>}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </li>
  );
}

function EvLabel({ e, model }: { e: Ev; model: Model }) {
  const { T } = useFx();
  const proc = procOf(model, e);
  const step = (n: string) => (n === "up" || n === "ds1" || n === "ds2" ? T.path[n] : "");
  const rule = (n: string) => (RULES.includes(n as RuleKey) ? T.rules[n as RuleKey] : n);
  switch (e.k) {
    case "entry": return <>{fmt(T.ev.entry, { proc })}</>;
    case "return": return <>{fmt(T.ev.return, { proc })}</>;
    case "direct": return <b className="font-semibold text-emerald-700">{fmt(T.ev.direct, { step: step(e.n), proc })}</b>;
    case "visit": return <>{T.ev.visit}</>;
    case "offer": return e.a
      ? <b className="font-semibold text-emerald-700">{fmt(T.ev.offerYes, { step: step(e.n), proc })}{e.via === "followup" ? `, ${T.ev.viaFu}` : ""}</b>
      : <span className="text-rose-700">{fmt(T.ev.offerNo, { step: step(e.n), proc })}</span>;
    case "reason": return <>{fmt(T.ev.reason, { r: e.r && REASON_KEY[e.r] ? T.reasons[REASON_KEY[e.r]] : e.r ?? "" })}</>;
    case "fu": return <>{fmt(e.a ? T.ev.fuBack : T.ev.fu, { rule: rule(e.n) })}</>;
    case "bridge": return <>{fmt(T.ev.bridge, { name: short(model.byId.get(e.to ?? "")?.name ?? "") })}</>;
    case "planjoin": return <b className="font-semibold text-emerald-700">{fmt(T.ev.planjoin, { plan: model.plan.name })}</b>;
    case "planend": return <>{fmt(T.ev.planend, { plan: model.plan.name })}</>;
    default: return null;
  }
}
