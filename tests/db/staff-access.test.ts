import { describe, expect, it } from "vitest";
import { as, asCommit, expectDenied, freshDb, signUp } from "./harness";

const TOKEN = "abcdefghijklmnopqrstuvwxyz012345";
const HASH = "scrypt$16384$c2FsdHNhbHQ$aGFzaGhhc2hoYXNoaGFzaA";

describe("0023: acesso da equipe por link e código", () => {
  it("só dono/admin da clínica lê e grava; anon e outra clínica não veem nada", async () => {
    const db = await freshDb();
    const a = await signUp(db, "dona@a.com");
    const b = await signUp(db, "dona@b.com");
    const pro = (await db.query<{ id: string }>(`insert into schedule_professionals (organization_id, name) values ($1, 'Dra. Ana') returning id`, [a.orgId])).rows[0].id;

    await asCommit(db, { role: "authenticated", userId: a.userId }, (q) =>
      q(`insert into staff_access (organization_id, name, role, professional_id, token, code_hash) values ($1, 'Dra. Ana', 'professional', $2, $3, $4)`, [a.orgId, pro, TOKEN, HASH]));

    const mine = await as(db, { role: "authenticated", userId: a.userId }, (q) => q(`select name from staff_access`));
    expect(mine.rows).toHaveLength(1);
    const other = await as(db, { role: "authenticated", userId: b.userId }, (q) => q(`select name from staff_access`));
    expect(other.rows).toHaveLength(0);
    const anon = await expectDenied(as(db, { role: "anon" }, (q) => q(`select name from staff_access`)));
    expect(anon.denied).toBe(true);
    // outra clínica não cria acesso apontando para a clínica A
    const cross = await expectDenied(as(db, { role: "authenticated", userId: b.userId }, (q) =>
      q(`insert into staff_access (organization_id, name, role, token, code_hash) values ($1, 'X', 'secretary', $2, $3)`, [a.orgId, TOKEN.replace("a", "b"), HASH])));
    expect(cross.denied).toBe(true);
    // profissional precisa de profissional; profissional de outra clínica é recusado
    const noPro = await expectDenied(as(db, { role: "authenticated", userId: a.userId }, (q) =>
      q(`insert into staff_access (organization_id, name, role, token, code_hash) values ($1, 'Y', 'professional', $2, $3)`, [a.orgId, TOKEN.replace("c", "d"), HASH])));
    expect(noPro.denied).toBe(true);
    const proB = (await db.query<{ id: string }>(`insert into schedule_professionals (organization_id, name) values ($1, 'Dr. B') returning id`, [b.orgId])).rows[0].id;
    const wrongOrg = await expectDenied(as(db, { role: "authenticated", userId: a.userId }, (q) =>
      q(`insert into staff_access (organization_id, name, role, professional_id, token, code_hash) values ($1, 'Z', 'professional', $2, $3, $4)`, [a.orgId, proB, TOKEN.replace("e", "f"), HASH])));
    expect(wrongOrg.denied).toBe(true);
  });

  it("números dos funis: só o servidor chama; conta etapas e quem marcou", async () => {
    const db = await freshDb();
    const a = await signUp(db, "dona@a.com");
    const flow = (await db.query<{ id: string }>(`insert into flows (organization_id, name, slug, status) values ($1, 'Funil', 'funil-a-1', 'published') returning id`, [a.orgId])).rows[0].id;
    await db.query(`insert into events (organization_id, flow_id, session_id, type, step_index, step_id) values
      ($1, $2, 's1', 'page_view', null, null), ($1, $2, 's2', 'page_view', null, null),
      ($1, $2, 's1', 'step_view', 0, 'a'), ($1, $2, 's2', 'step_view', 0, 'a'), ($1, $2, 's1', 'step_completed', 0, 'a'),
      ($1, $2, 's1', 'step_view', 1, 'b')`, [a.orgId, flow]);
    const pro = (await db.query<{ id: string }>(`insert into schedule_professionals (organization_id, name) values ($1, 'Dra. Ana') returning id`, [a.orgId])).rows[0].id;
    const seller = (await db.query<{ id: string }>(`insert into sales_team (organization_id, name, kind) values ($1, 'Lia IA', 'ai') returning id`, [a.orgId])).rows[0].id;
    await db.query(`insert into schedule_appointments (organization_id, professional_id, patient_name, procedure_name, starts_at, ends_at, booked_by)
      values ($1, $2, 'P', 'Consulta', now() + interval '1 day', now() + interval '1 day 1 hour', $3)`, [a.orgId, pro, seller]);

    const denied = await expectDenied(as(db, { role: "authenticated", userId: a.userId }, (q) =>
      q(`select staff_portal_funnels($1, now() - interval '1 day', now() + interval '1 day')`, [a.orgId])));
    expect(denied.denied).toBe(true);

    const r = await as(db, { role: "service_role" }, (q) =>
      q<{ j: { flows: { visits: number }[]; steps: { step_index: number; views: number; completions: number }[]; booked: { who: string; kind: string; total: number }[] } }>(
        `select staff_portal_funnels($1, now() - interval '1 day', now() + interval '1 day') as j`, [a.orgId]));
    const j = r.rows[0].j;
    expect(j.flows[0].visits).toBe(2);
    expect(j.steps).toEqual([
      { flow_id: flow, step_index: 0, step_id: "a", views: 2, completions: 1 },
      { flow_id: flow, step_index: 1, step_id: "b", views: 1, completions: 0 },
    ]);
    expect(j.booked).toEqual([{ who: "Lia IA", kind: "ai", total: 1 }]);
  });
});
