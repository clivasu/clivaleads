"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { PLAN_COLOR, REASON_TIPS } from "@/lib/sales/config";
import { MONTHS, actionText, actions, brl, delta, metrics, monthOf, monthStart, num, pct, singleMessage, stepOf, vs, type Model } from "@/lib/sales/engine";
import { Legend, StackChart } from "./charts";
import { Bar, Ladder, PersonRow, Pill, ReasonRow } from "./dashboard";
import { useSegText } from "@/components/i18n/provider";

interface MonthOpt { mi: number; from: number; to: number; lab: string; long: string }

function monthOptions(model: Model): MonthOpt[] {
  const first = monthOf(model.firstDay), last = monthOf(model.today), out: MonthOpt[] = [];
  for (let mi = first; mi <= last; mi++) {
    const from = monthStart(mi), to = Math.min(monthStart(mi + 1), model.today + 1);
    const y = Math.floor(mi / 12), name = MONTHS[mi % 12];
    out.push({ mi, from, to, lab: `${name[0].toUpperCase()}${name.slice(1)} de ${y}${mi === last ? " (até hoje)" : ""}`, long: `${name} de ${y}` });
  }
  return out;
}

function Slide({ kick, title, children, cover }: { kick: React.ReactNode; title: React.ReactNode; children?: React.ReactNode; cover?: boolean }) {
  return (
    <section
      className={`flex min-h-[60vh] w-full flex-none snap-center flex-col gap-4 overflow-hidden rounded-[30px] p-6 md:p-10 xl:aspect-video xl:min-h-0 ${cover ? "justify-between bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-500 text-white" : "border border-slate-200 bg-white"}`}
    >
      <span className={`text-sm font-semibold ${cover ? "text-white/90" : "text-slate-500"}`}>{kick}</span>
      <h2 className={`max-w-[26ch] font-extrabold leading-[1.06] tracking-tight ${cover ? "text-4xl md:text-6xl" : "text-2xl text-slate-900 md:text-[40px]"}`}>{title}</h2>
      {children}
    </section>
  );
}

function Kpis({ items }: { items: [string, string, number | null][] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {items.map(([l, v, d]) => (
        <div key={l} className="rounded-2xl bg-slate-50 p-4">
          <span className="text-sm text-slate-500">{l}</span>
          <b className="block text-2xl font-extrabold text-slate-900 md:text-3xl">{v}</b>
          <Pill d={d} />
        </div>
      ))}
    </div>
  );
}

