"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, RotateCcw, X } from "lucide-react";
import { recordOffer, setOfferReason, undoOffer } from "@/lib/actions/sales";
import type { AgendaSales } from "@/lib/data/sales";
import { FUNNEL_TEMPLATES, REASONS, STEP_LABEL, normProc } from "@/lib/sales/config";
import { brl, stepOf } from "@/lib/sales/engine";
import { OFFER_KINDS, type OfferKind, type SalesFunnel, type SalesOffer } from "@/lib/sales/types";
import type { Appt } from "@/lib/demo-schedule";
import { SellerPicker, useSellerChoice } from "@/components/sales/seller-pick";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEMO_FUNNELS: SalesFunnel[] = FUNNEL_TEMPLATES.map((t, i) => ({ ...t.f, id: `demo-${t.key}`, position: i, active: true, bridgeTo: null }));

// Na ficha do atendimento: a recepção marca se a paciente aceitou a próxima
// oferta do funil. Quem recusa tudo recebe um motivo, que alimenta o reaquecimento.
export function SalesOfferBox({ appt, sales, demo }: { appt: Appt; sales?: AgendaSales; demo: boolean }) {
  const funnels = demo ? DEMO_FUNNELS : sales?.available ? sales.funnels : [];
  const [src, setSrc] = useState(sales?.offers);
  const [offers, setOffers] = useState<SalesOffer[]>(sales?.offers ?? []);
  if (src !== sales?.offers) { setSrc(sales?.offers); setOffers(sales?.offers ?? []); }

  const proc = normProc(appt.procedure);
  const byEntry = funnels.find((f) => normProc(stepOf(f, "entry")?.procedure ?? "") === proc);
  const already = offers.find((o) => o.appointmentId === appt.id)?.funnelId;
  const [picked, setPicked] = useState<string | null>(null);
  const fid = picked ?? already ?? byEntry?.id ?? null;
  const f = funnels.find((x) => x.id === fid) ?? null;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const team = demo ? [] : sales?.team ?? [];
  const [seller, setSeller] = useSellerChoice(team);

  if (!funnels.length || appt.status === "cancelled") return null;
  if (!demo && !UUID.test(appt.id)) return null;

  const mine = f ? offers.filter((o) => o.appointmentId === appt.id && o.funnelId === f.id) : [];
  const kinds = f ? OFFER_KINDS.filter((k) => stepOf(f, k)) : [];
  const accepted = mine.find((o) => o.accepted);
  const next = accepted ? undefined : kinds.find((k) => !mine.some((o) => o.kind === k));
  const lastNo = !accepted && !next ? [...mine].reverse().find((o) => !o.accepted) : undefined;
  const latest = mine.reduce<SalesOffer | undefined>((a, o) => (!a || o.at >= a.at ? o : a), undefined);

  const mark = async (kind: OfferKind, ok: boolean) => {
    if (!f) return;
    setErr(null);
    const st = stepOf(f, kind)!;
    if (demo) {
      setOffers((xs) => [...xs, { id: `local-${Date.now()}`, funnelId: f.id, kind, appointmentId: appt.id, patientId: appt.patientId, patientName: "", accepted: ok, price: st.price, cost: st.cost, minutes: st.minutes, reason: null, via: "agenda", at: new Date().toISOString() }]);
      return;
    }
    setBusy(true);
    const r = await recordOffer({ appointmentId: appt.id, funnelId: f.id, kind, accepted: ok, sellerId: seller });
    setBusy(false);
    if (!r.ok || !r.data) { setErr(r.error ?? "Não foi possível marcar."); return; }
    setOffers((xs) => [...xs, r.data!]);
  };
  const reason = async (o: SalesOffer, text: string) => {
    setErr(null);
    setOffers((xs) => xs.map((x) => (x.id === o.id ? { ...x, reason: text } : x)));
    if (demo) return;
    const r = await setOfferReason({ offerId: o.id, reason: text });
    if (!r.ok) { setErr(r.error ?? "Não foi possível salvar o motivo."); setOffers((xs) => xs.map((x) => (x.id === o.id ? o : x))); }
  };
  const undo = async (o: SalesOffer) => {
    setErr(null);
    setOffers((xs) => xs.filter((x) => x.id !== o.id));
    if (demo) return;
    const r = await undoOffer(o.id);
    if (!r.ok) { setErr(r.error ?? "Não foi possível desfazer."); setOffers((xs) => [...xs, o]); }
  };

  return (
    <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Oferta do ecossistema</p>
        <Link href="/sales" className="text-xs font-medium text-teal-700 underline-offset-2 hover:underline">Ver quadro</Link>
      </div>

      {(!byEntry || picked) && !mine.length && (
        <label className="mt-2 block text-xs text-slate-500">
          {byEntry ? "Funil" : "Ofereceu algo nesta consulta? Escolha o funil"}
          <select value={fid ?? ""} onChange={(e) => setPicked(e.target.value || null)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800">
            <option value="">Nenhum</option>
            {funnels.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
      )}

      {f && (
        <>
          <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-800"><span className="h-2.5 w-2.5 rounded-full" style={{ background: f.color }} />{f.name}</p>

          {mine.filter((o) => !o.accepted).map((o) => (
            <p key={o.id} className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
              <X className="h-3.5 w-3.5 text-rose-500" />Não aceitou {STEP_LABEL[o.kind].toLowerCase()}: {stepOf(f, o.kind)?.procedure}{o.reason ? ` · ${o.reason}` : ""}
            </p>
          ))}

          {accepted && (
            <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
              <Check className="h-4 w-4" />Aceitou {stepOf(f, accepted.kind)?.procedure} · {brl(accepted.price)}
            </p>
          )}

          {next && (() => {
            const st = stepOf(f, next)!;
            return (
              <div className="mt-2 rounded-lg bg-white p-3 ring-1 ring-slate-200">
                {team.length > 0 && <div className="mb-2"><SellerPicker team={team} value={seller} onChange={setSeller} label="Quem ofereceu" /></div>}
                <p className="text-xs text-slate-500">{STEP_LABEL[next]}</p>
                <p className="text-sm font-semibold text-slate-900">{st.procedure} · {brl(st.price)}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" disabled={busy} onClick={() => mark(next, true)} className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"><Check className="h-4 w-4" />Aceitou</button>
                  <button type="button" disabled={busy} onClick={() => mark(next, false)} className="flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"><X className="h-4 w-4" />Não aceitou</button>
                </div>
              </div>
            );
          })()}

          {lastNo && (
            <div className="mt-2">
              <p className="text-xs font-medium text-slate-600">{lastNo.reason ? "Motivo do não" : "Por que não aceitou?"}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {REASONS.map((r) => (
                  <button key={r} type="button" aria-pressed={lastNo.reason === r} onClick={() => reason(lastNo, r)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${lastNo.reason === r ? "bg-rose-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}>{r}</button>
                ))}
              </div>
              {lastNo.reason && <p className="mt-1.5 text-xs text-slate-500">Entra no reaquecimento com a mensagem certa para esse motivo.</p>}
            </div>
          )}

          {latest && (
            <button type="button" onClick={() => undo(latest)} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"><RotateCcw className="h-3.5 w-3.5" />Desfazer última marcação</button>
          )}
        </>
      )}
      {err && <p className="mt-2 text-xs text-rose-600" role="alert">{err}</p>}
      {demo && f && <p className="mt-2 text-[11px] text-slate-400">Exemplo: nada é salvo.</p>}
    </div>
  );
}
