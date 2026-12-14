"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Copy, KeyRound, Lock, Pause, Play, Plus, Stethoscope, Trash2, UserRound, Users, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createStaffAccess, deleteStaffAccess, regenerateStaffCode, setStaffActive } from "@/lib/actions/staff";
import type { StaffAdmin, StaffRow } from "@/lib/data/staff";
import { cn } from "@/lib/utils";
import { useSegText } from "@/components/i18n/provider";

const cls = "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-emerald-400 focus:outline-none";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" onClick={() => { navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1800); }); }}
      className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
      {ok ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />} {ok ? "Copiado" : label}
    </button>
  );
}

// Link e código aparecem juntos só aqui, uma vez. Depois o código não é mostrado de novo.
function Reveal({ name, link, code, onClose }: { name: string; link?: string; code: string; onClose: () => void }) {
  return (
    <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-slate-800">Acesso de {name}</p>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Fechar"><X className="h-4 w-4" /></button>
      </div>
      {link && (
        <div className="mt-3">
          <p className="text-xs font-medium text-slate-500">Link</p>
          <div className="mt-1 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-3 py-2 text-xs text-slate-700 ring-1 ring-slate-200">{link}</code>
            <CopyButton text={link} label="Copiar link" />
          </div>
        </div>
      )}
      <div className="mt-3">
        <p className="text-xs font-medium text-slate-500">Código</p>
        <div className="mt-1 flex items-center gap-2">
          <code className="rounded-lg bg-white px-4 py-2 font-mono text-xl tracking-[0.3em] text-slate-900 ring-1 ring-slate-200">{code}</code>
          <CopyButton text={code} label="Copiar código" />
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">Anote ou envie agora: o código não aparece de novo. Por segurança, mande o link e o código em mensagens separadas.</p>
    </div>
  );
}

