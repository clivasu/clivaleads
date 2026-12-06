import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { as, freshDb, runMigration, signUp } from "./harness";

// 0024: país da clínica, para o WhatsApp fora do Brasil.
describe("0024 país da clínica", () => {
  it("clínicas que já existiam ficam no Brasil; rodar de novo não quebra", async () => {
    const db = await freshDb({ upTo: "0023_staff_access.sql" });
    const a = await signUp(db, "antiga@a.com");
    await runMigration(db, "0024_org_country.sql");
    await runMigration(db, "0024_org_country.sql");
    const r = await db.query<{ country: string }>(`select country from organizations where id = $1`, [a.orgId]);
    expect(r.rows[0].country).toBe("BR");
    const b = await signUp(db, "nova@b.com");
    const n = await db.query<{ country: string }>(`select country from organizations where id = $1`, [b.orgId]);
    expect(n.rows[0].country).toBe("BR");
  });

  it("dona troca o país; outra clínica não; formato fora do padrão é recusado", async () => {
    const db = await freshDb();
    const a = await signUp(db, "dona@a.com");
    const b = await signUp(db, "dona@b.com");
    const mine = await as(db, { role: "authenticated", userId: a.userId }, async (q) => {
      await q(`update organizations set country = 'MX' where id = $1`, [a.orgId]);
      return (await q<{ country: string }>(`select country from organizations where id = $1`, [a.orgId])).rows[0].country;
    });
    expect(mine).toBe("MX");
    const other = await as(db, { role: "authenticated", userId: b.userId }, async (q) => {
      const r = await q(`update organizations set country = 'MX' where id = $1`, [a.orgId]);
      return r.affectedRows;
    });
    expect(other).toBe(0);
    for (const bad of ["mx", "MEX", "", "M1"]) {
      await expect(db.query(`update organizations set country = $1 where id = $2`, [bad, a.orgId])).rejects.toThrow(/organizations_country_format/);
    }
    await expect(db.query(`update organizations set country = null where id = $1`, [a.orgId])).rejects.toThrow();
  });

  it("página pública do funil manda o país da clínica", async () => {
    const db = await freshDb();
    const a = await signUp(db, "dona@a.com");
    await db.query(`update organizations set slug = 'clinica-mx', country = 'MX', whatsapp_number = '5512345678' where id = $1`, [a.orgId]);
    await db.query(`insert into flows (organization_id, name, slug, status) values ($1, 'Botox', 'botox', 'published')`, [a.orgId]);
    const r = await as(db, { role: "anon" }, async (q) => (await q<{ r: { organization: { country: string; whatsapp_number: string } } }>(`select public_funnel('clinica-mx', 'botox') r`)).rows[0].r);
    expect(r.organization.country).toBe("MX");
    expect(r.organization.whatsapp_number).toBe("5512345678");
  });

  it("rollback tira a coluna e o país do funil público", async () => {
    const db = await freshDb();
    const a = await signUp(db, "dona@a.com");
    await db.query(`update organizations set slug = 'clinica-a' where id = $1`, [a.orgId]);
    await db.query(`insert into flows (organization_id, name, slug, status) values ($1, 'Pele', 'pele', 'published')`, [a.orgId]);
    await db.exec(readFileSync(join(__dirname, "..", "..", "supabase", "rollback", "0024_org_country.rollback.sql"), "utf8"));
    const cols = await db.query(`select 1 from information_schema.columns where table_name = 'organizations' and column_name = 'country'`);
    expect(cols.rows).toHaveLength(0);
    const r = await as(db, { role: "anon" }, async (q) => (await q<{ r: { organization: Record<string, unknown> } }>(`select public_funnel('clinica-a', 'pele') r`)).rows[0].r);
    expect(r.organization).not.toHaveProperty("country");
  });
});
