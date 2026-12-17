"use client";

import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronUp, MessageCircle } from "lucide-react";
import { BRIDGE_SOURCE, NO_SOURCE, PLAN_COLOR, REASON_TIPS, RULE_META, STEP_LABEL, fillMsg, firstName, initials } from "@/lib/sales/config";
import { actions, brl, cohort, delta, kbrl, vs, mLab, num, pct, singleMessage, stepOf, type Life, type Metrics, type Model, type Period } from "@/lib/sales/engine";
import type { GoalView } from "@/lib/sales/insights";
import type { SalesFunnel } from "@/lib/sales/types";
import { Spark } from "./cards";
import { Legend, Sankey, StackChart } from "./charts";
import { waLink } from "./inspector";
import { useSegText } from "@/components/i18n/provider";

export function Pill({ d, light }: { d: number | null | undefined; light?: boolean }) {
  if (d == null || !Number.isFinite(d)) return null;
  const up = d >= 0, I = up ? ArrowUpRight : ArrowDownRight;
  const cls = light ? "bg-white/90 " + (up ? "text-emerald-700" : "text-rose-700") : up ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700";
  return <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${cls}`}><I className="h-3.5 w-3.5" />{Math.abs(Math.round(d * 100))}%</span>;
}

export function Box({ title, sub, children, className = "" }: { title: React.ReactNode; sub?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-5 md:p-6 ${className}`}>
      <h2 className="text-lg font-bold tracking-tight text-slate-900 md:text-xl">{title}</h2>
      {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Bar({ label, sub, value, pctW, color }: { label: string; sub?: string; value: string; pctW: number; color: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_max-content] items-center gap-x-4 gap-y-1 border-b border-slate-100 py-3 last:border-0 md:grid-cols-[minmax(0,180px)_minmax(0,1fr)_max-content]">
      <span className="min-w-0"><b className="block text-sm text-slate-900">{label}</b>{sub && <small className="text-xs text-slate-500">{sub}</small>}</span>
      <div className="col-span-2 h-3.5 overflow-hidden rounded-full bg-slate-100 md:col-span-1 max-md:order-last"><i className="block h-full rounded-full" style={{ width: `${Math.max(2, pctW)}%`, background: color }} /></div>
      <b className="text-right text-sm tabular-nums text-slate-900">{value}</b>
    </div>
  );
}

export function ReasonRow({ label, tip, n, w }: { label: string; tip?: string; n: number; w: number }) {
  return (
    <div className="border-b border-slate-100 py-3 last:border-0">
      <div className="flex items-baseline justify-between gap-3"><b className="text-sm text-slate-900">{label}</b><b className="text-sm tabular-nums text-slate-900">{n}</b></div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100"><i className="block h-full rounded-full bg-rose-600" style={{ width: `${Math.max(2, w)}%` }} /></div>
      {tip && <p className="mt-1 text-xs text-slate-500">Resposta: {tip}.</p>}
    </div>
  );
}

export function PersonRow({ model, L, sub, msg }: { model: Model; L: Life; sub: string; msg: string }) {
  const who = model.people.get(L.p); if (!who) return null;
  const c = model.byId.get(L.f)?.color ?? "#64748b";
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 py-2.5 last:border-0">
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: c }}>{initials(who.name)}</span>
      <div className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{who.name}</b><span className="block truncate text-xs text-slate-500">{sub}</span></div>
      <a href={waLink(who.phone, msg)} target="_blank" rel="noreferrer" className="flex flex-none items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</a>
    </div>
  );
}

