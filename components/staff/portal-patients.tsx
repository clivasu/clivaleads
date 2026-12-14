"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Search, UserPlus, X, Phone, MessageCircle, AlertTriangle, CalendarDays, Save } from "lucide-react";
import { staffPatientDetail, staffSavePatient, type PortalPatientDetail } from "@/lib/actions/staff-portal";
import type { PortalData } from "@/lib/staff/portal-shared";
import { normalizeWhatsapp } from "@/lib/whatsapp";
import { iso } from "@/lib/demo-schedule";
import { cn } from "@/lib/utils";
import { useSegText } from "@/components/i18n/provider";

const STATUS: Record<string, string> = { registered: "Agendado", confirmed: "Confirmado", in_progress: "Em atendimento", done: "Atendido", cancelled: "Cancelado" };
const inputCls = "w-full rounded-xl border border-silver-200 bg-white/80 px-3 py-2.5 text-sm text-ink outline-none transition focus:border-mint-400 focus:ring-4 focus:ring-mint-200/50";
const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function age(birth: string | null) {
  if (!birth) return null;
  const b = new Date(`${birth}T12:00:00`), n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}

export function PortalPatients({ data, openId, onOpened }: { data: PortalData; openId: string | null; onOpened: () => void }) {
  const { w } = useSegText();
  const secretary = data.me.role === "secretary";
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(60);
  // Ficha pedida pela agenda: abre direto (a aba é montada de novo a cada troca).
  const [open, setOpen] = useState<string | "new" | null>(openId);
  useEffect(() => { if (openId) onOpened(); }, [openId, onOpened]);

  // Próxima visita de cada paciente (da agenda carregada).
  const nextOf = useMemo(() => {
    const today = iso(new Date());
    const m = new Map<string, string>();
    for (const a of [...data.schedule.appts].sort((x, y) => x.date.localeCompare(y.date) || x.start - y.start)) {
      const ahead = a.date > today || (a.date === today && a.status !== "done");
      if (ahead && a.status !== "cancelled" && !m.has(a.patientId)) m.set(a.patientId, a.date);
    }
    return m;
  }, [data.schedule.appts]);

  const list = useMemo(() => {
    const t = strip(q.trim()), d = q.replace(/\D/g, "");
    return data.schedule.patients.filter((p) => !p.id.startsWith("nome:"))
      .filter((p) => !t || strip(p.name).includes(t) || (d.length >= 3 && p.phone.includes(d)));
  }, [data.schedule.patients, q]);

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="lx-glass lx-rim flex h-12 flex-1 items-center gap-2 rounded-full px-5">
          <Search className="h-4 w-4 text-ink-mute" />
          <span className="sr-only">{w("Buscar paciente")}</span>
          <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(60); }} placeholder={w(`Buscar entre ${list.length.toLocaleString("pt-BR")} pacientes por nome ou telefone`)}
            className="w-full bg-transparent text-[0.95rem] text-ink outline-none placeholder:text-ink-mute" />
        </label>
        {secretary && (
          <button onClick={() => setOpen("new")} className="lx-btn flex h-12 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium">
            <UserPlus className="h-4 w-4" /> {w("Novo paciente")}
          </button>
        )}
      </div>

      <div className="lx-glass lx-rim mt-5 overflow-hidden rounded-[2rem]">
        {list.length === 0 ? (
          <p className="p-10 text-center text-sm text-ink-mute">{q ? "Ninguém com esse nome ou telefone." : w("Nenhum paciente por aqui ainda.")}</p>
        ) : (
          <ul className="divide-y divide-white/70">
            {list.slice(0, limit).map((p) => {
              const nx = nextOf.get(p.id);
              return (
                <li key={p.id}>
                  <button onClick={() => setOpen(p.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/60 md:px-6">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mint-100 to-mint-200 text-sm font-medium text-lagoon-700">{p.name[0]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.95rem] text-ink">{p.name}</span>
                      <span className="block truncate text-xs text-ink-mute">{p.phone || "sem telefone"}</span>
                    </span>
                    {p.tags.length > 0 && <span className="hidden items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] text-rose-700 ring-1 ring-rose-200 sm:flex"><AlertTriangle className="h-3 w-3" />{p.tags[0]}</span>}
                    {nx && <span className="shrink-0 rounded-full bg-mint-50 px-2.5 py-0.5 font-spec text-[11px] text-lagoon-700 ring-1 ring-mint-200">{new Date(`${nx}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {list.length > limit && (
          <button onClick={() => setLimit((l) => l + 120)} className="w-full border-t border-white/70 py-3 text-sm text-lagoon-700 hover:bg-white/50">
            Mostrar mais ({(list.length - limit).toLocaleString("pt-BR")})
          </button>
        )}
      </div>

      <AnimatePresence>
        {open && <PatientDrawer key={open} id={open} data={data} onClose={() => setOpen(null)} />}
      </AnimatePresence>
    </div>
  );
}

function PatientDrawer({ id, data, onClose }: { id: string; data: PortalData; onClose: () => void }) {
  const { w } = useSegText();
  const router = useRouter();
  const secretary = data.me.role === "secretary";
  const isNew = id === "new";
  // Demonstração: a ficha vem dos exemplos; banco: carrega pela sessão do link.
  const sample = data.demo && !isNew ? data.schedule.patients.find((x) => x.id === id) : undefined;
  const [p, setP] = useState<PortalPatientDetail | null>(() => sample ? {
    id, name: sample.name, phone: sample.phone, email: "", birthDate: null, gender: sample.gender, cpf: null, source: null, occupation: null,
    notes: sample.notes, alerts: sample.tags, createdAt: sample.since, address: {},
    history: sample.history.map((h) => ({ at: `${h.date}T12:00:00`, procedure: h.procedure, professional: "", status: "done", isReturn: false })),
  } : null);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({ name: sample?.name ?? "", phone: sample?.phone ?? "", email: "", birthDate: "", notes: sample?.notes ?? "" });
  const [pending, start] = useTransition();

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onClose]);

  useEffect(() => {
    if (isNew || data.demo) return;
    let alive = true;
    staffPatientDetail(data.token, id).then((r) => {
      if (!alive) return;
      if (!r.ok || !r.patient) { setErr(r.error ?? "Não foi possível abrir."); return; }
      setP(r.patient);
      setForm({ name: r.patient.name, phone: r.patient.phone, email: r.patient.email, birthDate: r.patient.birthDate ?? "", notes: r.patient.notes });
    }).catch(() => alive && setErr("Sem conexão."));
    return () => { alive = false; };
  }, [id, isNew, data.demo, data.token]);

  const save = () => {
    setErr(null); setSaved(false);
    if (data.demo) { setSaved(true); return; }
    start(async () => {
      const r = await staffSavePatient(data.token, { id: isNew ? undefined : id, ...form }).catch(() => ({ ok: false, error: "Sem conexão." }));
      if (!r.ok) { setErr(r.error ?? "Não foi possível salvar."); return; }
      setSaved(true);
      router.refresh();
      if (isNew) onClose();
    });
  };

  const a = age(p?.birthDate ?? null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setForm((f) => ({ ...f, [k]: e.target.value })); setSaved(false); };

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-50 bg-lagoon-900/25 backdrop-blur-[2px]" />
      <motion.aside initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 32 }}
        data-lenis-prevent role="dialog" aria-modal="true" aria-label={isNew ? w("Novo paciente") : w("Ficha da paciente")}
        className="fixed inset-y-2 right-2 z-50 flex w-[min(460px,calc(100vw-1rem))] flex-col overflow-hidden rounded-[2rem] bg-gradient-to-b from-white to-pearl-100 shadow-2xl ring-1 ring-white">
        <div className="flex items-start justify-between gap-3 border-b border-silver-100 p-5">
          <div className="min-w-0">
            <p className="font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute">{isNew ? "Cadastro" : "Ficha"}</p>
            <p className="mt-1 truncate text-2xl font-light tracking-[-0.03em] text-ink">{isNew ? w("Novo paciente") : p?.name ?? "Carregando…"}</p>
            {!isNew && p && <p className="text-sm text-ink-mute">{[a !== null ? `${a} anos` : null, p.source, p.createdAt ? `desde ${new Date(p.createdAt).toLocaleDateString("pt-BR", { month: "short", year: "numeric" })}` : null].filter(Boolean).join(" · ")}</p>}
          </div>
          <button onClick={onClose} className="lx-btn-pearl flex h-9 w-9 shrink-0 items-center justify-center rounded-full" aria-label="Fechar"><X className="h-4 w-4" /></button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {err && <p className="rounded-2xl bg-rose-50 px-4 py-2 text-sm text-rose-700 ring-1 ring-rose-200">{w(err)}</p>}

          {!isNew && p && (
            <>
              {p.alerts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {p.alerts.map((t) => <span key={t} className="flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs text-rose-700 ring-1 ring-rose-200"><AlertTriangle className="h-3 w-3" />{t}</span>)}
                </div>
              )}
              {p.phone && (
                <div className="flex gap-2">
                  <a href={`tel:${p.phone}`} className="lx-btn-pearl flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-sm text-ink-soft"><Phone className="h-4 w-4" /> Ligar</a>
                  <a href={`https://wa.me/${normalizeWhatsapp(p.phone)}`} target="_blank" rel="noreferrer" className="lx-btn flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-sm"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
                </div>
              )}
            </>
          )}

          {(isNew || p) && (
            <div className="space-y-3">
              <Field label="Nome"><input className={inputCls} value={form.name} onChange={set("name")} disabled={!secretary} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Telefone"><input className={inputCls} value={form.phone} onChange={set("phone")} disabled={!secretary} inputMode="tel" /></Field>
                <Field label="Nascimento"><input type="date" className={inputCls} value={form.birthDate} onChange={set("birthDate")} disabled={!secretary} /></Field>
              </div>
              <Field label="E-mail"><input type="email" className={inputCls} value={form.email} onChange={set("email")} disabled={!secretary} /></Field>
              {secretary && p?.cpf && <Field label="CPF"><input className={inputCls} value={p.cpf} disabled /></Field>}
              {!isNew && p && Object.keys(p.address).length > 0 && (
                <Field label="Endereço"><p className="rounded-xl bg-white/60 px-3 py-2.5 text-sm text-ink-soft ring-1 ring-silver-200">{Object.values(p.address).join(", ")}</p></Field>
              )}
              <Field label="Observações"><textarea rows={3} className={cn(inputCls, "resize-none")} value={form.notes} onChange={set("notes")} placeholder="Preferências, horários, lembretes…" /></Field>
              <button onClick={save} disabled={pending || !form.name.trim()} className="lx-btn flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-medium disabled:opacity-60">
                <Save className="h-4 w-4" /> {pending ? "Salvando…" : saved ? "Salvo" : isNew ? w("Cadastrar paciente") : "Salvar alterações"}
              </button>
            </div>
          )}

          {!isNew && p && (
            <div>
              <p className="flex items-center gap-1.5 font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute"><CalendarDays className="h-3 w-3" /> Histórico na agenda</p>
              {p.history.length === 0 ? <p className="mt-2 text-sm text-ink-mute">Sem horários registrados.</p> : (
                <ol className="mt-3 space-y-2">
                  {p.history.map((h, i) => (
                    <li key={i} className="flex items-start gap-3 rounded-2xl bg-white/70 px-3 py-2.5 ring-1 ring-silver-100">
                      <span className="w-14 shrink-0 font-spec text-[11px] leading-5 text-lagoon-700">{new Date(h.at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" })}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-ink">{h.procedure}{h.isReturn ? " · retorno" : ""}</span>
                        <span className="block truncate text-xs text-ink-mute">{[h.professional, STATUS[h.status] ?? h.status].filter(Boolean).join(" · ")}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      </motion.aside>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-xs text-ink-mute">{label}</span>{children}</label>;
}
