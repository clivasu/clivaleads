"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Bot, MessageCircle, Stethoscope } from "lucide-react";
import { useI18n } from "@/components/i18n/provider";
import { fmt } from "@/lib/i18n/config";
import { initials } from "@/lib/sales/config";
import { DAY, brl, dayOf, keyOf, ymdOf, dayOfYmd, type Model } from "@/lib/sales/engine";
import type { AiConv, AiMsg } from "@/lib/sales/types";

// Conversas da IA do WhatsApp dentro do Ecossistema: quem está conversando e quem
// está na clínica agora, os fechamentos por dia e horário e a conversa inteira.
// Horários no fuso de Brasília, como o resto do quadro.

const BR = 3 * 3600000;
export const AI_PURPLE = "#7c3aed";
const hhmm = (iso: string | number) => new Date((typeof iso === "number" ? iso : Date.parse(iso)) - BR).toISOString().slice(11, 16);
const hourOf = (iso: string) => new Date(Date.parse(iso) - BR).getUTCHours();

// Abre a conversa de qualquer lugar do Ecossistema (card da IA, lista de pacientes, foco).
export const AiChatCtx = createContext<((id: string) => void) | null>(null);
export const useAiChat = () => useContext(AiChatCtx);

// Última conversa da IA de cada paciente (chave do motor).
export function useConvByPerson(model: Model) {
  return useMemo(() => {
    const m = new Map<string, AiConv>();
    for (const c of model.ai.convs) m.set(keyOf(c.patientId, c.patientName), c);
    return m;
  }, [model.ai.convs]);
}

function useAiText() {
  const { t, tag } = useI18n();
  const T = t.ecoAi;
  const pl = (arr: string[], n: number, extra: Record<string, string | number> = {}) => fmt(arr[n === 1 ? 0 : 1], { n: n.toLocaleString(tag), ...extra });
  const date = (d: number) => new Date(d * DAY).toLocaleDateString(tag, { day: "numeric", month: "short", timeZone: "UTC" });
  return { T, pl, date, tag };
}

const OUT_STYLE: Record<AiConv["outcome"], string> = {
  open: "bg-violet-50 text-violet-700 ring-violet-200",
  closed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  lost: "bg-slate-50 text-slate-600 ring-slate-200",
  team: "bg-amber-50 text-amber-700 ring-amber-200",
};

function Pulse() {
  return (
    <span className="relative flex h-2.5 w-2.5 flex-none">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-400 opacity-60 motion-reduce:hidden" />
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-violet-600" />
    </span>
  );
}

/* ------------------------------ agora ------------------------------ */