export function StaffAccessCard({ data, baseUrl }: { data: StaffAdmin; baseUrl: string }) {
  const { w } = useSegText();
  const [rows, setRows] = useState<StaffRow[]>(data.rows);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", role: "secretary" as StaffRow["role"], professionalId: data.pros[0]?.id ?? "", sellerId: "" });
  const [reveal, setReveal] = useState<{ name: string; link?: string; code: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [now] = useState(() => Date.now());
  const linkOf = (token: string) => `${baseUrl}/equipe/${token}`;
  const proName = (id: string | null) => data.pros.find((p) => p.id === id)?.name ?? "Profissional";

  const header = (
    <CardHeader>
      <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5 text-emerald-600" /> Acesso da equipe</CardTitle>
      <p className="text-sm text-slate-500">
        {w("Cada secretária e cada profissional recebe um link próprio e entra com um código de 6 números. A secretária vê a agenda de todos, os pacientes, os leads e os funis. O profissional vê só a própria agenda e os pacientes dele. Vendas, Ecossistema e configurações ficam só com você.")}
      </p>
    </CardHeader>
  );

  if (!data.allowed) {
    return (
      <Card className="mb-6">
        {header}
        <CardContent>
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <Lock className="h-5 w-5 shrink-0 text-slate-400" />
            <p className="flex-1 text-sm text-slate-600">Escolha um plano para liberar a área da equipe.</p>
            <Link href="/settings/plano" className="shrink-0 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-600">Ver planos</Link>
          </div>
        </CardContent>
      </Card>
    );
  }
  if (!data.available) {
    return <Card className="mb-6">{header}<CardContent><p className="text-sm text-slate-500">Disponível depois da atualização do banco (migration 0023).</p></CardContent></Card>;
  }

  const activeN = rows.filter((r) => r.active).length;
  const full = data.seats !== null && activeN >= data.seats;

  const create = () => start(async () => {
    setMsg(null);
    const r = await createStaffAccess({
      name: form.name, role: form.role,
      professionalId: form.role === "professional" ? form.professionalId || null : null,
      sellerId: form.role === "secretary" ? form.sellerId || null : null,
    });
    if (!r.ok || !r.id || !r.token || !r.code) { setMsg(r.error ?? "Não foi possível criar."); return; }
    setRows((x) => [...x, {
      id: r.id!, name: form.name.trim(), role: form.role, professionalId: form.role === "professional" ? form.professionalId : null,
      sellerId: form.role === "secretary" ? form.sellerId || null : null, token: r.token!, active: true, lastLoginAt: null, lockedUntil: null, createdAt: new Date().toISOString(),
    }]);
    setReveal({ name: form.name.trim(), link: linkOf(r.token), code: r.code });
    setForm((f) => ({ ...f, name: "", sellerId: "" }));
    setAdding(false);
  });

  const newCode = (row: StaffRow) => start(async () => {
    setMsg(null);
    const r = await regenerateStaffCode(row.id);
    if (!r.ok || !r.code) { setMsg(r.error ?? "Não foi possível gerar."); return; }
    setRows((x) => x.map((y) => (y.id === row.id ? { ...y, lockedUntil: null } : y)));
    setReveal({ name: row.name, code: r.code });
  });

  const toggle = (row: StaffRow) => start(async () => {
    setMsg(null);
    const r = await setStaffActive(row.id, !row.active);
    if (!r.ok) { setMsg(r.error ?? "Não foi possível salvar."); return; }
    setRows((x) => x.map((y) => (y.id === row.id ? { ...y, active: !row.active } : y)));
  });

  const remove = (row: StaffRow) => {
    if (!confirm(`Apagar o acesso de ${row.name}? O link para de funcionar na hora.`)) return;
    start(async () => {
      setMsg(null);
      const r = await deleteStaffAccess(row.id);
      if (!r.ok) { setMsg(r.error ?? "Não foi possível apagar."); return; }
      setRows((x) => x.filter((y) => y.id !== row.id));
    });
  };

  return (
    <Card className="mb-6">
      {header}
      <CardContent>
        {reveal && <Reveal {...reveal} onClose={() => setReveal(null)} />}
        {msg && <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{msg}</p>}

        {data.seats !== null && (
          <p className="mb-3 flex items-center gap-2 text-xs text-slate-500">
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold tabular-nums text-slate-700">{activeN} de {data.seats}</span>
            {data.seats === 1 ? "acesso ativo no seu plano" : "acessos ativos no seu plano"}
          </p>
        )}
        {rows.length === 0 && !adding && <p className="mb-3 text-sm text-slate-500">Nenhum acesso criado ainda.</p>}
        <ul className="space-y-2">
          {rows.map((row) => {
            const locked = row.lockedUntil && Date.parse(row.lockedUntil) > now;
            return (
              <li key={row.id} className={cn("rounded-xl border p-3", row.active ? "border-slate-200 bg-white" : "border-slate-200 bg-slate-50")}>
                <div className="flex items-center gap-3">
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", row.role === "secretary" ? "bg-sky-100 text-sky-700" : "bg-violet-100 text-violet-700")}>
                    {row.role === "secretary" ? <UserRound className="h-4 w-4" /> : <Stethoscope className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-sm font-semibold", row.active ? "text-slate-800" : "text-slate-400")}>{row.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {row.role === "secretary" ? "Secretária · agenda de todos" : `Profissional · ${proName(row.professionalId)}`}
                      {" · "}{!row.active ? "pausado" : locked ? "travado por tentativas" : row.lastLoginAt ? `entrou ${new Date(row.lastLoginAt).toLocaleDateString("pt-BR")}` : "ainda não entrou"}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton text={linkOf(row.token)} label="Copiar link" />
                  <button disabled={pending} onClick={() => newCode(row)} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
                    <KeyRound className="h-3.5 w-3.5" /> Novo código
                  </button>
                  <button disabled={pending} onClick={() => toggle(row)} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
                    {row.active ? <><Pause className="h-3.5 w-3.5" /> Pausar</> : <><Play className="h-3.5 w-3.5" /> Reativar</>}
                  </button>
                  <button disabled={pending} onClick={() => remove(row)} className="ml-auto flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Apagar acesso de ${row.name}`}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {!data.canManage ? (
          <p className="mt-3 text-xs text-slate-500">Só o dono ou um admin da clínica cria acessos.</p>
        ) : adding ? (
          <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="grid grid-cols-2 gap-2">
              {(["secretary", "professional"] as const).map((r) => (
                <button key={r} type="button" onClick={() => setForm((f) => ({ ...f, role: r }))}
                  className={cn("rounded-lg border px-3 py-2 text-sm font-medium", form.role === r ? "border-emerald-400 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-white text-slate-600")}>
                  {r === "secretary" ? "Secretária" : "Profissional"}
                </button>
              ))}
            </div>
            <label className="block"><span className="mb-1 block text-xs font-medium text-slate-500">Nome</span>
              <input className={cls} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder={form.role === "secretary" ? "Ex.: Fernanda" : "Ex.: Dra. Helena"} maxLength={80} />
            </label>
            {form.role === "professional" ? (
              <label className="block"><span className="mb-1 block text-xs font-medium text-slate-500">Agenda de qual profissional</span>
                {data.pros.length === 0
                  ? <p className="text-sm text-slate-500">Cadastre o profissional na Agenda primeiro.</p>
                  : <select className={cls} value={form.professionalId} onChange={(e) => setForm((f) => ({ ...f, professionalId: e.target.value }))}>
                      {data.pros.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>}
              </label>
            ) : data.sellers.length > 0 && (
              <label className="block"><span className="mb-1 block text-xs font-medium text-slate-500">Quem ela é na equipe de vendas (opcional)</span>
                <select className={cls} value={form.sellerId} onChange={(e) => setForm((f) => ({ ...f, sellerId: e.target.value }))}>
                  <option value="">Não ligar</option>
                  {data.sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <span className="mt-1 block text-xs text-slate-400">Os horários que ela marcar contam para ela no Ecossistema.</span>
              </label>
            )}
            <div className="flex gap-2">
              <button disabled={pending || !form.name.trim() || (form.role === "professional" && !form.professionalId)} onClick={create}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50">
                <KeyRound className="h-4 w-4" /> {pending ? "Criando…" : "Criar link e código"}
              </button>
              <button onClick={() => setAdding(false)} className="rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100">Cancelar</button>
            </div>
          </div>
        ) : full ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="flex-1 text-sm text-slate-600">Seu plano libera {data.seats === 1 ? "1 acesso" : `${data.seats} acessos`} da equipe. Pause um acesso ou mude de plano para ter mais.</p>
            <Link href="/settings/plano" className="shrink-0 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-600">Ver planos</Link>
          </div>
        ) : (
          <button onClick={() => { setAdding(true); setReveal(null); }} className="mt-3 flex items-center gap-1.5 rounded-lg border border-dashed border-emerald-300 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50">
            <Plus className="h-4 w-4" /> Novo acesso
          </button>
        )}
      </CardContent>
    </Card>
  );
}
