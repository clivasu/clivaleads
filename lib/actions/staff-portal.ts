"use server";

import { z } from "zod";
import { cookies, headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { toTimestamp } from "@/lib/schedule-time";
import { cleanAnamnesis, healthAlerts } from "@/lib/patients";
import { DEMO_CODE, DEMO_TOKENS, findAccess, staffSeatOk, staffSession, type StaffCtx } from "@/lib/staff/context";
import { LOCK_MS, MAX_ATTEMPTS, SESSION_TTL_MS, STAFF_COOKIE, cookiePath, isCode, isToken, issueSession, verifyCode } from "@/lib/staff/secret";

// Ações da área da equipe. Cada uma valida a sessão do link de novo e só
// mexe em dados da clínica desse acesso. Profissional: só a própria agenda.

export interface PortalResult { ok: boolean; error?: string; id?: string }

const uuid = z.guid();
const GENERIC = "Link ou código inválido.";

async function setCookie(token: string, value: string) {
  (await cookies()).set(STAFF_COOKIE, value, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: cookiePath(token), maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function staffLogin(token: string, code: string): Promise<PortalResult> {
  if (!isToken(token) || !isCode(code)) return { ok: false, error: GENERIC };
  const ip = clientIp(await headers());
  if (!rateLimit(`equipe:${ip}`, 20) || !rateLimit(`equipe:${token}`, 10)) return { ok: false, error: "Muitas tentativas. Espere um minuto e tente de novo." };

  if (!isSupabaseConfigured) {
    if (!DEMO_TOKENS[token] || code !== DEMO_CODE) return { ok: false, error: "Código incorreto. Na demonstração, use 123456." };
    const v = issueSession(token, 1);
    if (!v) return { ok: false, error: GENERIC };
    await setCookie(token, v);
    return { ok: true };
  }

  const found = await findAccess(token);
  if (!found || !found.access.active) return { ok: false, error: GENERIC };
  const { access } = found;
  const db = createAdminClient();
  if (access.lockedUntil && Date.parse(access.lockedUntil) > Date.now()) {
    const min = Math.ceil((Date.parse(access.lockedUntil) - Date.now()) / 60000);
    return { ok: false, error: `Muitas tentativas erradas. Tente de novo em ${min} min ou peça um código novo para a clínica.` };
  }
  if (!(await verifyCode(code, access.codeHash))) {
    const fails = access.failedAttempts + 1;
    const lock = fails >= MAX_ATTEMPTS;
    await db.from("staff_access").update(lock ? { failed_attempts: 0, locked_until: new Date(Date.now() + LOCK_MS).toISOString() } : { failed_attempts: fails })
      .eq("id", access.id).eq("organization_id", access.orgId);
    return { ok: false, error: lock ? "Muitas tentativas erradas. O acesso ficou travado por 15 minutos." : `Código incorreto. Restam ${MAX_ATTEMPTS - fails} tentativas.` };
  }
  if (!(await staffSeatOk(access.orgId, access.id))) return { ok: false, error: "O acesso da equipe está pausado. Fale com a clínica." };
  await db.from("staff_access").update({ failed_attempts: 0, locked_until: null, last_login_at: new Date().toISOString() }).eq("id", access.id).eq("organization_id", access.orgId);
  const v = issueSession(access.id, access.sessionVersion);
  if (!v) return { ok: false, error: "O servidor não está configurado para o acesso da equipe." };
  await setCookie(token, v);
  return { ok: true };
}

export async function staffLogout(token: string): Promise<PortalResult> {
  if (!isToken(token)) return { ok: false };
  (await cookies()).set(STAFF_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: cookiePath(token), maxAge: 0 });
  return { ok: true };
}

async function ctx(token: string): Promise<StaffCtx | null> {
  return isToken(token) ? staffSession(token) : null;
}

const friendly = (e: { code?: string }) =>
  e.code === "23P01" ? "Esse horário já está ocupado para este profissional."
  : e.code === "23514" ? "Dados inválidos (confira horário e duração)."
  : e.code === "23503" ? "Profissional não encontrado nesta clínica."
  : "Não foi possível salvar. Tente de novo.";

/* -------------------------------- agenda -------------------------------- */
const apptSchema = z.object({
  id: uuid,
  doctorId: uuid,
  patientName: z.string().trim().min(1).max(160),
  procedure: z.string().trim().min(1).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: z.number().min(0).max(24),
  end: z.number().min(0).max(24),
  status: z.enum(["registered", "confirmed", "in_progress", "done", "cancelled"]),
  isReturn: z.boolean(),
  patientId: uuid.optional(),
  leadId: uuid.optional(),
  phone: z.string().max(40).optional(),
});

async function patientIdFor(c: StaffCtx, a: z.infer<typeof apptSchema>): Promise<string | null> {
  const { db, org } = c;
  // Profissional só reaproveita a ficha de quem ele já atende: senão bastaria
  // marcar um horário com o id de outra paciente para abrir a ficha dela.
  if (a.patientId && (c.access.role !== "professional" || (await canSeePatient(c, a.patientId)))) {
    const { data } = await db.from("schedule_patients").select("id").eq("organization_id", org.id).eq("id", a.patientId).maybeSingle();
    if (data) return data.id as string;
  }
  // Profissional só agenda quem já é paciente dele (ou cria um paciente novo).
  if (c.access.role === "professional") {
    const { data } = await db.from("schedule_patients").insert({ organization_id: org.id, name: a.patientName, phone: (a.phone ?? "").replace(/\D/g, "") || null }).select("id").single();
    return (data?.id as string) ?? null;
  }
  const phone = (a.phone ?? "").replace(/\D/g, "");
  if (a.leadId) {
    const { data } = await db.from("schedule_patients").select("id").eq("organization_id", org.id).eq("lead_session_id", a.leadId).limit(1);
    if (data?.[0]) return data[0].id as string;
  }
  if (phone.length >= 10) {
    const { data } = await db.from("schedule_patients").select("id").eq("organization_id", org.id).eq("phone", phone).limit(1);
    if (data?.[0]) return data[0].id as string;
  }
  const { data: found } = await db.from("schedule_patients").select("id").eq("organization_id", org.id)
    .ilike("name", a.patientName.replace(/[%_\\]/g, "\\$&")).limit(1);
  if (found?.[0]) return found[0].id as string;
  let lead: { id: string } | null = null;
  if (a.leadId) {
    const { data } = await db.from("lead_sessions").select("id").eq("id", a.leadId).eq("organization_id", org.id).maybeSingle();
    lead = (data as { id: string } | null) ?? null;
  }
  const { data } = await db.from("schedule_patients").insert({
    organization_id: org.id, name: a.patientName, phone: phone || null,
    ...(lead ? { lead_session_id: lead.id, source: "Funil da Cliva" } : {}),
  }).select("id").single();
  return (data?.id as string) ?? null;
}

export async function staffSaveAppointment(token: string, input: z.input<typeof apptSchema>): Promise<PortalResult> {
  const v = apptSchema.safeParse(input);
  if (!v.success || v.data.end <= v.data.start) return { ok: false, error: "Horário inválido." };
  const c = await ctx(token);
  if (!c) return { ok: false, error: "Sua sessão terminou. Entre de novo com o código." };
  const a = v.data;
  const own = c.access.role === "professional" ? c.access.professionalId : null;
  if (own && a.doctorId !== own) return { ok: false, error: "Você só agenda na sua própria agenda." };

  const { data: cur } = await c.db.from("schedule_appointments").select("organization_id, professional_id").eq("id", a.id).maybeSingle();
  if (cur && (cur.organization_id !== c.org.id || (own && cur.professional_id !== own))) return { ok: false, error: "Agendamento não encontrado." };
  const { data: doc } = await c.db.from("schedule_professionals").select("id").eq("id", a.doctorId).eq("organization_id", c.org.id).maybeSingle();
  if (!doc) return { ok: false, error: "Profissional não encontrado nesta clínica." };

  const patient_id = await patientIdFor(c, a);
  const row = {
    organization_id: c.org.id, professional_id: a.doctorId, patient_id, patient_name: a.patientName, procedure_name: a.procedure,
    starts_at: toTimestamp(a.date, a.start), ends_at: toTimestamp(a.date, a.end), status: a.status, is_return: a.isReturn,
    ...(a.leadId && c.access.role === "secretary" ? { lead_session_id: a.leadId } : {}),
  };
  const { error } = cur
    ? await c.db.from("schedule_appointments").update(row).eq("id", a.id).eq("organization_id", c.org.id)
    : await c.db.from("schedule_appointments").insert({ id: a.id, ...row, source: "manual", ...(c.access.sellerId ? { booked_by: c.access.sellerId } : {}) });
  if (error) return { ok: false, error: friendly(error) };
  if (a.leadId && c.access.role === "secretary") {
    await c.db.from("lead_sessions").update({ status: "scheduled" }).eq("id", a.leadId).eq("organization_id", c.org.id).in("status", ["new", "qualified", "whatsapp", "lost"]);
  }
  return { ok: true, id: a.id };
}

export async function staffDeleteAppointment(token: string, id: string): Promise<PortalResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Agendamento inválido." };
  const c = await ctx(token);
  if (!c) return { ok: false, error: "Sua sessão terminou. Entre de novo com o código." };
  let q = c.db.from("schedule_appointments").delete().eq("id", id).eq("organization_id", c.org.id);
  if (c.access.role === "professional") q = q.eq("professional_id", c.access.professionalId ?? "");
  const { data, error } = await q.select("id");
  if (error) return { ok: false, error: friendly(error) };
  return data?.length ? { ok: true } : { ok: false, error: "Agendamento não encontrado." };
}

/* ------------------------------- pacientes ------------------------------- */
export interface PortalPatientDetail {
  id: string; name: string; phone: string; email: string; birthDate: string | null; gender: string | null; cpf: string | null;
  source: string | null; occupation: string | null; notes: string; alerts: string[]; createdAt: string;
  address: Record<string, string>;
  history: { at: string; procedure: string; professional: string; status: string; isReturn: boolean }[];
}

async function canSeePatient(c: StaffCtx, patientId: string): Promise<boolean> {
  if (c.access.role === "secretary") return true;
  const { data } = await c.db.from("schedule_appointments").select("id").eq("organization_id", c.org.id)
    .eq("patient_id", patientId).eq("professional_id", c.access.professionalId ?? "").limit(1);
  return Boolean(data?.length);
}

export async function staffPatientDetail(token: string, id: string): Promise<{ ok: boolean; error?: string; patient?: PortalPatientDetail }> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Paciente inválido." };
  const c = await ctx(token);
  if (!c) return { ok: false, error: "Sua sessão terminou. Entre de novo com o código." };
  if (!(await canSeePatient(c, id))) return { ok: false, error: "Paciente não encontrado." };
  const { data: p } = await c.db.from("schedule_patients").select("*").eq("id", id).eq("organization_id", c.org.id).maybeSingle();
  if (!p) return { ok: false, error: "Paciente não encontrado." };
  let hq = c.db.from("schedule_appointments").select("starts_at, procedure_name, status, is_return, professional_id")
    .eq("organization_id", c.org.id).eq("patient_id", id).order("starts_at", { ascending: false }).limit(60);
  if (c.access.role === "professional") hq = hq.eq("professional_id", c.access.professionalId ?? "");
  const [{ data: hist }, { data: pros }] = await Promise.all([
    hq, c.db.from("schedule_professionals").select("id, name").eq("organization_id", c.org.id),
  ]);
  const proName = new Map(((pros ?? []) as { id: string; name: string }[]).map((x) => [x.id, x.name]));
  const r = p as Record<string, unknown>;
  const addr = (r.address ?? {}) as Record<string, unknown>;
  return {
    ok: true,
    patient: {
      id, name: r.name as string, phone: (r.phone as string) ?? "", email: (r.email as string) ?? "", birthDate: (r.birth_date as string) ?? null,
      gender: (r.gender as string) ?? null, cpf: c.access.role === "secretary" ? (r.cpf as string) ?? null : null, source: (r.source as string) ?? null,
      occupation: (r.occupation as string) ?? null, notes: (r.notes as string) ?? "", alerts: healthAlerts(cleanAnamnesis(r.anamnesis)),
      createdAt: r.created_at as string,
      address: Object.fromEntries(Object.entries(addr).filter(([, v]) => typeof v === "string" && v).map(([k, v]) => [k, v as string])),
      history: ((hist ?? []) as Record<string, unknown>[]).map((h) => ({
        at: h.starts_at as string, procedure: h.procedure_name as string, professional: proName.get(h.professional_id as string) ?? "",
        status: h.status as string, isReturn: Boolean(h.is_return),
      })),
    },
  };
}

const patientSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1).max(160),
  phone: z.string().max(40).optional(),
  email: z.union([z.literal(""), z.string().trim().email().max(200)]).optional(),
  birthDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
  notes: z.string().max(2000).optional(),
});

export async function staffSavePatient(token: string, input: z.input<typeof patientSchema>): Promise<PortalResult> {
  const v = patientSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Confira nome, telefone e e-mail." };
  const c = await ctx(token);
  if (!c) return { ok: false, error: "Sua sessão terminou. Entre de novo com o código." };
  const p = v.data;
  const phone = (p.phone ?? "").replace(/\D/g, "") || null;
  if (c.access.role === "professional") {
    // Profissional atualiza só as observações de quem ele atende.
    if (!p.id || !(await canSeePatient(c, p.id))) return { ok: false, error: "Paciente não encontrado." };
    const { error } = await c.db.from("schedule_patients").update({ notes: p.notes ?? null }).eq("id", p.id).eq("organization_id", c.org.id);
    return error ? { ok: false, error: "Não foi possível salvar." } : { ok: true, id: p.id };
  }
  const row = {
    name: p.name, phone, notes: p.notes ?? null,
    ...(p.email !== undefined ? { email: p.email || null } : {}),
    ...(p.birthDate !== undefined ? { birth_date: p.birthDate || null } : {}),
  };
  if (p.id) {
    const { data, error } = await c.db.from("schedule_patients").update(row).eq("id", p.id).eq("organization_id", c.org.id).select("id");
    if (error) return { ok: false, error: error.code === "23514" ? "Confira a data de nascimento." : "Não foi possível salvar." };
    return data?.length ? { ok: true, id: p.id } : { ok: false, error: "Paciente não encontrado." };
  }
  const { data, error } = await c.db.from("schedule_patients").insert({ organization_id: c.org.id, source: "Recepção", ...row }).select("id").single();
  if (error || !data) return { ok: false, error: "Não foi possível cadastrar." };
  return { ok: true, id: data.id as string };
}

/* --------------------------------- leads --------------------------------- */
export async function staffSetLeadStatus(token: string, id: string, status: "whatsapp" | "lost" | "new"): Promise<PortalResult> {
  if (!uuid.safeParse(id).success || !["whatsapp", "lost", "new"].includes(status)) return { ok: false, error: "Lead inválido." };
  const c = await ctx(token);
  if (!c || c.access.role !== "secretary") return { ok: false, error: "Sua sessão terminou. Entre de novo com o código." };
  const { data, error } = await c.db.from("lead_sessions").update({ status }).eq("id", id).eq("organization_id", c.org.id).select("id");
  if (error) return { ok: false, error: "Não foi possível salvar." };
  return data?.length ? { ok: true } : { ok: false, error: "Lead não encontrado." };
}