export function AiNow({ model, onOpen }: { model: Model; onOpen: (id: string) => void }) {
  const { T, pl } = useAiText();
  const ago = (iso: string) => {
    const min = Math.max(1, Math.round((model.now - Date.parse(iso)) / 60000));
    return min < 90 ? fmt(T.since, { n: min }) : fmt(T.sinceH, { h: Math.round(min / 60) });
  };
  const chat = [...model.ai.chatting].reverse();
  return (
    <section className="mt-5 rounded-2xl bg-violet-50/60 p-3 ring-1 ring-violet-100">
      <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-violet-900"><Pulse />{T.now}</h4>
      <p className="text-xs font-semibold text-violet-800">{chat.length ? pl(T.chatting, chat.length) : T.chattingNone}</p>
      {chat.length > 0 && (
        <ul className="mt-1.5 space-y-1">
          {chat.slice(0, 6).map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onOpen(c.id)} className="flex w-full items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-left text-sm ring-1 ring-violet-100 hover:ring-violet-300">
                <MessageCircle className="h-3.5 w-3.5 flex-none text-violet-600" />
                <b className="min-w-0 flex-1 truncate text-slate-900">{c.patientName}</b>
                <span className="flex-none text-xs text-slate-500">{c.channel ? `${c.channel} · ` : ""}{ago(c.start)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs font-semibold text-violet-800">{model.inClinic.length ? pl(T.inClinic, model.inClinic.length) : T.inClinicNone}</p>
      {model.inClinic.length > 0 && (
        <ul className="mt-1.5 space-y-1">
          {model.inClinic.slice(0, 6).map((x, i) => (
            <li key={`${x.p}-${i}`} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-sm ring-1 ring-violet-100">
              <Stethoscope className="h-3.5 w-3.5 flex-none" style={{ color: model.byId.get(x.f)?.color ?? "#0d9488" }} />
              <b className="min-w-0 flex-1 truncate text-slate-900">{model.people.get(x.p)?.name ?? ""}</b>
              <span className="min-w-0 max-w-[45%] flex-none truncate text-xs text-slate-500">{x.procedure}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* -------------------------- fechamentos ---------------------------- */

type Show = "closed" | "open" | "all";

export function AiDeals({ model, onOpen }: { model: Model; onOpen: (id: string) => void }) {
  const { T, pl, date } = useAiText();
  const [day, setDay] = useState(() => ymdOf(model.today));
  const [h0, setH0] = useState(0);
  const [h1, setH1] = useState(24);
  const [show, setShow] = useState<Show>("closed");
  const d = /^\d{4}-\d{2}-\d{2}$/.test(day) ? dayOfYmd(day) : model.today;
  // Fechamento conta no dia e na hora em que fechou; conversa aberta, na hora em que começou.
  const at = (c: AiConv) => (c.outcome !== "open" && c.end ? c.end : c.start);
  const rows = model.ai.convs.filter((c) => {
    if (show === "closed" ? c.outcome !== "closed" : show === "open" ? c.outcome !== "open" : false) return false;
    const t = at(c);
    if (dayOf(t) !== d) return false;
    const h = hourOf(t);
    return h >= h0 && h < h1;
  }).sort((a, b) => Date.parse(at(b)) - Date.parse(at(a)));
  const closed = rows.filter((c) => c.outcome === "closed");
  const value = closed.reduce((s, c) => s + c.value, 0);
  const full = closed.filter((c) => c.kind === "full").length, bridge = closed.filter((c) => c.kind === "bridge").length;
  const best = model.ai.best;
  const hours = Array.from({ length: 25 }, (_, i) => i);
  const sel = "rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800 focus:border-violet-400 focus:outline-none";

  return (
    <section className="mt-5">
      <h4 className="mb-2 text-sm font-bold text-slate-900">{T.deals}</h4>
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <label className="flex items-center gap-1.5">{T.day}
          <input type="date" value={day} max={ymdOf(model.today)} onChange={(e) => setDay(e.target.value)} className={sel} />
        </label>
        <label className="flex items-center gap-1.5">{T.from}
          <select value={h0} onChange={(e) => { const v = Number(e.target.value); setH0(v); if (v >= h1) setH1(Math.min(24, v + 1)); }} className={sel}>
            {hours.slice(0, 24).map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}h</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1.5">{T.to}
          <select value={h1} onChange={(e) => { const v = Number(e.target.value); setH1(v); if (v <= h0) setH0(Math.max(0, v - 1)); }} className={sel}>
            {hours.slice(1).map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}h</option>)}
          </select>
        </label>
        {(h0 > 0 || h1 < 24) && <button type="button" onClick={() => { setH0(0); setH1(24); }} className="text-xs font-semibold text-violet-700 hover:underline">{T.allHours}</button>}
      </div>
      <div className="mt-2 inline-flex rounded-full bg-slate-100 p-0.5 text-xs font-semibold">
        {(["closed", "open", "all"] as Show[]).map((k) => (
          <button key={k} type="button" onClick={() => setShow(k)} aria-pressed={show === k}
            className={`rounded-full px-3 py-1 ${show === k ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>{T.show[k]}</button>
        ))}
      </div>
      {show !== "open" && (
        <p className="mt-2 text-sm text-slate-700">
          <b className="text-slate-900">{pl(T.summary, closed.length, { v: brl(value) })}</b>
          {full > 0 && <> · {pl(T.full, full)}</>}{bridge > 0 && <> · {pl(T.bridge, bridge)}</>}
        </p>
      )}
      {best && best.n >= 3 && (
        <p className="mt-1 text-xs font-semibold text-violet-700">
          {best.d === d ? fmt(T.record, { n: best.n }) : <button type="button" className="hover:underline" onClick={() => setDay(ymdOf(best.d))}>{fmt(T.recordOf, { n: best.n, date: date(best.d) })}</button>}
        </p>
      )}
      {rows.length ? (
        <ul className="mt-2 divide-y divide-slate-100">
          {rows.slice(0, 40).map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onOpen(c.id)} className="flex w-full items-center gap-3 py-2 text-left hover:bg-slate-50">
                <span className="w-11 flex-none text-xs font-bold tabular-nums text-slate-500">{hhmm(at(c))}</span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-sm text-slate-900">{c.patientName}</b>
                  <span className="block truncate text-xs text-slate-500">
                    {c.outcome === "closed" ? c.deal ?? "" : T.outcome[c.outcome]}{c.kind && c.outcome === "closed" ? ` · ${T.kind[c.kind]}` : ""}
                  </span>
                </span>
                {c.outcome === "open" ? <Pulse /> : <b className="flex-none text-sm tabular-nums text-slate-900">{c.value ? brl(c.value) : ""}</b>}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-500">{model.ai.convs.length ? T.none : T.noneYet}</p>
      )}
    </section>
  );
}

/* --------------------------- a conversa ---------------------------- */

export function AiChat({ conv, model, load, onBack, live }: {
  conv: AiConv; model: Model; load: (id: string) => Promise<AiMsg[] | string>; onBack?: () => void; live: boolean;
}) {
  const { T, date } = useAiText();
  const [msgs, setMsgs] = useState<AiMsg[] | null>(conv.messages ?? null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (conv.messages) return;
    let off = false;
    const get = () => load(conv.id).then((r) => { if (off) return; if (typeof r === "string") setErr(r); else { setErr(null); setMsgs(r); } });
    get();
    // conversa acontecendo agora: chegam as mensagens novas
    const t = conv.outcome === "open" && live ? setInterval(() => { if (document.visibilityState === "visible") get(); }, 15000) : undefined;
    return () => { off = true; if (t) clearInterval(t); };
  }, [conv.id, conv.messages, conv.outcome, live, load]);

  const f = conv.funnelId ? model.byId.get(conv.funnelId) : undefined;
  const mins = conv.end ? Math.max(1, Math.round((Date.parse(conv.end) - Date.parse(conv.start)) / 60000)) : 0;
  const seller = model.team.find((x) => x.kind === "ai" && x.active)?.name.split(" ·")[0] ?? T.ia;
  let lastDay = -1;
  return (
    <div>
      {onBack && <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" />{T.back}</button>}
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: f?.color ?? "#334155" }}>{initials(conv.patientName)}</span>
        <div className="min-w-0">
          <b className="block truncate text-base text-slate-900">{conv.patientName}</b>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <span className={`rounded-full px-2 py-0.5 font-semibold ring-1 ${OUT_STYLE[conv.outcome]}`}>{T.outcome[conv.outcome]}</span>
            {conv.kind && conv.outcome === "closed" && <span className="rounded-full bg-violet-50 px-2 py-0.5 font-semibold text-violet-700 ring-1 ring-violet-200">{T.kind[conv.kind]}</span>}
            {conv.channel && <span>{conv.channel}</span>}
            {f && <span className="font-semibold" style={{ color: f.color }}>{f.name}</span>}
          </span>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {fmt(T.started, { date: date(dayOf(conv.start)), time: hhmm(conv.start) })}
        {conv.end && conv.outcome === "closed" ? ` · ${fmt(T.closedAt, { time: hhmm(conv.end), n: mins })}` : ""}
      </p>
      {conv.outcome === "closed" && conv.deal && (
        <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm ring-1 ring-emerald-100">
          <span className="block text-xs font-semibold uppercase tracking-wide text-emerald-700">{T.dealLabel}</span>
          <b className="text-emerald-900">{conv.deal}</b>{conv.value && !(conv.deal ?? "").includes("R$") ? <span className="text-emerald-800"> · {brl(conv.value)}</span> : null}
        </div>
      )}
      <div className="mt-4 rounded-2xl bg-[#efeae2] p-3">
        {!msgs && !err && <p className="py-6 text-center text-sm text-slate-500">{T.loading}</p>}
        {err && <p className="py-6 text-center text-sm text-rose-600">{T.failed}</p>}
        {msgs && (
          <ol className="space-y-1.5">
            {msgs.map((m, i) => {
              const d = dayOf(m.t), sep = d !== lastDay; lastDay = d;
              const ia = m.f === "ia";
              return (
                <li key={i}>
                  {sep && <p className="my-2 text-center"><span className="rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-500">{date(d)}</span></p>}
                  <div className={`flex ${ia ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[82%] whitespace-pre-line rounded-xl px-3 py-1.5 text-sm shadow-sm ${ia ? "rounded-tr-sm bg-[#ede9fe] text-slate-900" : "rounded-tl-sm bg-white text-slate-900"}`}>
                      {ia && (i === 0 || msgs[i - 1].f !== "ia") && <span className="mb-0.5 flex items-center gap-1 text-[11px] font-bold text-violet-700"><Bot className="h-3 w-3" />{seller}</span>}
                      {m.x}
                      <span className="ml-2 inline-block translate-y-0.5 text-[10px] text-slate-400">{hhmm(m.t)}</span>
                    </div>
                  </div>
                </li>
              );
            })}
            {conv.outcome === "open" && <li className="flex justify-end"><span className="rounded-xl bg-[#ede9fe] px-3 py-1.5 text-xs italic text-violet-700">{T.typing}</span></li>}
          </ol>
        )}
      </div>
    </div>
  );
}

// Botão pequeno "Conversa da IA" para listas de pacientes.
export function AiChatLink({ conv }: { conv: AiConv | undefined }) {
  const open = useAiChat();
  const { T } = useAiText();
  if (!conv || !open) return null;
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); open(conv.id); }}
      className="flex flex-none items-center gap-1 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100">
      <Bot className="h-3.5 w-3.5" />{T.openShort}
    </button>
  );
}
