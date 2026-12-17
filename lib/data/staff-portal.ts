import "server-only";
import { getScheduleData, type ScheduleData } from "@/lib/data/schedule";
import { doctors as demoDoctors, patients as demoPatients, PROCEDURES as demoProcedures, seedAppointments } from "@/lib/demo-schedule";
import type { StaffCtx } from "@/lib/staff/context";
import type { LeadStatus } from "@/lib/types";

// Dados da área da equipe. Nada de valores de venda, Ecossistema ou
// configurações: só agenda, pacientes, leads e o caminho das pessoas nos funis.

export * from "@/lib/staff/portal-shared";
import type { PortalBooked, PortalData, PortalFunnels, PortalLead, PortalStep, StaffPublic, StaffRole } from "@/lib/staff/portal-shared";

const n = (v: unknown) => Number(v ?? 0) || 0;
const clean = (s: unknown) => String(s ?? "").replace(/<[^>]+>/g, "").replace(/\*\*/g, "").trim();

export async function getPortalData(ctx: StaffCtx, token: string, days: number): Promise<PortalData> {
  const { access, org, db } = ctx;
  const secretary = access.role === "secretary";
  const [schedule, pro] = await Promise.all([
    getScheduleData(org.id, db as never, { professionalId: secretary ? undefined : access.professionalId ?? undefined, withLeads: secretary }),
    access.professionalId ? db.from("schedule_professionals").select("name").eq("id", access.professionalId).eq("organization_id", org.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const me: StaffPublic = {
    name: access.name, role: access.role, orgName: org.name, orgLogo: org.logo,
    professionalName: ((pro.data as { name?: string } | null)?.name) ?? null,
  };
  if (!secretary) return { token, demo: false, me, schedule, leads: [], funnels: null };

  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const from = new Date(Date.now() - days * 86400000).toISOString();
  const to = new Date(Date.now() + 60000).toISOString();
  const [leadRows, flows, stats] = await Promise.all([
    db.from("lead_sessions").select("id, name, phone, procedure, score, status, whatsapp_clicked, created_at, flow_id, utm_source")
      .eq("organization_id", org.id).gte("created_at", since).not("name", "is", null).order("created_at", { ascending: false }).limit(400),
    db.from("flows").select("id, name, steps:flow_steps(id, position, type, config)").eq("organization_id", org.id),
    db.rpc("staff_portal_funnels", { p_org: org.id, p_from: from, p_to: to }),
  ]);
  const flowName = new Map(((flows.data ?? []) as { id: string; name: string }[]).map((f) => [f.id, f.name]));
  const leads: PortalLead[] = ((leadRows.data ?? []) as Record<string, unknown>[]).map((l) => ({
    id: l.id as string, name: (l.name as string) ?? "", phone: (l.phone as string) ?? "", procedure: (l.procedure as string) ?? null,
    score: n(l.score), status: l.status as LeadStatus, whatsapp: Boolean(l.whatsapp_clicked), createdAt: l.created_at as string,
    flowName: flowName.get(l.flow_id as string) ?? null, source: (l.utm_source as string) ?? null,
  }));

  let funnels: PortalFunnels | null = null;
  if (!stats.error && stats.data) {
    const j = stats.data as { flows: Record<string, unknown>[]; steps: Record<string, unknown>[]; booked: Record<string, unknown>[] };
    const stepRows = new Map(((flows.data ?? []) as { id: string; steps: { id: string; position: number; type: string; config: Record<string, unknown> }[] }[])
      .map((f) => [f.id, [...(f.steps ?? [])].sort((a, b) => a.position - b.position)]));
    funnels = {
      days,
      flows: j.flows.map((f) => {
        const id = f.flow_id as string;
        const rows = stepRows.get(id) ?? [];
        const byId = new Map(rows.map((r) => [r.id, r]));
        return {
          id, name: f.name as string, procedure: (f.procedure as string) ?? null, published: Boolean(f.published),
          visits: n(f.visits), starts: n(f.starts), completions: n(f.completions), exits: n(f.exits), whatsapp: n(f.whatsapp),
          leads: n(f.leads), scheduled: n(f.scheduled),
          steps: j.steps.filter((s) => s.flow_id === id).map((s) => {
            const r = (s.step_id && byId.get(s.step_id as string)) || rows[n(s.step_index)];
            const title = clean((r as { config?: { title?: string } } | undefined)?.config?.title);
            return { index: n(s.step_index), label: title || `Etapa ${n(s.step_index) + 1}`, views: n(s.views), completions: n(s.completions) };
          }),
        };
      }),
      booked: j.booked.map((b) => ({ who: b.who as string, kind: b.kind as PortalBooked["kind"], total: n(b.total) })),
    };
  }
  return { token, demo: false, me, schedule, leads, funnels };
}

// Área de exemplo (sem Supabase): números fictícios para ver a tela.
export function demoPortalData(token: string, role: StaffRole, days: number): PortalData {
  const secretary = role === "secretary";
  const docs = secretary ? demoDoctors : demoDoctors.slice(0, 1);
  const me: StaffPublic = { name: secretary ? "Fernanda" : docs[0].name, role, orgName: "Clínica Demo", orgLogo: null, professionalName: secretary ? null : docs[0].name };
  const schedule: ScheduleData = { available: false, docs, procs: demoProcedures, patients: demoPatients, appts: seedAppointments().filter((a) => docs.some((d) => d.id === a.doctorId)), leads: [], blocks: [], blocksAvailable: false };
  const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
  const leads: PortalLead[] = secretary ? [
    { id: "l1", name: "Juliana Prado", phone: "5561900000001", procedure: "Harmonização facial", score: 87, status: "new", whatsapp: true, createdAt: ago(0.3), flowName: "Avaliação facial", source: "instagram" },
    { id: "l2", name: "Renata Lima", phone: "5561900000002", procedure: "Protocolo de emagrecimento", score: 74, status: "whatsapp", whatsapp: true, createdAt: ago(2), flowName: "Emagrecimento", source: "google" },
    { id: "l3", name: "Beatriz Souza", phone: "5561900000003", procedure: "Laser de vasinhos", score: 52, status: "scheduled", whatsapp: true, createdAt: ago(5), flowName: "Vasinhos", source: "facebook" },
    { id: "l4", name: "Camila Rocha", phone: "5561900000004", procedure: "Bioestimulador", score: 33, status: "lost", whatsapp: false, createdAt: ago(26), flowName: "Avaliação facial", source: null },
  ] : [];
  const steps = (v: number[]): PortalStep[] => ["Capa", "Objetivo", "O que incomoda", "Intensidade", "Antes e depois", "Contato", "WhatsApp"]
    .map((label, i) => ({ index: i, label, views: v[i], completions: v[i + 1] ?? Math.round(v[i] * 0.8) }));
  const funnels: PortalFunnels | null = secretary ? {
    days,
    flows: [
      { id: "f1", name: "Avaliação facial", procedure: "Harmonização facial", published: true, visits: 1840, starts: 1100, completions: 402, exits: 96, whatsapp: 351, leads: 402, scheduled: 131, steps: steps([1100, 930, 860, 610, 560, 430, 402]) },
      { id: "f2", name: "Emagrecimento", procedure: "Protocolo de emagrecimento", published: true, visits: 1220, starts: 780, completions: 305, exits: 41, whatsapp: 280, leads: 305, scheduled: 118, steps: steps([780, 700, 655, 470, 440, 330, 305]) },
    ],
    booked: [{ who: "Lia · IA do WhatsApp", kind: "ai", total: 142 }, { who: "Fernanda", kind: "human", total: 96 }, { who: "Priscila", kind: "human", total: 61 }, { who: "Paciente pelo funil", kind: "funnel", total: 18 }],
  } : null;
  return { token, demo: true, me, schedule, leads, funnels };
}