export function Ladder({ f, m }: { f: SalesFunnel; m: Metrics }) {
  const F = m.F[f.id], hs = F.steps.find((s) => s.kind === F.hot);
  const base = Math.max(1, F.ent, ...F.steps.map((s) => s.n));
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="font-bold" style={{ color: f.color }}>{f.name}</h3>
      <div className="mt-3 flex justify-between text-sm"><span className="text-slate-600">Entrada · {stepOf(f, "entry")?.procedure}</span><b className="text-slate-900">{num(F.ent)}</b></div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100"><i className="block h-full rounded-full" style={{ width: `${(F.ent / base) * 100}%`, background: f.color }} /></div>
      {F.steps.map((s) => {
        const hot = F.hot === s.kind && s.n > 0;
        return (
          <div key={s.kind} className="mt-3">
            <div className={`flex justify-between gap-2 text-sm ${hot ? "font-bold text-orange-700" : "text-slate-600"}`}><span className="min-w-0 truncate">{STEP_LABEL[s.kind]} · {stepOf(f, s.kind)?.procedure}</span><b className={`flex-none whitespace-nowrap ${hot ? "" : "text-slate-900"}`}>{num(s.a)} de {num(s.n)} · {pct(s.r)}</b></div>
            <div className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-slate-100">
              <i className="block h-full" style={{ width: `${(s.a / base) * 100}%`, background: hot ? "#c2410c" : f.color }} />
              <i className="block h-full opacity-25" style={{ width: `${((s.n - s.a) / base) * 100}%`, background: f.color }} />
            </div>
          </div>
        );
      })}
      <div className="mt-3 flex justify-between text-sm"><span className="text-slate-600">Recusaram tudo</span><b className="text-slate-900">{num(F.nos)}</b></div>
      <p className="mt-2 text-xs text-slate-500">{hs && hs.n ? `Gargalo: ${STEP_LABEL[hs.kind].toLowerCase()}, com ${pct(hs.r)} de aceite.` : "Sem ofertas marcadas no período."}</p>
    </div>
  );
}

type Kpi = [string, string, number | null, number[] | null, string];
function kpis(model: Model, m: Metrics, pv: Metrics | null, w: (t: string) => string): Kpi[] {
  const tser = m.ser.rev.map((v, i) => (m.ser.pts[i] ? v / m.ser.pts[i] : 0));
  const pser = m.ser.profit.map((v, i) => (m.ser.min[i] ? v / (m.ser.min[i] / 60) : 0));
  return [
    ["Faturamento", brl(m.rev), pv && delta(m.rev, pv.rev), m.ser.rev, w(`${num(m.newp)} pacientes novas`)],
    ["Lucro", brl(m.profit), pv && delta(m.profit, pv.profit), m.ser.profit, `margem de ${pct(m.rev ? m.profit / m.rev : 0)}`],
    [w("Ticket médio por paciente"), brl(m.ticket), pv && delta(m.ticket, pv.ticket), tser, w(`${num(m.pts)} pacientes atendidas`)],
    ["Lucro por hora de cadeira", brl(m.ph), pv && delta(m.ph, pv.ph), pser, `${num(m.min / 60)} horas atendidas`],
    [w("Pacientes que voltaram"), pct(m.retRate), pv && delta(m.retRate, pv.retRate), null, `${num(m.ret)} de ${num(m.pts)}`],
    [model.plan.name, brl(m.mrr), pv && delta(m.mrr, pv.mrr), null, `${num(m.planActive)} assinantes, por mês`],
  ];
}

