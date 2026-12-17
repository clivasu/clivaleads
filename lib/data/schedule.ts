import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { fromTimestamp } from "@/lib/schedule-time";
import { AVATAR_COLORS, initialsFrom, type Appt, type Block, type Doctor, type LeadPick, type Patient, type Procedure, type Status } from "@/lib/demo-schedule";
import { cleanAnamnesis, healthAlerts } from "@/lib/patients";
import { fetchAll } from "@/lib/data/paged";

// Agenda da clínica vinda do banco (0012), no formato que a tela já usa.
export interface ScheduleData {
  available: boolean; // false = tabelas ainda não existem (migration 0012 pendente)
  docs: Doctor[];
  procs: Procedure[];
  patients: Patient[];
  appts: Appt[];
  leads: LeadPick[]; // leads recentes ainda não agendados
  blocks: Block[];    // bloqueios e lembretes (0029)
  blocksAvailable: boolean; // false = 0029 ainda não aplicada
}

const EMPTY: ScheduleData = { available: false, docs: [], procs: [], patients: [], appts: [], leads: [], blocks: [], blocksAvailable: false };
const missing = (code?: string) => code === "42P01" || code === "PGRST205";

export interface ScheduleScope {
  professionalId?: string; // só a agenda deste profissional (área da equipe)
  withLeads?: boolean;     // leads dos funis para agendar (padrão: sim)
}

type Db = Awaited<ReturnType<typeof createClient>>;
const nextDay = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);

