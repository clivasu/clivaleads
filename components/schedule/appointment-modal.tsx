"use client";

import { useEffect, useMemo, useState } from "react";
import { X, Plus, Trash2, Settings2, UserRound, Sparkles, AlertTriangle, Pencil, Check } from "lucide-react";
import type { Appt, Doctor, LeadPick, Patient, Procedure, Status } from "@/lib/demo-schedule";
import { patients as demoPatients, STATUS_META, DAY_START, DAY_END, fmtHour, PROC_COLORS } from "@/lib/demo-schedule";
import { useSegText } from "@/components/i18n/provider";
import { TourTip, useTourText } from "@/components/schedule/agenda-tour";

export interface ApptDraft {
  id?: string;
  patientName: string;
  procedure: string;
  doctorId: string;
  date: string;
  start: number;
  duration: number; // minutos
  status: Status;
  isReturn: boolean;
  patientId?: string; // paciente escolhido na busca
  leadId?: string;    // lead escolhido na busca (vira paciente; lead fica "agendado")
  phone?: string;
}

const inputCls = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none";

const slots: number[] = [];
for (let h = DAY_START; h < DAY_END; h += 0.5) slots.push(h);

export function AppointmentModal({
  initial, doctors, procedures, patients = demoPatients, leads = [], onClose, onSave, onDelete,
  onAddDoctor, onDeleteDoctor, onRenameDoctor, onAddProcedure, onDeleteProcedure, tour,
}: {
  tour?: { onSkip: () => void }; // tutorial da agenda: passos 2 e 3
  patients?: Patient[];
  leads?: LeadPick[];
  initial: Partial<ApptDraft> & { id?: string };
  doctors: Doctor[];
  procedures: Procedure[];
  onClose: () => void;
  onSave: (d: ApptDraft) => void;
  onDelete?: () => void;
  // Sem estes (área da equipe): a lista vem pronta e não aparece "Gerenciar".
  onAddDoctor?: (name: string) => void;
  onDeleteDoctor?: (id: string) => void;
  onRenameDoctor?: (id: string, name: string) => void;
  onAddProcedure?: (name: string, color: string) => void;
  onDeleteProcedure?: (name: string) => void;
}) {
  const canManage = Boolean(onAddDoctor && onDeleteDoctor && onAddProcedure && onDeleteProcedure);
  const { w } = useSegText();
  const [d, setD] = useState<ApptDraft>({
    patientName: initial.patientName ?? "",
    procedure: initial.procedure ?? procedures[0]?.name ?? "",
    doctorId: initial.doctorId ?? doctors[0]?.id ?? "",
    date: initial.date ?? new Date().toISOString().slice(0, 10),
    start: initial.start ?? 9,
    duration: initial.duration ?? 60,
    status: initial.status ?? "registered",
    isReturn: initial.isReturn ?? false,
    patientId: initial.patientId,
    leadId: initial.leadId,
    phone: initial.phone,
  });
  const [pickOpen, setPickOpen] = useState(false);
  const [nameDone, setNameDone] = useState(false);
  const term = d.patientName.trim().toLowerCase();
  const digits = term.replace(/\D/g, "");
  const match = (name: string, phone: string) => !term || name.toLowerCase().includes(term) || (digits.length >= 3 && phone.includes(digits));
  const patientHits = useMemo(() => patients.filter((p) => !p.id.startsWith("nome:") && match(p.name, p.phone)).slice(0, 6),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patients, term]);
  const leadHits = useMemo(() => leads.filter((l) => match(l.name, l.phone)).slice(0, 8),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [leads, term]);
  const linkedLead = d.leadId ? leads.find((l) => l.id === d.leadId) : null;
  const linkedPatient = d.patientId ? patients.find((p) => p.id === d.patientId) : null;

  // Lead escolhido: preenche nome, telefone, procedimento (se existir na Agenda) e duração.
  const pickLead = (l: LeadPick) => {
    const proc = procedures.find((p) => p.name.toLowerCase() === (l.procedure ?? "").toLowerCase());
    setD((prev) => ({
      ...prev, patientName: l.name, phone: l.phone, leadId: l.id, patientId: undefined,
      ...(proc ? { procedure: proc.name, ...(proc.duration ? { duration: proc.duration } : {}) } : {}),
      isReturn: false,
    }));
    setPickOpen(false);
    setNameDone(true);
  };
  const pickPatient = (p: Patient) => {
    setD((prev) => ({ ...prev, patientName: p.name, phone: p.phone, patientId: p.id, leadId: undefined, isReturn: true }));
    setPickOpen(false);
    setNameDone(true);
  };
  const set = (p: Partial<ApptDraft>) => setD((prev) => ({ ...prev, ...p }));
  const isEdit = Boolean(initial.id);

  // Sem profissionais/procedimentos cadastrados: já abre o cadastro.
  const [manageDocs, setManageDocs] = useState(canManage && doctors.length === 0);
  const [manageProcs, setManageProcs] = useState(canManage && procedures.length === 0);
  // Seleciona automaticamente o que acabou de ser cadastrado.
  useEffect(() => {
    if (doctors.length && !doctors.some((x) => x.id === d.doctorId)) setD((p) => ({ ...p, doctorId: doctors[doctors.length - 1].id }));
  }, [doctors, d.doctorId]);
  useEffect(() => {
    if (procedures.length && !procedures.some((x) => x.name === d.procedure)) setD((p) => ({ ...p, procedure: procedures[procedures.length - 1].name }));
  }, [procedures, d.procedure]);
  const ready = Boolean(d.patientName.trim()) && doctors.some((x) => x.id === d.doctorId) && procedures.some((x) => x.name === d.procedure);
  // Tutorial: passo 2 até ter nome e procedimento; depois passo 3 (Agendar).
  const tt = useTourText();
  // (só depois de escolher o paciente ou sair do campo, para o aviso não
  // trocar enquanto a pessoa digita)
  const tourStep = tour ? (ready && nameDone ? 3 : 2) : 0;
  const tip = tourStep === 2 ? tt.s2 : tt.s3;
  const [newDoc, setNewDoc] = useState("");
  const [editDoc, setEditDoc] = useState<{ id: string; name: string } | null>(null);
  const saveDocName = () => {
    if (editDoc && editDoc.name.trim()) onRenameDoctor?.(editDoc.id, editDoc.name);
    setEditDoc(null);
  };
  const [newProc, setNewProc] = useState("");
  const [newProcColor, setNewProcColor] = useState(PROC_COLORS[0]);

  const addDoc = () => {
    if (!newDoc.trim()) return;
    onAddDoctor?.(newDoc.trim());
    setNewDoc("");
  };
  const addProc = () => {
    if (!newProc.trim()) return;
    onAddProcedure?.(newProc.trim(), newProcColor);
    setD((prev) => ({ ...prev, procedure: newProc.trim() }));
    setNewProc("");
    setNewProcColor(PROC_COLORS[(PROC_COLORS.indexOf(newProcColor) + 1) % PROC_COLORS.length]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4" onClick={onClose}>
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {tourStep > 0 && (
          <TourTip step={tourStep as 2 | 3} title={tip.title} body={tip.body} onSkip={tour!.onSkip} arrow="left"
            className={`absolute left-full ml-5 hidden xl:block ${tourStep === 2 ? "top-24" : "bottom-3"}`} />
        )}
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">{isEdit ? "Editar agendamento" : "Novo agendamento"}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">
          {tourStep === 2 && <TourTip step={2} title={tip.title} body={tip.body} onSkip={tour!.onSkip} className="mb-4 w-full xl:hidden" />}
          <div className="relative mb-3">
            <span className="mb-1 block text-xs font-medium text-slate-500">{w("Paciente")}</span>
            <input
              className={`${inputCls}${tourStep === 2 && !d.patientName.trim() ? " border-emerald-400 ring-4 ring-emerald-100" : ""}`}
              value={d.patientName}
              onFocus={() => setPickOpen(true)}
              onBlur={(e) => { const has = Boolean(e.target.value.trim()); setTimeout(() => { setPickOpen(false); if (has) setNameDone(true); }, 150); }}
              onChange={(e) => { set({ patientName: e.target.value, patientId: undefined, leadId: undefined }); setPickOpen(true); }}
              placeholder={w("Buscar paciente ou lead (nome ou telefone)")}
              role="combobox" aria-expanded={pickOpen} aria-controls="appt-patient-list" aria-autocomplete="list"
            />
            {(linkedLead || linkedPatient) && (
              <div className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-800">
                {linkedLead ? <Sparkles className="h-3.5 w-3.5" /> : <UserRound className="h-3.5 w-3.5" />}
                <span className="min-w-0 flex-1 truncate">
                  {linkedLead ? `Lead do funil · ${linkedLead.procedure ?? "sem procedimento"} · interesse ${linkedLead.score}` : `${w("Paciente")} cadastrado${linkedPatient?.phone ? ` · ${linkedPatient.phone}` : ""}`}
                </span>
                {linkedPatient && linkedPatient.tags.length > 0 && <span title={linkedPatient.tags.join(" · ")} className="flex items-center gap-0.5 font-semibold text-rose-600"><AlertTriangle className="h-3.5 w-3.5" /> {linkedPatient.tags.length}</span>}
                <button type="button" onClick={() => set({ patientId: undefined, leadId: undefined })} className="rounded p-0.5 hover:bg-emerald-100" aria-label="Desvincular"><X className="h-3 w-3" /></button>
              </div>
            )}
            {pickOpen && (patientHits.length > 0 || leadHits.length > 0) && (
              <div id="appt-patient-list" role="listbox" className="absolute left-0 right-0 z-10 mt-1 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                {leadHits.length > 0 && <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Leads dos funis (a agendar)</p>}
                {leadHits.map((l) => (
                  <button key={l.id} type="button" role="option" aria-selected={d.leadId === l.id} onMouseDown={(e) => e.preventDefault()} onClick={() => pickLead(l)}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-emerald-50">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600"><Sparkles className="h-3.5 w-3.5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">{l.name}</span>
                      <span className="block truncate text-[11px] text-slate-500">{l.procedure ?? "—"} · {new Date(l.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</span>
                    </span>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${l.score >= 61 ? "bg-emerald-50 text-emerald-700" : l.score >= 31 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>{l.score}</span>
                  </button>
                ))}
                {patientHits.length > 0 && <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{w("Pacientes")}</p>}
                {patientHits.map((p) => (
                  <button key={p.id} type="button" role="option" aria-selected={d.patientId === p.id} onMouseDown={(e) => e.preventDefault()} onClick={() => pickPatient(p)}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-emerald-50">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><UserRound className="h-3.5 w-3.5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">{p.name}</span>
                      {p.phone && <span className="block truncate text-[11px] text-slate-500">{p.phone}</span>}
                    </span>
                    {p.tags.length > 0 && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-label="Tem alerta de saúde" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Procedimento + gerenciar */}
          <div className="mb-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Procedimento</span>
              {canManage && (
                <button type="button" onClick={() => setManageProcs((s) => !s)} className="flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700">
                  <Settings2 className="h-3.5 w-3.5" /> Gerenciar
                </button>
              )}
            </div>
            <select className={inputCls} value={d.procedure} onChange={(e) => set({ procedure: e.target.value })}>
              {procedures.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
            </select>
            {manageProcs && (
              <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="flex max-h-36 flex-col gap-1 overflow-y-auto">
                  {procedures.map((p) => (
                    <div key={p.name} className="flex items-center gap-2 rounded-md bg-white px-2 py-1.5 text-sm">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: p.color }} />
                      <span className="flex-1 truncate text-slate-700">{p.name}</span>
                      <button type="button" onClick={() => onDeleteProcedure?.(p.name)} disabled={procedures.length <= 1} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30" aria-label="Remover procedimento">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input type="color" value={newProcColor} onChange={(e) => setNewProcColor(e.target.value)} className="h-8 w-8 shrink-0 cursor-pointer rounded border border-slate-200 bg-white p-0.5" aria-label="Cor do procedimento" />
                  <input className={inputCls} value={newProc} onChange={(e) => setNewProc(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addProc())} placeholder="Novo procedimento" />
                  <button type="button" onClick={addProc} className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600">
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Profissional + gerenciar */}
          <div className="mb-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Profissional</span>
              {canManage && (
                <button type="button" onClick={() => setManageDocs((s) => !s)} className="flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700">
                  <Settings2 className="h-3.5 w-3.5" /> Gerenciar
                </button>
              )}
            </div>
            <select className={inputCls} value={d.doctorId} onChange={(e) => set({ doctorId: e.target.value })}>
              {doctors.map((doc) => <option key={doc.id} value={doc.id}>{doc.name}</option>)}
            </select>
            {manageDocs && (
              <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="flex max-h-36 flex-col gap-1 overflow-y-auto">
                  {doctors.map((doc) => (
                    <div key={doc.id} className="flex items-center gap-2 rounded-md bg-white px-2 py-1.5 text-sm">
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${doc.avatarColor}`}>{doc.initials}</span>
                      {editDoc?.id === doc.id ? (
                        <>
                          <input autoFocus value={editDoc.name} maxLength={120} aria-label="Nome do profissional"
                            onChange={(e) => setEditDoc({ id: doc.id, name: e.target.value })}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); saveDocName(); } if (e.key === "Escape") { e.stopPropagation(); setEditDoc(null); } }}
                            className="min-w-0 flex-1 rounded-md border border-emerald-300 px-2 py-0.5 text-sm text-slate-800 focus:outline-none" />
                          <button type="button" onClick={saveDocName} disabled={!editDoc.name.trim()} className="rounded p-1 text-emerald-600 hover:bg-emerald-50 disabled:opacity-30" aria-label="Salvar nome">
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="flex-1 truncate text-slate-700">{doc.name}</span>
                          {onRenameDoctor && (
                            <button type="button" onClick={() => setEditDoc({ id: doc.id, name: doc.name })} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={`Editar o nome de ${doc.name}`}>
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      )}
                      <button type="button" onClick={() => onDeleteDoctor?.(doc.id)} disabled={doctors.length <= 1} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30" aria-label="Remover profissional">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input className={inputCls} value={newDoc} onChange={(e) => setNewDoc(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addDoc())} placeholder="Nome do profissional" />
                  <button type="button" onClick={addDoc} className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600">
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mb-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-500">Data</span>
              <input type="date" className={inputCls} value={d.date} onChange={(e) => set({ date: e.target.value })} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-500">Início</span>
              <select className={inputCls} value={d.start} onChange={(e) => set({ start: Number(e.target.value) })}>
                {slots.map((s) => <option key={s} value={s}>{fmtHour(s)}</option>)}
              </select>
            </label>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-500">Duração</span>
              <select className={inputCls} value={d.duration} onChange={(e) => set({ duration: Number(e.target.value) })}>
                {[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-500">Status</span>
              <select className={inputCls} value={d.status} onChange={(e) => set({ status: e.target.value as Status })}>
                {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={d.isReturn} onChange={(e) => set({ isReturn: e.target.checked })} className="h-4 w-4 accent-emerald-500" />
            É um retorno
          </label>
        </div>

        {tourStep === 3 && <div className="px-4 pt-3 xl:hidden"><TourTip step={3} title={tip.title} body={tip.body} onSkip={tour!.onSkip} className="w-full" /></div>}
        <div className="flex items-center justify-between gap-2 border-t p-4">
          {isEdit && onDelete ? (
            <button onClick={onDelete} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50">Excluir</button>
          ) : <span />}
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-lg border px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancelar</button>
            <button
              onClick={() => ready && onSave(d)}
              disabled={!ready}
              className={`rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-40${tourStep === 3 ? " ring-4 ring-emerald-200" : ""}`}
            >
              {isEdit ? "Salvar" : "Agendar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function draftToAppt(d: ApptDraft, patientId: string, id: string): Appt {
  return {
    id, doctorId: d.doctorId, patientId, procedure: d.procedure, date: d.date,
    start: d.start, end: d.start + d.duration / 60, status: d.status, isReturn: d.isReturn,
  };
}
