import { describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, asCommit, expectDenied, freshDb, signUp } from "./harness";

// 0021: ecossistema de funis comerciais.
async function setup() {
  const db = await freshDb();
  const a = await signUp(db, "dona@a.com");
  const b = await signUp(db, "dona@b.com");
  return { db, a, b };
}

async function funnel(db: PGlite, org: string, name = "Funil Pele", code = "PEL") {
  return (await db.query<{ id: string }>(
    `insert into sales_funnels (organization_id, name, code) values ($1, $2, $3) returning id`, [org, name, code])).rows[0].id;
}

async function attendant(db: PGlite, orgId: string, email: string) {
  const u = (await db.query<{ id: string }>(`insert into auth.users (email) values ($1) returning id`, [email])).rows[0].id;
  await db.query(`delete from organization_members where user_id = $1`, [u]);
  await db.query(`insert into organization_members (organization_id, user_id, role) values ($1, $2, 'attendant')`, [orgId, u]);
  return u;
}

describe("0021 ecossistema de funis", () => {
  it("dona cria funil com etapas; outra clínica não vê nem altera", async () => {
    const { db, a, b } = await setup();
    const id = await asCommit(db, { role: "authenticated", userId: a.userId }, async (q) => {
      const f = (await q<{ id: string }>(`insert into sales_funnels (organization_id, name, code, color) values ($1, 'Funil Pele', 'PEL', '#0d9488') returning id`, [a.orgId])).rows[0].id;
      await q(`insert into sales_funnel_steps (organization_id, funnel_id, kind, procedure_name, price, cost, minutes)
               values ($1, $2, 'entry', 'Limpeza de pele', 150, 35, 60), ($1, $2, 'up', 'Peeling químico', 280, 60, 40)`, [a.orgId, f]);
      return f;
    });
    const seen = await as(db, { role: "authenticated", userId: b.userId }, async (q) =>
      (await q(`select id from sales_funnels`)).rows.length + (await q(`select id from sales_funnel_steps`)).rows.length);
    expect(seen).toBe(0);
    expect((await expectDenied(as(db, { role: "authenticated", userId: b.userId }, (q) =>
      q(`update sales_funnels set name = 'Hack' where id = $1`, [id])))).denied).toBe(true);
    expect((await expectDenied(as(db, { role: "authenticated", userId: b.userId }, (q) =>
      q(`insert into sales_funnels (organization_id, name, code) values ($1, 'Intruso', 'INT')`, [a.orgId])))).denied).toBe(true);
    // anon não lê nada
    await expect(as(db, { role: "anon" }, (q) => q(`select * from sales_funnels`))).rejects.toThrow();
  });

  it("etapa única por tipo, código e cor validados, ponte só para funil da mesma clínica", async () => {
    const { db, a, b } = await setup();
    const f = await funnel(db, a.orgId);
    const g = await funnel(db, a.orgId, "Funil Rejuvenescimento", "RJV");
    const other = await funnel(db, b.orgId, "Outro", "OUT");
    const step = (kind: string) => db.query(
      `insert into sales_funnel_steps (organization_id, funnel_id, kind, procedure_name) values ($1, $2, $3, 'X')`, [a.orgId, f, kind]);
    await step("entry");
    await expect(step("entry")).rejects.toThrow();
    await expect(step("upsell")).rejects.toThrow();
    await expect(db.query(`insert into sales_funnels (organization_id, name, code) values ($1, 'x', 'pel')`, [a.orgId])).rejects.toThrow();
    await expect(db.query(`insert into sales_funnels (organization_id, name, code, color) values ($1, 'x', 'XX', 'red')`, [a.orgId])).rejects.toThrow();
    await db.query(`update sales_funnels set bridge_to = $2 where id = $1`, [f, g]);
    await expect(db.query(`update sales_funnels set bridge_to = $2 where id = $1`, [f, other])).rejects.toThrow();
    await expect(db.query(`update sales_funnels set bridge_to = id where id = $1`, [f])).rejects.toThrow();
    // apagar o funil vizinho só desfaz a ponte
    await db.query(`delete from sales_funnels where id = $1`, [g]);
    const r = await db.query<{ bridge_to: string | null }>(`select bridge_to from sales_funnels where id = $1`, [f]);
    expect(r.rows[0].bridge_to).toBeNull();
  });

  it("secretária marca ofertas; não altera a configuração", async () => {
    const { db, a } = await setup();
    const f = await funnel(db, a.orgId);
    const sec = await attendant(db, a.orgId, "sec@a.com");
    const r = await asCommit(db, { role: "authenticated", userId: sec }, (q) =>
      q(`insert into sales_offers (organization_id, funnel_id, step_kind, patient_name, accepted, price) values ($1, $2, 'up', 'Ana', true, 280) returning id`, [a.orgId, f]));
    expect(r.rows.length).toBe(1);
    expect((await expectDenied(as(db, { role: "authenticated", userId: sec }, (q) =>
      q(`update sales_funnels set name = 'Mudou' where id = $1`, [f])))).denied).toBe(true);
    expect((await expectDenied(as(db, { role: "authenticated", userId: sec }, (q) =>
      q(`insert into sales_rules (organization_id, rule, wait_days) values ($1, 'posfu', 5)`, [a.orgId])))).denied).toBe(true);
    // dona altera regra
    const ok = await asCommit(db, { role: "authenticated", userId: a.userId }, (q) =>
      q(`insert into sales_rules (organization_id, rule, wait_days, message) values ($1, 'posfu', 5, 'Oi {nome}') returning rule`, [a.orgId]));
    expect(ok.rows.length).toBe(1);
  });

  it("oferta: motivo só quando recusou, uma resposta por etapa do atendimento, atendimento da mesma clínica", async () => {
    const { db, a, b } = await setup();
    const f = await funnel(db, a.orgId);
    const prof = (await db.query<{ id: string }>(`insert into schedule_professionals (organization_id, name) values ($1, 'Dra') returning id`, [a.orgId])).rows[0].id;
    const appt = (await db.query<{ id: string }>(
      `insert into schedule_appointments (organization_id, professional_id, patient_name, procedure_name, starts_at, ends_at)
       values ($1, $2, 'Ana', 'Limpeza de pele', now(), now() + interval '1 hour') returning id`, [a.orgId, prof])).rows[0].id;
    const offer = (kind: string, accepted: boolean, reason: string | null = null, org = a.orgId, fun = f) => db.query(
      `insert into sales_offers (organization_id, funnel_id, step_kind, appointment_id, patient_name, accepted, reason) values ($1, $2, $3, $4, 'Ana', $5, $6)`,
      [org, fun, kind, appt, accepted, reason]);
    await offer("up", false);
    await expect(offer("up", true)).rejects.toThrow(); // mesma etapa, mesmo atendimento
    await expect(offer("ds1", true, "Preço")).rejects.toThrow(); // aceitou não tem motivo
    await offer("ds1", false, "Preço");
    const fb = await funnel(db, b.orgId, "B", "BBB");
    await expect(offer("up", false, null, b.orgId, fb)).rejects.toThrow(); // atendimento de outra clínica
    // funil com ofertas não é apagado (arquiva-se)
    await expect(db.query(`delete from sales_funnels where id = $1`, [f])).rejects.toThrow();
    // apagar o atendimento mantém a oferta
    await db.query(`delete from schedule_appointments where id = $1`, [appt]);
    const left = await db.query(`select id from sales_offers where funnel_id = $1`, [f]);
    expect(left.rows.length).toBe(2);
  });

  it("plano: uma assinatura ativa por paciente; envios de follow-up só da clínica", async () => {
    const { db, a, b } = await setup();
    const p = (await db.query<{ id: string }>(`insert into schedule_patients (organization_id, name) values ($1, 'Ana') returning id`, [a.orgId])).rows[0].id;
    const join = () => db.query(`insert into sales_plan_members (organization_id, patient_id, price) values ($1, $2, 189)`, [a.orgId, p]);
    await join();
    await expect(join()).rejects.toThrow();
    await db.query(`update sales_plan_members set ended_at = current_date where patient_id = $1`, [p]);
    await join(); // voltou a assinar
    await expect(db.query(`insert into sales_plan_members (organization_id, patient_id, price) values ($1, $2, 189)`, [b.orgId, p])).rejects.toThrow();
    await asCommit(db, { role: "authenticated", userId: a.userId }, (q) =>
      q(`insert into sales_followups (organization_id, patient_id, patient_name, rule) values ($1, $2, 'Ana', 'ret')`, [a.orgId, p]));
    const seen = await as(db, { role: "authenticated", userId: b.userId }, async (q) =>
      (await q(`select id from sales_followups`)).rows.length + (await q(`select id from sales_plan_members`)).rows.length);
    expect(seen).toBe(0);
  });
});