// Janela carregada: 45 dias para trás e 120 para frente, em páginas de 1.000
// (agendas cheias passam de mil horários por mês).
export async function getScheduleData(orgId: string, db?: Db, scope: ScheduleScope = {}): Promise<ScheduleData> {
  if (!isSupabaseConfigured) return EMPTY;
  const supabase = db ?? (await createClient());
  const from = new Date(Date.now() - 45 * 86400000).toISOString();
  const to = new Date(Date.now() + 120 * 86400000).toISOString();
  const pro = scope.professionalId;

  const [profs, procs, appts, leads, blocks] = await Promise.all([
    supabase.from("schedule_professionals").select("id, name, initials, avatar_color, active").eq("organization_id", orgId).order("created_at"),
    supabase.from("schedule_procedures").select("*").eq("organization_id", orgId).order("created_at"),
    fetchAll<{ id: string; professional_id: string; patient_id: string | null; patient_name: string; procedure_name: string; starts_at: string; ends_at: string; status: string; is_return: boolean }>((c) => {
      let q = supabase.from("schedule_appointments")
        .select("id, professional_id, patient_id, patient_name, procedure_name, starts_at, ends_at, status, is_return", c ? { count: "exact" } : undefined)
        .eq("organization_id", orgId).gte("starts_at", from).lte("starts_at", to);
      if (pro) q = q.eq("professional_id", pro);
      return q.order("starts_at").order("id");
    }, 30000),
    scope.withLeads === false ? Promise.resolve({ data: [], error: null }) : supabase.from("lead_sessions").select("id, name, phone, procedure, score, created_at")
      .eq("organization_id", orgId).in("status", ["new", "qualified", "whatsapp"]).not("name", "is", null)
      .order("created_at", { ascending: false }).limit(300),
    (() => {
      let q = supabase.from("schedule_blocks").select("id, kind, title, professional_id, starts_at, ends_at, all_day, notes")
        .eq("organization_id", orgId).gte("ends_at", from).lte("starts_at", to);
      if (pro) q = q.or(`professional_id.is.null,professional_id.eq.${pro}`);
      return q.order("starts_at").limit(2000);
    })(),
  ]);
  if ([profs, procs].some((r) => r.error && missing(r.error.code)) || (appts.error && missing(appts.error.code))) return EMPTY;
  const apptRows = appts.rows;

  // Profissional: só as pacientes que ele atende. Clínica: todas (em páginas).
  const pats = pro
    ? await (async () => {
        const ids = [...new Set(apptRows.map((a) => a.patient_id).filter(Boolean) as string[])];
        const out: Record<string, unknown>[] = [];
        for (let i = 0; i < ids.length; i += 300) {
          const { data } = await supabase.from("schedule_patients").select("*").eq("organization_id", orgId).in("id", ids.slice(i, i + 300));
          out.push(...((data ?? []) as Record<string, unknown>[]));
        }
        return { rows: out.sort((a, b) => String(a.name).localeCompare(String(b.name), "pt-BR")), error: null };
      })()
    : await fetchAll<Record<string, unknown>>((c) => supabase.from("schedule_patients").select("*", c ? { count: "exact" } : undefined)
        .eq("organization_id", orgId).order("name").order("id"), 20000);

  // tags = alertas de saúde da ficha (alergia, gestante…), mostrados na Agenda.
  const patients: Patient[] = pats.rows.map((p) => ({
    id: p.id as string, name: p.name as string, phone: (p.phone as string) ?? "", age: 0, gender: "F", since: String(p.created_at).slice(0, 10),
    tags: healthAlerts(cleanAnamnesis(p.anamnesis)), notes: (p.notes as string) ?? "", history: [],
  }));
  // Agendamento sem paciente vinculado (ex.: paciente removido): paciente só de exibição.
  for (const a of apptRows) {
    if (!a.patient_id) patients.push({ id: `nome:${a.id}`, name: a.patient_name, phone: "", age: 0, gender: "F", since: "", tags: [], notes: "", history: [] });
  }

  return {
    available: true,
    docs: (profs.data ?? []).filter((d) => d.active && (!pro || d.id === pro)).map((d, i) => ({
      id: d.id, name: d.name, initials: d.initials || initialsFrom(d.name), avatarColor: d.avatar_color || AVATAR_COLORS[i % AVATAR_COLORS.length],
    })),
    procs: ((procs.data ?? []) as { name: string; color: string; duration_min?: number }[]).map((p) => ({ name: p.name, color: p.color, duration: p.duration_min })),
    leads: ((leads.data ?? []) as { id: string; name: string | null; phone: string | null; procedure: string | null; score: number; created_at: string }[])
      .filter((l) => l.name).map((l) => ({ id: l.id, name: l.name!, phone: l.phone ?? "", procedure: l.procedure, score: l.score ?? 0, created_at: l.created_at })),
    patients,
    blocksAvailable: !blocks.error,
    blocks: ((blocks.data ?? []) as { id: string; kind: "block" | "reminder"; title: string; professional_id: string | null; starts_at: string; ends_at: string; all_day: boolean; notes: string | null }[])
      .flatMap((b) => {
        // Bloqueio de vários dias vira um trecho por dia na tela.
        const s = fromTimestamp(b.starts_at), e = fromTimestamp(b.ends_at);
        const out: Block[] = [];
        for (let d = s.date, i = 0; d <= e.date && i < 32; d = nextDay(d), i++) {
          const start = d === s.date ? s.hour : 0;
          const end = d === e.date ? e.hour : 24;
          if (end > start || b.kind === "reminder") out.push({ id: b.id, kind: b.kind, title: b.title, doctorId: b.professional_id, date: d, start, end: Math.max(end, start + 0.25), allDay: b.all_day, notes: b.notes ?? "" });
        }
        return out;
      }),
    appts: apptRows.map((a) => {
      const s = fromTimestamp(a.starts_at);
      const e = fromTimestamp(a.ends_at);
      return {
        id: a.id, doctorId: a.professional_id, patientId: a.patient_id ?? `nome:${a.id}`, procedure: a.procedure_name,
        date: s.date, start: s.hour, end: e.date === s.date ? e.hour : s.hour + (new Date(a.ends_at).getTime() - new Date(a.starts_at).getTime()) / 3600000,
        status: a.status as Status, isReturn: a.is_return,
      };
    }),
  };
}