// Painel em cima do quadro: frase do período e os 6 números principais.
// Minimizado, vira uma faixa com o faturamento do período e a meta.
export function DashboardStrip({ model, m, pv, p, compact, goal, min, onMin }: {
  model: Model; m: Metrics; pv: Metrics | null; p: Period; compact?: boolean; goal?: GoalView | null; min?: boolean; onMin?: (v: boolean) => void;
}) {
  const { w } = useSegText();
  const sm = compact ? "max-md:hidden" : ""; // na tela cheia do celular, só os números
  const best = model.funnels.map((f) => ({ f, F: m.F[f.id] })).sort((a, b) => b.F.ph - a.F.ph).find((x) => x.F.rev > 0);
  const toggle = onMin && (
    <button type="button" onClick={() => onMin(!min)} aria-expanded={!min} aria-label={min ? "Mostrar painel" : "Minimizar painel"} title={min ? "Mostrar painel" : "Minimizar painel"}
      className="flex h-8 flex-none items-center gap-1 rounded-lg border-2 border-[var(--shell-line,#e2e5ea)] bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-[var(--shell-bg,#f5f6f7)]">
      {min ? <><span className="hidden sm:inline">Mostrar</span><ChevronDown className="h-4 w-4" /></> : <><span className="hidden sm:inline">Minimizar</span><ChevronUp className="h-4 w-4" /></>}
    </button>
  );
  if (min) {
    return (
      <section className="flex flex-none items-center gap-3 rounded-2xl border border-[var(--shell-line,#e2e5ea)] bg-white px-4 py-2 text-slate-900">
        <span aria-hidden className="h-6 w-1 flex-none rounded-full bg-emerald-600" />
        <p className="min-w-0 flex-1 truncate text-sm">
          <b className="font-extrabold">{brl(m.rev)}</b> <span className="text-slate-500">{p.inl}</span>
          <span className="ml-1.5 hidden align-middle sm:inline"><Pill d={pv ? delta(m.rev, pv.rev) : null} /></span>
          {goal && <span className="text-slate-500"> · <b className="text-slate-900">{pct(goal.progress)}</b> da meta de {kbrl(goal.target)} em {mLab(goal.targetMi)}</span>}
        </p>
        {goal && <span className="hidden h-2 w-28 flex-none overflow-hidden rounded-full bg-slate-100 md:block"><i className="block h-full rounded-full bg-emerald-600" style={{ width: `${Math.min(100, goal.progress * 100)}%` }} /></span>}
        {toggle}
      </section>
    );
  }
  return (
    <section className={`flex-none rounded-2xl border border-[var(--shell-line,#e2e5ea)] bg-white ${compact ? "p-2 md:px-5 md:py-4" : "px-5 py-4"} text-slate-900`}>
      <div className="flex items-start gap-3">
        <span aria-hidden className={`mt-0.5 h-5 w-1 flex-none rounded-full bg-emerald-600 ${sm}`} />
        <p className={`min-w-0 flex-1 text-sm text-slate-500 md:text-base ${sm}`}>
          <b className="font-extrabold text-slate-900">{brl(m.rev)} de faturamento {p.inl}{vs(pv ? delta(m.rev, pv.rev) : null, p.cmp)}</b>
          {goal ? <span className="hidden md:inline">. {pct(goal.progress)} da meta de {kbrl(goal.target)} por mês em {mLab(goal.targetMi)}</span> : null}
          {best ? <span className="hidden lg:inline">. O {best.f.name} lidera em lucro por hora, com {brl(best.F.ph)}</span> : null}
          {m.single.length && !goal ? <span className="hidden xl:inline">. {brl(m.opp)} parados em quem comprou um procedimento só</span> : null}.
        </p>
        {toggle && <span className={sm}>{toggle}</span>}
      </div>
      <div className={`grid gap-2 sm:grid-cols-3 xl:grid-cols-6 ${compact ? "grid-cols-3 md:mt-3" : "mt-3 grid-cols-2"}`}>
        {kpis(model, m, pv, w).map(([l, v, d, sr, sub]) => (
          <div key={l} className={`min-w-0 rounded-xl border border-[var(--shell-line,#e2e5ea)] bg-white ${compact ? "px-2 py-1.5 md:px-3 md:py-2.5" : "px-3 py-2.5"}`}>
            <div className="flex items-center justify-between gap-1.5"><span className="truncate text-xs font-medium text-slate-500">{l}</span><span className={sm}><Pill d={d} /></span></div>
            <b className={`block whitespace-nowrap font-extrabold text-slate-900 ${compact ? "text-sm md:text-lg" : "text-lg"} leading-tight tracking-tight xl:text-xl`}>{v}</b>
            <div className={sm}>{sr ? <Spark data={sr} w={120} h={18} color="#059669" /> : <span className="block h-[18px]" />}</div>
            <span className={`block truncate text-xs text-slate-400 ${sm}`}>{sub}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

// Resto do painel, abaixo do quadro.
export function Dashboard({ model, m, p }: { model: Model; m: Metrics; p: Period }) {
  const { w } = useSegText();
  const Fs = model.funnels.map((f) => ({ f, F: m.F[f.id] }));
  const phRows = Fs.map(({ f, F }) => ({ k: f.id, c: f.color, name: f.name, ph: F.ph, sub: `lucro ${brl(F.profit)} · ticket ${brl(F.ticket)}` }))
    .concat(model.plan.enabled ? [{ k: "plan", c: PLAN_COLOR, name: model.plan.name, ph: m.planPh, sub: `lucro ${brl(m.planRev - m.planC)} · ${num(m.planActive)} assinantes` }] : [])
    .sort((a, b) => b.ph - a.ph);
  const mxp = Math.max(1, ...phRows.map((r) => r.ph));
  const moved = Object.values(m.br).reduce((a, b) => a + b, 0) + m.planJoin, ents = Fs.reduce((a, x) => a + x.F.ent, 0);
  const rs = Object.entries(m.reasons).sort((a, b) => b[1] - a[1]), nos = rs.reduce((a, x) => a + x[1], 0), mxr = rs[0]?.[1] ?? 1, pr = m.reasons["Preço"] ?? 0;
  const srcRows = Object.entries(m.src).map(([s, x]) => ({ s, n: x.n, v: x.v, pf: x.v - x.c })).filter((r) => r.n || r.v).sort((a, b) => b.pf - a.pf);
  const back = [...m.act].map((id) => m.life.get(id)!).filter((L) => L && (L.first < p.from || m.retp.has(L.p))).sort((a, b) => b.days.size - a.days.size).slice(0, 5);
  const coh = cohort(m);
  const acts = actions(model, m).map((a) => a.map((x) => (typeof x === "string" ? w(x) : { b: w(x.b) })));
  const ha = (d: number) => (d <= 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`);

  return (
    <div className="space-y-4">

      {model.unmatched.length > 0 && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {num(model.unmatched.reduce((a, x) => a + x.n, 0))} atendimentos têm procedimentos que não estão em nenhum funil ({model.unmatched.slice(0, 4).map((x) => x.procedure).join(", ")}{model.unmatched.length > 4 ? "…" : ""}). Eles contam como visita, sem faturamento. Coloque-os numa etapa de funil para entrarem nos números.
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Box title="Faturamento por funil" sub={`${p.lab}${m.B.n > 1 ? `, por ${m.B.u}` : ""}. O plano entra como receita recorrente.`}>
          <Legend model={model} /><div className="mt-3"><StackChart model={model} m={m} /></div>
        </Box>
        <Box title="Lucro por hora de cadeira" sub="Onde cada hora da equipe rende mais. É aqui que o anúncio e o conteúdo devem apontar.">
          {phRows.map((r) => <Bar key={r.k} label={r.name} sub={r.sub} value={`${brl(r.ph)}/h`} pctW={(r.ph / mxp) * 100} color={r.c} />)}
        </Box>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Box title={ents ? `${pct(moved / ents)} das entradas passaram para outro funil ou para o plano` : "Ecossistema de funis"} sub={w("Para onde vão as pacientes de cada funil. Cada ponte nova aumenta o ticket sem gastar com anúncio.")}>
          <Sankey model={model} m={m} />
        </Box>
        <Box title="Oportunidade parada" sub={w("Pacientes dos últimos 120 dias que compraram um procedimento só.")}>
          <div className="text-4xl font-extrabold tracking-tight text-teal-700">{brl(m.opp)}</div>
          <p className="mb-3 mt-1 text-sm text-slate-500">se 1 em cada 4 das {num(m.single.length)} aceitar a próxima oferta</p>
          {m.single.slice(0, 6).map((L) => {
            const f = model.byId.get(L.f)!, o = stepOf(f, "up");
            return <PersonRow key={L.p} model={model} L={L} sub={`Só ${stepOf(f, "entry")?.procedure}, ${ha(p.to - 1 - L.last)} · oferecer ${o?.procedure} ${brl(o?.price ?? 0)}`} msg={singleMessage(model, L, p.to)} />;
          })}
          {!m.single.length && <p className="text-sm text-slate-500">{w("Nenhuma paciente nessa situação.")}</p>}
        </Box>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Box title="Retenção por mês de entrada" sub={w("Parte das pacientes de cada mês que voltou nos meses seguintes.")}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wide text-slate-400"><th className="py-2 font-medium">Entrou em</th><th className="py-2 text-right font-medium">{w("Pacientes")}</th>{[1, 2, 3, 4, 5].map((k) => <th key={k} className="py-2 text-right font-medium">Mês {k}</th>)}</tr></thead>
              <tbody>
                {coh.map((r) => (
                  <tr key={r.mi} className="border-t border-slate-100">
                    <td className="py-2 font-medium text-slate-700">{mLab(r.mi)}</td><td className="py-2 text-right tabular-nums">{r.n}</td>
                    {r.c.map((v, i) => <td key={i} className="py-1 pl-1 text-right tabular-nums">{v == null ? "" : <span className="block rounded-md px-1.5 py-1" style={{ background: `rgba(13,148,136,${Math.min(0.6, v * 1.3)})`, color: v > 0.3 ? "#fff" : "#0f172a" }}>{pct(v)}</span>}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Box>
        <Box title="Quem voltou e quem sumiu" sub={w(`${num(m.ret)} pacientes voltaram ${p.inl}. ${num(m.gone.length)} não aparecem há mais de 90 dias.`)}>
          {back.map((L) => <PersonRow key={L.p} model={model} L={L} sub={`${L.days.size} visitas · ${brl(L.spent)}${L.plan ? " · no plano" : ""}`} msg={`Oi ${firstName(model.people.get(L.p)?.name ?? "")}, obrigada por voltar sempre! Quer conhecer o ${model.plan.name}?`} />)}
          <h3 className="mb-1 mt-4 text-sm font-bold text-slate-900">Sumiram</h3>
          {m.gone.slice(0, 4).map((L) => <PersonRow key={L.p} model={model} L={L} sub={`última visita ${ha(p.to - 1 - L.last)} · ${brl(L.spent)} gastos`} msg={fillMsg(model.rules.resgate.message, { nome: firstName(model.people.get(L.p)?.name ?? "") })} />)}
          {!m.gone.length && <p className="text-sm text-slate-500">Ninguém sumiu.</p>}
        </Box>
      </div>

      <h2 className="pt-4 text-xl font-bold tracking-tight text-slate-900 md:text-2xl">Onde a venda trava</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{model.funnels.map((f) => <Ladder key={f.id} f={f} m={m} />)}</div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Box title={rs[0] ? `${rs[0][0]} é o motivo mais comum do não` : "Motivos do não"} sub={nos ? `Preço apareceu em ${pr} de ${nos} recusas (${pct(pr / nos)}). ${pr / nos < 0.3 ? "Desconto não resolve a maior parte delas." : "O valor pesa: revise parcelamento e downsells."}` : "Sem recusas no período."}>
          {rs.map(([k, v]) => <ReasonRow key={k} label={k} tip={REASON_TIPS[k] && w(REASON_TIPS[k])} n={v} w={(v / mxr) * 100} />)}
        </Box>
        <Box title={w("De onde vem a paciente que dá lucro")} sub={w(`Lucro gerado ${p.inl}, incluindo o que a paciente comprou depois da primeira visita.`)}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wide text-slate-400"><th className="py-2 font-medium">Origem</th><th className="py-2 text-right font-medium">Entradas</th><th className="py-2 text-right font-medium">Faturamento</th><th className="py-2 text-right font-medium">Lucro</th></tr></thead>
              <tbody>{srcRows.map((r) => <tr key={r.s} className="border-t border-slate-100"><td className="py-2 font-medium text-slate-700">{r.s === BRIDGE_SOURCE ? "Ponte entre funis" : r.s}</td><td className="py-2 text-right tabular-nums">{num(r.n)}</td><td className="py-2 text-right tabular-nums">{brl(r.v)}</td><td className="py-2 text-right font-semibold tabular-nums">{brl(r.pf)}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">{w("A origem vem da ficha da paciente")}{m.src[NO_SOURCE] ? `; ${num(m.src[NO_SOURCE].n)} entradas estão sem origem preenchida` : ""}. Ponte entre funis mostra quanto o ecossistema gera sem anúncio.</p>
        </Box>
      </div>

      <Box title="O que fazer agora" sub="Gerado a partir dos números acima.">
        <ol className="space-y-3">
          {acts.map((a, i) => (
            <li key={i} className="flex gap-3 text-sm text-slate-700 md:text-base">
              <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">{i + 1}</span>
              <span className="pt-0.5">{a.map((x, j) => (typeof x === "string" ? x : <b key={j} className="text-slate-900">{x.b}</b>))}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-slate-500">Regras ligadas: {Object.values(model.rules).filter((r) => r.enabled).map((r) => RULE_META[r.rule].name).join(", ") || "nenhuma"}.</p>
      </Box>
    </div>
  );
}