export function Deck({ model, orgName, demo }: { model: Model; orgName: string; demo: boolean }) {
  const { w } = useSegText();
  const opts = useMemo(() => monthOptions(model), [model]);
  const [mi, setMi] = useState(() => (opts[opts.length - 2] ?? opts[opts.length - 1])?.mi ?? monthOf(model.today));
  const [i, setI] = useState(0);
  const [copied, setCopied] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const mo = opts.find((o) => o.mi === mi) ?? opts[opts.length - 1];

  const m = useMemo(() => metrics(model, mo.from, mo.to), [model, mo.from, mo.to]);
  const pv = useMemo(() => (mi - 1 >= monthOf(model.firstDay) ? metrics(model, monthStart(mi - 1), monthStart(mi)) : null), [model, mi]);
  const prevName = MONTHS[(mi + 11) % 12], nextName = MONTHS[(mi + 1) % 12];
  const Fs = model.funnels.map((f) => ({ f, F: m.F[f.id] }));
  const rank = [...Fs].sort((a, b) => b.F.ph - a.F.ph), best = rank.find((x) => x.F.rev > 0);
  const mxp = Math.max(1, ...rank.map((x) => x.F.ph), model.plan.enabled ? m.planPh : 0);
  let ws: { proc: string; r: number } | null = null;
  for (const { f, F } of Fs) for (const s of F.steps) if (s.n >= 3 && (!ws || s.r < ws.r)) ws = { proc: stepOf(f, s.kind)?.procedure ?? "", r: s.r };
  const rs = Object.entries(m.reasons).sort((a, b) => b[1] - a[1]), nos = rs.reduce((a, x) => a + x[1], 0), mxr = rs[0]?.[1] ?? 1;
  const dR = pv ? delta(m.rev, pv.rev) : null;
  const acts = actions(model, m).map((a) => a.map((x) => (typeof x === "string" ? w(x) : { b: w(x.b) })));

  const slides = [
    <Slide key="c" cover kick={<span className="flex items-center gap-3"><Logo />{orgName} · Funil comercial Cliva</span>} title={`Resultado de ${mo.long}`}>
      <div className="grid gap-4 sm:grid-cols-3">
        {([["Faturamento", brl(m.rev)], ["Lucro", brl(m.profit)], [w("Pacientes atendidas"), num(m.pts)]] as const).map(([l, v]) => (
          <div key={l}><span className="text-sm text-white/85">{l}</span><b className="block text-3xl font-extrabold md:text-4xl">{v}</b></div>
        ))}
      </div>
      <span className="text-sm text-white/85">{demo ? "Dados de exemplo" : `Gerado em ${new Date().toLocaleDateString("pt-BR")}`}</span>
    </Slide>,
    <Slide key="n" kick="O mês em números" title={`Faturamento de ${brl(m.rev)}${vs(dR, `de ${prevName}`)}`}>
      <div className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Kpis items={[["Lucro", brl(m.profit), pv && delta(m.profit, pv.profit)], [w("Ticket por paciente"), brl(m.ticket), pv && delta(m.ticket, pv.ticket)], ["Lucro por hora", brl(m.ph), pv && delta(m.ph, pv.ph)], ["Voltaram", pct(m.retRate), pv && delta(m.retRate, pv.retRate)]]} />
        <div><Legend model={model} /><div className="mt-3"><StackChart model={model} m={m} height={240} /></div></div>
      </div>
    </Slide>,
    <Slide key="b" kick="Funil campeão" title={best ? `O ${best.f.name} rende ${brl(best.F.ph)} por hora de cadeira` : "Lucro por hora de cadeira"}>
      <div>
        {rank.map(({ f, F }) => <Bar key={f.id} label={f.name} sub={w(`lucro ${brl(F.profit)} · ${num(F.np)} pacientes`)} value={`${brl(F.ph)}/h`} pctW={(F.ph / mxp) * 100} color={f.color} />)}
        {model.plan.enabled && <Bar label={model.plan.name} sub={`${num(m.planActive)} assinantes · ${brl(m.mrr)} por mês`} value={`${brl(m.planPh)}/h`} pctW={(m.planPh / mxp) * 100} color={PLAN_COLOR} />}
      </div>
    </Slide>,
    <Slide key="g" kick="Gargalos" title={ws ? `A venda trava na oferta de ${ws.proc}: só ${pct(ws.r)} aceitaram` : "Onde a venda trava"}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{model.funnels.map((f) => <Ladder key={f.id} f={f} m={m} />)}</div>
    </Slide>,
    <Slide key="o" kick="Oportunidade" title={w(`${num(m.single.length)} pacientes compraram só um procedimento`)}>
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <div className="text-5xl font-extrabold tracking-tight text-teal-700 md:text-6xl">{brl(m.opp)}</div>
          <p className="mt-2 text-slate-600">entram se 1 em cada 4 aceitar a próxima oferta do funil dela. A Cliva já deixa a mensagem pronta com o nome de cada uma.</p>
        </div>
        <div>{m.single.slice(0, 5).map((L) => { const f = model.byId.get(L.f)!; return <PersonRow key={L.p} model={model} L={L} sub={`Só ${stepOf(f, "entry")?.procedure} · oferecer ${stepOf(f, "up")?.procedure}`} msg={singleMessage(model, L, mo.to)} />; })}</div>
      </div>
    </Slide>,
    <Slide key="r" kick="Retorno" title={w(`${pct(m.retRate)} das pacientes de ${MONTHS[mi % 12]} já tinham vindo antes`)}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([["Voltaram", num(m.ret)], ["Assinantes do plano", num(m.planActive)], ["Receita recorrente", brl(m.mrr)], ["Sumiram há 90 dias", num(m.gone.length)]] as const).map(([l, v]) => (
          <div key={l} className="rounded-2xl bg-slate-50 p-4"><span className="text-sm text-slate-500">{l}</span><b className="block text-2xl font-extrabold text-slate-900 md:text-3xl">{v}</b></div>
        ))}
      </div>
    </Slide>,
    <Slide key="m" kick="Por que disseram não" title={rs[0] ? `${rs[0][0]} foi o motivo mais comum` : "Motivos do não"}>
      <div>{rs.slice(0, 5).map(([k, v]) => <ReasonRow key={k} label={k} tip={REASON_TIPS[k] && w(REASON_TIPS[k])} n={v} w={(v / mxr) * 100} />)}</div>
      {nos > 0 && <p className="text-slate-600">Preço apareceu em {m.reasons["Preço"] ?? 0} de {nos} recusas.</p>}
      {!nos && <p className="text-slate-500">Nenhuma recusa marcada neste mês.</p>}
    </Slide>,
    <Slide key="p" kick="Próximo mês" title={`Plano para ${nextName}`}>
      <ol className="space-y-3">
        {acts.slice(0, 5).map((a, k) => (
          <li key={k} className="flex gap-3 text-base text-slate-700 md:text-lg">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-teal-600 font-bold text-white">{k + 1}</span>
            <span className="pt-0.5">{a.map((x, j) => (typeof x === "string" ? x : <b key={j} className="text-slate-900">{x.b}</b>))}</span>
          </li>
        ))}
      </ol>
    </Slide>,
  ];
  const n = slides.length;

  const go = useCallback((k: number) => {
    const el = ref.current; if (!el) return;
    const t = Math.max(0, Math.min(n - 1, k));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: t * (el.clientWidth + 24), behavior: reduce ? "auto" : "smooth" });
    setI(t);
  }, [n]);

  useEffect(() => {
    const el = ref.current; if (!el) return;
    const on = () => setI(Math.round(el.scrollLeft / (el.clientWidth + 24)));
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(i + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(i - 1); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [go, i]);

  const copy = async () => {
    const lines = [
      `Resultado de ${mo.long}${demo ? " (dados de exemplo)" : ""}`,
      w(`Faturamento: ${brl(m.rev)}. Lucro: ${brl(m.profit)}. Ticket por paciente: ${brl(m.ticket)}.`),
      ...(best ? [`Funil campeão: ${best.f.name}, ${brl(best.F.ph)} por hora de cadeira.`] : []),
      w(`${m.single.length} pacientes compraram só um procedimento: ${brl(m.opp)} em oportunidade.`),
      `Plano para ${nextName}:`,
      ...acts.map((a, k) => `${k + 1}. ${actionText(a)}`),
    ];
    try { await navigator.clipboard.writeText(lines.join("\n")); setCopied("Copiado"); } catch { setCopied("Não foi possível copiar"); }
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div>
      <div className="mx-auto mb-4 flex max-w-[1180px] flex-wrap items-end justify-between gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-600">
          Mês da apresentação
          <select value={mi} onChange={(e) => { setMi(Number(e.target.value)); go(0); }} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900">
            {opts.map((o) => <option key={o.mi} value={o.mi}>{o.lab}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go(i - 1)} aria-label="Slide anterior" className="rounded-xl border border-slate-200 bg-white p-2 hover:bg-slate-50"><ChevronLeft className="h-5 w-5" /></button>
          <output className="min-w-16 text-center text-sm tabular-nums text-slate-600">{i + 1} de {n}</output>
          <button type="button" onClick={() => go(i + 1)} aria-label="Próximo slide" className="rounded-xl border border-slate-200 bg-white p-2 hover:bg-slate-50"><ChevronRight className="h-5 w-5" /></button>
          <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"><Copy className="h-4 w-4" />{copied ?? "Copiar resumo"}</button>
        </div>
      </div>
      <div ref={ref} tabIndex={0} aria-label="Slides" className="mx-auto flex max-w-[1180px] snap-x snap-mandatory gap-6 overflow-x-auto pb-2 outline-none">{slides}</div>
      <div className="mt-3 flex justify-center gap-2">
        {slides.map((_, k) => <button key={k} type="button" onClick={() => go(k)} aria-label={`Slide ${k + 1}`} aria-current={k === i} className={`h-2.5 rounded-full transition-all ${k === i ? "w-6 bg-teal-600" : "w-2.5 bg-slate-300"}`} />)}
      </div>
      <p className="mt-2 text-center text-xs text-slate-500">Use as setas do teclado para passar os slides.{demo ? " Dados de exemplo." : ""}</p>
    </div>
  );
}

function Logo() {
  return (
    <svg width="40" height="40" viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="10" fill="#fff" fillOpacity=".18" />
      <path d="M24 11.5A9 9 0 1 0 25 22" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="17.5" cy="17" r="2.6" fill="#a7f3d0" />
    </svg>
  );
}
