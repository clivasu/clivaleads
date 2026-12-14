"use client";

import { ArrowDownRight, ArrowUpRight, Bot, CircleHelp, Clock, Crown, DoorOpen, Droplet, Footprints, Link2, MessageCircle, PersonStanding, Repeat, Sparkles, Syringe, Tag, Users, Camera, Hexagon, Circle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { BRIDGE_SOURCE, PLAN_COLOR, RULE_META, STEP_CODE, STEP_LABEL, fillMsg, firstName, initials, sourceStyle } from "@/lib/sales/config";
import { fmt } from "@/lib/i18n/config";
import { brl, kbrl, nodeStat, num, pct, stepOf, type Metrics, type Model } from "@/lib/sales/engine";
import type { SalesFunnel } from "@/lib/sales/types";
import type { BoardNode } from "./layout";
import s from "./sales.module.css";
import { useI18n, useSegText } from "@/components/i18n/provider";

// Card ID: o cartão de cada etapa do ecossistema, com pulseira de identificação.

export function funnelGlyph(f?: SalesFunnel): LucideIcon {
  const n = (f?.name ?? "").toLowerCase();
  if (/pele|facial|limpeza/.test(n)) return Droplet;
  if (/rejuv|botox|harmoniza|toxina/.test(n)) return Syringe;
  if (/corp|drenag|massag/.test(n)) return PersonStanding;
  return Sparkles;
}

export function cardId(n: BoardNode, model: Model): string {
  if (n.t === "plan") return "PLN·01";
  if (n.t === "ai") return "IA·01";
  const f = n.f ? model.byId.get(n.f) : undefined;
  const code = f?.code ?? "CLV";
  const m: Partial<Record<BoardNode["t"], string>> = { reason: "M", tag: "T", wait: "W", ret: "R", bridge: "P", score: "S" };
  if (n.t === "ficha") return `${code}·${STEP_CODE[n.step ?? "entry"]}`;
  if (n.t === "src") return `${code}·${sourceStyle(n.s ?? "").code}`;
  if (n.t === "cap") return `${code}·${n.rule === "posfu" ? "F1" : "F2"}`;
  return `${code}·${m[n.t] ?? ""}`;
}

export function cardTitle(n: BoardNode, model: Model): string {
  const f = n.f ? model.byId.get(n.f) : undefined;
  switch (n.t) {
    case "ficha": return (f && stepOf(f, n.step!)?.procedure) ?? "";
    case "cap": return RULE_META[n.rule!].name;
    case "reason": return "Motivo do não";
    case "tag": return "#reaquecer";
    case "wait": return `Espera de ${model.rules.reheat.waitDays} dias`;
    case "ret": return "Convite de retorno";
    case "bridge": return `Ponte para o ${model.byId.get(n.to!)?.name ?? "funil vizinho"}`;
    case "plan": return model.plan.name;
    case "ai": return "IA do WhatsApp";
    case "src": return n.s ?? "";
    case "score": return `Placar do ${f?.name ?? "funil"}`;
  }
}

export const CARD_TYPE: Record<BoardNode["t"], string> = {
  ficha: "Procedimento", cap: "Follow-up", wait: "Espera", tag: "Etiqueta", reason: "Motivo do não", ret: "Retorno", bridge: "Ponte", plan: "Plano", src: "Origem", score: "Placar", ai: "Atendimento com IA",
};

// Quem vendeu a etapa no período: IA do WhatsApp e equipe (pessoas).
export function SoldBy({ id, m, ai }: { id: string; m: Metrics | null; ai: boolean }) {
  const b = m?.by[id];
  if (!ai && !b?.eq) return null;
  return (
    <div className={s.by}>
      {ai && <span className={s.byAi} title={b?.iaV ? `${brl(b.iaV)} vendidos pela IA` : undefined}><Bot size={13} />IA {num(b?.ia ?? 0)}</span>}
      <span className={s.byEq} title={b?.eqV ? `${brl(b.eqV)} vendidos pela equipe` : undefined}><Users size={13} />Equipe {num(b?.eq ?? 0)}</span>
    </div>
  );
}

function Ring({ r }: { r: number }) {
  const L = 2 * Math.PI * 19;
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="19" className={s.ringT} />
      <circle cx="24" cy="24" r="19" className={s.ringV} strokeDasharray={`${(L * Math.min(1, Math.max(0, r))).toFixed(1)} ${L.toFixed(1)}`} transform="rotate(-90 24 24)" />
      <text x="24" y="28.5" textAnchor="middle" className={s.ringX}>{pct(r)}</text>
    </svg>
  );
}

export function Spark({ data, w = 70, h = 26, color = "var(--c)" }: { data: number[]; w?: number; h?: number; color?: string }) {
  if (!data || data.length < 3) return null;
  const mx = Math.max(1, ...data);
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 3 - (v / mx) * (h - 6)).toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ flex: "none" }}>
      <polyline points={pts} style={{ fill: "none", stroke: color, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" }} />
    </svg>
  );
}

