import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { as, asCommit, expectDenied, freshDb, signUp } from "./harness";

// 0022: equipe de vendas, meta de faturamento e médico do funil.
async function setup() {
  const db = await freshDb();
  const a = await signUp(db, "dona@a.com");
  const b = await signUp(db, "dona@b.com");
  return { db, a, b };
}

describe("0022 equipe de vendas e meta", () => {
  it("dona cadastra a equipe e a meta; atendente lê mas não altera; outra clínica não vê", async () => {
    const { db, a, b } = await setup();
    const sid = await asCommit(db, { role: "authenticated", userId: a.userId }, async (q) => {
      const s = (await q<{ id: string }>(`insert into sales_team (organization_id, name, kind, commission_pct, monthly_cost) values ($1, 'Fernanda', 'human', 3, 2800) returning id`, [a.orgId])).rows[0].id;
      await q(`insert into sales_goals (organization_id, monthly_target, target_month) values ($1, 500000, '2027-04-01')`, [a.orgId]);
      return s;
    });
    const u = (await db.query<{ id: string }>(`insert into auth.users (email) values ('recepcao@a.com') returning id`)).rows[0].id;
    await db.query(`delete from organization_members where user_id = $1`, [u]);
    await db.query(`insert into organization_members (organization_id, user_id, role) values ($1, $2, 'attendant')`, [a.orgId, u]);
    const read = await as(db, { role: "authenticated", userId: u }, async (q) =>
      (await q(`select id from sales_team`)).rows.length + (await q(`select organization_id from sales_goals`)).rows.length);
    expect(read).toBe(2);
    expect((await expectDenied(as(db, { role: "authenticated", userId: u }, (q) => q(`update sales_team set commission_pct = 50 where id = $1`, [sid])))).denied).toBe(true);
    expect((await expectDenied(as(db, { role: "authenticated", userId: u }, (q) => q(`update sales_goals set monthly_target = 1 where organization_id = $1`, [a.orgId])))).denied).toBe(true);
    const seen = await as(db, { role: "authenticated", userId: b.userId }, async (q) =>
      (await q(`select id from sales_team`)).rows.length + (await q(`select organization_id from sales_goals`)).rows.length);
    expect(seen).toBe(0);
    expect((await expectDenied(as(db, { role: "authenticated", userId: b.userId }, (q) =>
      q(`insert into sales_team (organization_id, name) values ($1, 'Intrusa')`, [a.orgId])))).denied).toBe(true);
    await expect(as(db, { role: "anon" }, (q) => q(`select * from sales_team`))).rejects.toThrow();
  });

  it("valida comissão, cor e mês da meta", async () => {
    const { db, a } = await setup();
    await expect(db.query(`insert into sales_team (organization_id, name, commission_pct) values ($1, 'X', 101)`, [a.orgId])).rejects.toThrow();
    await expect(db.query(`insert into sales_team (organization_id, name, color) values ($1, 'X', 'red')`, [a.orgId])).rejects.toThrow();
    await expect(db.query(`insert into sales_team (organization_id, name, kind) values ($1, 'X', 'robot')`, [a.orgId])).rejects.toThrow();
    await expect(db.query(`insert into sales_goals (organization_id, monthly_target, target_month) values ($1, 1000, '2027-04-15')`, [a.orgId])).rejects.toThrow();
    await expect(db.query(`insert into sales_goals (organization_id, monthly_target, target_month) values ($1, 0, '2027-04-01')`, [a.orgId])).rejects.toThrow();
  });

  it("quem vendeu, enviou e marcou só pode ser da mesma clínica; sair da equipe não apaga o histórico", async () => {
    const { db, a, b } = await setup();
    const mine = (await db.query<{ id: string }>(`insert into sales_team (organization_id, name) values ($1, 'Fernanda') returning id`, [a.orgId])).rows[0].id;
    const theirs = (await db.query<{ id: string }>(`insert into sales_team (organization_id, name) values ($1, 'Outra') returning id`, [b.orgId])).rows[0].id;
    const f = (await db.query<{ id: string }>(`insert into sales_funnels (organization_id, name, code) values ($1, 'Funil', 'FUN') returning id`, [a.orgId])).rows[0].id;
    const offer = (sid: string) => db.query<{ id: string }>(
      `insert into sales_offers (organization_id, funnel_id, step_kind, patient_name, accepted, price, seller_id) values ($1, $2, 'up', 'Ana', true, 100, $3) returning id`, [a.orgId, f, sid]);
    const o = (await offer(mine)).rows[0].id;
    await expect(offer(theirs)).rejects.toThrow();
    await expect(db.query(`insert into sales_followups (organization_id, patient_name, rule, seller_id) values ($1, 'Ana', 'posfu', $2)`, [a.orgId, theirs])).rejects.toThrow();
    // médico do funil também precisa ser da clínica
    const pro = (await db.query<{ id: string }>(`insert into schedule_professionals (organization_id, name) values ($1, 'Dra. B') returning id`, [b.orgId])).rows[0].id;
    await expect(db.query(`update sales_funnels set professional_id = $2 where id = $1`, [f, pro])).rejects.toThrow();
    // apagar alguém da equipe deixa a oferta (sem responsável)
    await db.query(`delete from sales_team where id = $1`, [mine]);
    const left = (await db.query<{ seller_id: string | null; accepted: boolean }>(`select seller_id, accepted from sales_offers where id = $1`, [o])).rows[0];
    expect(left).toEqual({ seller_id: null, accepted: true });
  });

  it("remover a demonstração num banco sem a 0022 não dá erro e não apaga nada da conta", async () => {
    const db = await freshDb({ upTo: "0021_sales_ecosystem.sql" });
    const o = await signUp(db, "clivasuporte@gmail.com", "Cliva");
    await db.query(`insert into sales_funnels (organization_id, name, code, position) values ($1, 'Funil da Cliva', 'CLV', 3)`, [o.orgId]);
    await db.exec(readFileSync("supabase/seed/demo_clinica_endocrino_remove.sql", "utf8"));
    const f = (await db.query<{ position: number }>(`select position from sales_funnels where organization_id = $1`, [o.orgId])).rows;
    expect(f).toEqual([{ position: 3 }]);
  });
});
