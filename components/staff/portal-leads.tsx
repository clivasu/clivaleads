"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { CalendarPlus, MessageCircle, XCircle, Undo2, Flame, Search } from "lucide-react";
import { staffSetLeadStatus } from "@/lib/actions/staff-portal";
import type { PortalData, PortalLead } from "@/lib/staff/portal-shared";
import { normalizeWhatsapp } from "@/lib/whatsapp";
import { useOrgCountry } from "@/components/org-country";
import { cn } from "@/lib/utils";

const GROUPS = [
  { k: "new", label: "Novos", match: (l: PortalLead) => l.status === "new" || l.status === "qualified" },
  { k: "whatsapp", label: "Em conversa", match: (l: PortalLead) => l.status === "whatsapp" },
  { k: "scheduled", label: "Agendados", match: (l: PortalLead) => l.status === "scheduled" || l.status === "converted" },
  { k: "lost", label: "Sem interesse", match: (l: PortalLead) => l.status === "lost" },
] as const;

function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

const heat = (s: number) => (s >= 61 ? { label: "Quente", cls: "bg-rose-50 text-rose-700 ring-rose-200" }
  : s >= 31 ? { label: "Morno", cls: "bg-amber-50 text-amber-700 ring-amber-200" }
  : { label: "Frio", cls: "bg-sky-50 text-sky-700 ring-sky-200" });

export function PortalLeads({ data, onSchedule }: { data: PortalData; onSchedule: (l: PortalLead) => void }) {
  const router = useRouter();
  const country = useOrgCountry();
  const [group, setGroup] = useState<(typeof GROUPS)[number]["k"]>("new");
  const [q, setQ] = useState("");
  const [local, setLocal] = useState<Record<string, PortalLead["status"]>>({});
  const [err, setErr] = useState<string | null>(null);
  const [, start] = useTransition();

  const leads = useMemo(() => data.leads.map((l) => (local[l.id] ? { ...l, status: local[l.id] } : l)), [data.leads, local]);
  const g = GROUPS.find((x) => x.k === group)!;
  const term = q.trim().toLowerCase();
  const shown = leads.filter(g.match).filter((l) => !term || l.name.toLowerCase().includes(term) || l.phone.includes(term.replace(/\D/g, "") || "§"));

  const setStatus = (l: PortalLead, status: "whatsapp" | "lost" | "new") => {
    setLocal((x) => ({ ...x, [l.id]: status }));
    if (data.demo) return;
    start(async () => {
      const r = await staffSetLeadStatus(data.token, l.id, status).catch(() => ({ ok: false, error: "Sem conexão." }));
      if (!r.ok) { setLocal((x) => { const n = { ...x }; delete n[l.id]; return n; }); setErr(r.error ?? "Não foi possível salvar."); }
      else router.refresh();
    });
  };

  const wa = (l: PortalLead) => `https://wa.me/${normalizeWhatsapp(l.phone, country)}?text=${encodeURIComponent(`Olá ${l.name.split(" ")[0]}! Aqui é da ${data.me.orgName}. Vi que você fez a avaliação${l.procedure ? ` de ${l.procedure}` : ""}. Posso te ajudar a agendar?`)}`;

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-full bg-white/50 p-1 ring-1 ring-white" role="tablist" aria-label="Situação dos leads">
          {GROUPS.map((x) => {
            const n = leads.filter(x.match).length;
            const on = x.k === group;
            return (
              <button key={x.k} role="tab" aria-selected={on} onClick={() => setGroup(x.k)}
                className={cn("relative shrink-0 rounded-full px-4 py-2 text-sm transition-colors", on ? "text-white" : "text-ink-soft hover:text-ink")}>
                {on && <motion.span layoutId="lead-pill" className="lx-btn absolute inset-0 rounded-full" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                <span className="relative">{x.label} <span className="font-spec text-xs opacity-70">{n}</span></span>
              </button>
            );
          })}
        </div>
        <label className="lx-glass lx-rim flex h-11 items-center gap-2 rounded-full px-4 md:w-72">
          <Search className="h-4 w-4 text-ink-mute" />
          <span className="sr-only">Buscar lead</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome ou telefone" className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-mute" />
        </label>
      </div>
      {err && <p className="mt-3 rounded-2xl bg-rose-50 px-4 py-2 text-sm text-rose-700 ring-1 ring-rose-200">{err}</p>}

      {shown.length === 0 ? (
        <div className="lx-glass lx-rim mt-5 rounded-[2rem] p-10 text-center">
          <p className="text-lg font-light tracking-[-0.02em] text-ink">Nada por aqui.</p>
          <p className="mt-1 text-sm text-ink-mute">Os leads dos funis dos últimos 30 dias aparecem nesta lista assim que chegam.</p>
        </div>
      ) : (
        <ul className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.slice(0, 120).map((l, i) => {
            const h = heat(l.score);
            return (
              <motion.li key={l.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}
                className="lx-glass lx-rim flex flex-col rounded-[1.6rem] p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mint-100 to-mint-200 text-sm font-medium text-lagoon-700">{l.name[0]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.98rem] font-medium tracking-[-0.01em] text-ink">{l.name}</p>
                    <p className="truncate text-xs text-ink-mute">{l.procedure ?? l.flowName ?? "Funil"} · {ago(l.createdAt)}</p>
                  </div>
                  <span className={cn("flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1", h.cls)}><Flame className="h-3 w-3" />{h.label}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-ink-soft">
                  {l.flowName && <span className="rounded-full bg-white/70 px-2 py-0.5 ring-1 ring-silver-200">{l.flowName}</span>}
                  {l.source && <span className="rounded-full bg-white/70 px-2 py-0.5 capitalize ring-1 ring-silver-200">{l.source}</span>}
                  {l.whatsapp && <span className="rounded-full bg-mint-50 px-2 py-0.5 text-lagoon-700 ring-1 ring-mint-200">Clicou no WhatsApp</span>}
                </div>
                <div className="mt-4 flex gap-2">
                  {(group === "new" || group === "whatsapp") && (
                    <>
                      <a href={wa(l)} target="_blank" rel="noreferrer" onClick={() => group === "new" && setStatus(l, "whatsapp")}
                        className="lx-btn-pearl flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm text-lagoon-700">
                        <MessageCircle className="h-4 w-4" /> WhatsApp
                      </a>
                      <button onClick={() => onSchedule(l)} className="lx-btn flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm">
                        <CalendarPlus className="h-4 w-4" /> Agendar
                      </button>
                      <button onClick={() => setStatus(l, "lost")} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-mute hover:bg-white/70 hover:text-rose-600" aria-label="Sem interesse" title="Sem interesse">
                        <XCircle className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  {group === "lost" && (
                    <button onClick={() => setStatus(l, "new")} className="lx-btn-pearl flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm text-ink-soft">
                      <Undo2 className="h-4 w-4" /> Voltar para novos
                    </button>
                  )}
                  {group === "scheduled" && <p className="text-sm text-lagoon-700">Horário marcado na agenda.</p>}
                </div>
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