function Avatars({ rec, color, model }: { rec: { p: string }[]; color: string; model: Model }) {
  const seen = new Set<string>();
  const list = [...rec].reverse().filter((r) => !seen.has(r.p) && seen.add(r.p)).slice(0, 4);
  return (
    <span className={s.av}>
      {list.map((r) => { const nm = model.people.get(r.p)?.name ?? ""; return <i key={r.p} style={{ background: color }} title={nm}>{initials(nm)}</i>; })}
    </span>
  );
}

function SourceGlyph({ name }: { name: string }) {
  const st = sourceStyle(name);
  const I: Record<string, LucideIcon> = { meta: Circle, camera: Camera, people: Users, chat: MessageCircle, spark: Sparkles, walk: Footprints, bridge: Link2, dot: Circle };
  if (st.glyph === "G") return <span className={s.gg}>G</span>;
  if (st.glyph === "meta") return <span className={s.gg} style={{ fontSize: 26 }}>f</span>;
  const C = I[st.glyph] ?? Circle;
  return <C size={28} strokeWidth={2} />;
}

export function CardBody({ n, model, m, periodLabel }: { n: BoardNode; model: Model; m: Metrics | null; periodLabel: string }) {
  const { w } = useSegText();
  const { t } = useI18n();
  const f = n.f ? model.byId.get(n.f) : undefined;
  const x = nodeStat(m, n.id);
  const fc = f?.color ?? "#0d9488";
  const Glyph = funnelGlyph(f);
  switch (n.t) {
    case "ficha": {
      const st = f && stepOf(f, n.step!);
      if (!st || !f) return null;
      const F = m?.F[f.id];
      const hot = n.step !== "entry" && F?.hot === n.step && x.n > 0;
      const c = hot ? "var(--hot)" : fc;
      const RoleIcon = n.step === "entry" ? DoorOpen : n.step === "up" ? ArrowUpRight : ArrowDownRight;
      const retN = nodeStat(m, `${f.id}:ret`).n;
      const here = model.inClinic.filter((h) => h.node === n.id); // em atendimento agora nesta etapa
      return (
        <div className={`${s.fi} ${hot ? s.hot : ""}`} style={{ ["--c" as string]: c }}>
          <div className={s.wb}>
            <span className={s.gi}><Glyph size={15} /></span>
            <span className={s.role}><RoleIcon size={14} />{STEP_LABEL[n.step!]}</span>
            <span className={s.bc} />
            {here.length ? <span className={s.here} title={here.map((h) => model.people.get(h.p)?.name ?? "").join(", ")}><i />{here.length === 1
              ? fmt(t.ecoAi.hereNow, { name: firstName(model.people.get(here[0].p)?.name ?? "") })
              : fmt(t.ecoAi.hereMore, { n: here.length })}</span>
              : <span className={s.cid}>{cardId(n, model)}</span>}
          </div>
          <div className={s.fb}>
            <div className={s.ft}>{st.procedure}</div>
            <div className={s.fp}><b>{brl(st.price)}</b> · {num(st.minutes)} min · margem {brl(st.price - st.cost)}</div>
            <SoldBy id={n.id} m={m} ai={model.ai.on} />
            <div className={s.fm}>
              {n.step === "entry"
                ? <><div className={s.big}>{num(x.n)}</div><div className={s.fx}><b>entradas</b><span>{num(retN)} retornos</span></div></>
                : <><Ring r={x.n ? x.a / x.n : 0} /><div className={s.fx}><b>{num(x.a)} de {num(x.n)}</b><span>aceitaram</span></div></>}
              <Spark data={x.ser} />
            </div>
            <div className={s.ff}>
              <Avatars rec={x.rec} color={c} model={model} />
              {hot ? <span className={s.hotb}><CircleHelp size={15} />Gargalo</span> : <span className={s.fv}>{brl(x.v)}</span>}
            </div>
          </div>
        </div>
      );
    }
    case "cap": {
      const r = model.rules[n.rule!], meta = RULE_META[n.rule!], re = n.rule === "reheat";
      const of = f ? (re ? (stepOf(f, "ds1") ?? stepOf(f, "up")) : stepOf(f, "up"))?.procedure : undefined;
      return (
        <div className={s.cap} style={{ ["--k" as string]: re ? "var(--ora)" : "var(--wa)" }}>
          <span className={s.ci}><MessageCircle size={22} /><em className={s.dd}>D+{num(r.waitDays)}</em></span>
          <span className={s.ct}>
            <b><span>{meta.name}</span><em>{x.n ? pct(x.a / x.n) : ""}</em></b>
            <span>{w(fillMsg(r.message, { nome: "Ana", proc: of, oferta: of }))}</span>
            <span>{num(x.n)} enviadas{x.n ? `, ${num(x.a)} voltaram` : ""}</span>
          </span>
        </div>
      );
    }
    case "wait":
      return <><div className={`${s.rd} ${s.wt}`}><Clock size={26} /></div><div className={s.lb}><b>{num(model.rules.reheat.waitDays)} dias</b>{num(x.n)} passaram</div></>;
    case "tag":
      return <div className={s.tg}><Tag size={16} /><span>#reaquecer</span><b>{num(x.n)}</b></div>;
    case "reason": {
      const rs = Object.entries(x.rs).sort((a, b) => b[1] - a[1]).slice(0, 4), mx = rs[0]?.[1] ?? 1;
      return (
        <div className={s.fi} style={{ ["--c" as string]: "var(--no)" }}>
          <div className={s.wb}><span className={s.gi}><CircleHelp size={15} /></span><span className={s.role}>Motivo do não</span><span className={s.bc} /><span className={s.cid}>{cardId(n, model)}</span></div>
          <div className={s.fb}>
            <div className={s.fp}><b>{num(x.n)}</b> recusaram as ofertas</div>
            {rs.length ? rs.map(([k, v]) => (
              <div key={k} className={s.rb}><span>{k}</span><span className={s.tr}><i style={{ width: `${(v / mx) * 100}%` }} /></span><b>{v}</b></div>
            )) : <div className={s.fp}>Sem recusas no período</div>}
          </div>
        </div>
      );
    }
    case "ret":
      return <><div className={`${s.rd} ${s.rtn}`} style={{ ["--c" as string]: fc }}><Repeat size={30} /></div><div className={s.lb}><b>Retorno</b>{num(x.n)} voltaram · {brl(x.v)}</div></>;
    case "bridge": {
      const t = model.byId.get(n.to!);
      return (
        <div className={s.hx} style={{ ["--c" as string]: t?.color ?? fc }}>
          <div className={s.hxi}><Hexagon size={22} /><b>Ponte para</b><span>{(t?.name ?? "").replace(/^Funil\s+/i, "")}</span><em>{num(x.n)}</em></div>
        </div>
      );
    }
    case "plan":
      return (
        <div className={s.pl} style={{ ["--plan" as string]: PLAN_COLOR }}>
          <Crown size={26} />
          <b>{model.plan.name}</b>
          <span>{brl(model.plan.price)} por mês</span>
          <strong>{num(m?.planActive ?? 0)}</strong>
          <span>assinantes ativas</span>
          <span><b style={{ fontSize: 15 }}>{brl(m?.mrr ?? 0)}</b> por mês</span>
        </div>
      );
    case "ai": {
      const a = m?.ai;
      const A = t.ecoAi;
      return (
        <div className={s.ai}>
          <div className={s.aih}><i><Bot size={22} /></i><span><b>IA do WhatsApp</b><span>Agendamento, vendas e follow-up · {periodLabel}</span></span></div>
          <div className={s.aib}>
            <div className={`${s.aiv} ${s.big}`}><span>Vendeu</span><strong>{kbrl(a?.v ?? 0)}</strong></div>
            <div className={s.aiv}><span>{A.closedCell}</span><strong>{num(a?.closed ?? 0)}</strong></div>
            <div className={s.aiv}><span>Conversas novas</span><strong>{num(a?.leads ?? 0)}</strong></div>
            <div className={s.aiv}><span>Horários marcados</span><strong>{num(a?.books ?? 0)}</strong></div>
            <div className={s.aiv}><span>Follow-ups</span><strong>{num(a?.fu ?? 0)}</strong></div>
          </div>
          <div className={s.ailive}>
            <span className={model.ai.chatting.length ? s.on : undefined}><i />{num(model.ai.chatting.length)} {A.boardLive}</span>
            <span className={model.inClinic.length ? s.on : undefined}><i />{num(model.inClinic.length)} {A.boardClinic}</span>
          </div>
        </div>
      );
    }
    case "src": {
      const st = sourceStyle(n.s ?? "");
      return (
        <>
          <div className={s.rd} style={{ background: st.bg, color: st.fg, border: st.border ? `1.5px solid ${st.border}` : undefined }}>
            <SourceGlyph name={n.s ?? ""} />
            {/facebook|meta|google/i.test(n.s ?? "") && <span className={s.coin}>R$</span>}
          </div>
          <div className={s.lb}><b>{n.s === BRIDGE_SOURCE ? "Ponte" : n.s}</b>{num(x.n)}{w(" pacientes")}</div>
        </>
      );
    }
    case "score": {
      const F = m?.F[f!.id];
      const hs = F?.steps.find((q) => q.kind === F.hot);
      return (
        <div className={s.sc} style={{ ["--c" as string]: fc }}>
          <div className={s.sch}><b>Placar do funil</b><span>{periodLabel}</span></div>
          <div className={s.scv}><span>Faturamento</span><strong>{kbrl(F?.rev ?? 0)}</strong><small>{num(F?.np ?? 0)}{w(" pacientes")}</small></div>
          <div className={s.scv}><span>Lucro por hora</span><strong>{brl(F?.ph ?? 0)}</strong><small>de cadeira</small></div>
          <div className={s.scv}><span>Ticket</span><strong>{brl(F?.ticket ?? 0)}</strong><small>{w("por paciente")}</small></div>
          <div className={s.scv}><span>Gargalo</span><strong className={s.hv}>{F?.hot ? STEP_LABEL[F.hot] : "Sem dados"}</strong><small>{hs ? `${pct(hs.r)} aceitam` : "marque as ofertas"}</small></div>
        </div>
      );
    }
  }
}
