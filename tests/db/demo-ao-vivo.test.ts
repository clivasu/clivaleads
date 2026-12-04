import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { as, freshDb, signUp } from "./harness";

// Hora fixa do "agora" do script (o relógio do teste não depende do dia em que roda).
const NOW = "2026-12-04T15:00:00-03:00";
const at = (iso: string) => `timestamptz '${iso}'`;

function aoVivo(now = NOW) {
  const sql = readFileSync("supabase/seed/demo_ao_vivo.sql", "utf8");
  expect(sql).toContain(":= now(); -- agora");
  return sql.replace(":= now(); -- agora", `:= ${at(now)}; -- agora`);
}

// Separa o script em comandos (fora de $$...$$, de aspas e de comentários), como
// o SQL Editor do Supabase pode mandar: um de cada vez, sem transação em comum.
function statements(sql: string): string[] {
  const out: string[] = [];
  let cur = "", q = false, dol = false;
  for (let i = 0; i < sql.length; i++) {
    if (!q && !dol && sql.startsWith("--", i)) { const j = sql.indexOf("\n", i); i = j < 0 ? sql.length : j - 1; continue; }
    if (!q && sql.startsWith("$$", i)) { dol = !dol; cur += "$$"; i++; continue; }
    const c = sql[i];
    if (!dol && c === "'") q = !q;
    if (c === ";" && !q && !dol) { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter((x) => !/^(begin|commit)$/i.test(x));
}

describe("demonstração ao vivo (clínica de endocrinologia)", () => {
  it("cria funis com visitas e leads, guarda o futuro na fila e solta na hora certa", async () => {
    const db = await freshDb();
    const owner = await signUp(db, "clivasuporte@gmail.com", "Cliva");
    await db.exec(readFileSync("supabase/seed/demo_clinica_endocrino.sql", "utf8"));
    const one = async <T,>(sql: string, p: unknown[] = [owner.orgId]) => (await db.query<T>(sql, p)).rows;
    const num = async (sql: string, p?: unknown[]) => Number((await one<{ n: string }>(sql, p))[0].n);
    const before = {
      pat: await num(`select count(*) n from schedule_patients where organization_id = $1 and notes = 'demo-endo'`),
      appt: await num(`select count(*) n from schedule_appointments where organization_id = $1 and notes = 'demo-endo'`),
      offers: await num(`select count(*) n from sales_offers where organization_id = $1`),
    };

    // sem a clínica de demonstração o script recusa; depois dela, roda
    // 1ª tentativa parou no meio (esquema criado, nada ligado); a 2ª, comando por
    // comando e sem transação em comum, limpa a sobra e liga do zero
    const parts = statements(aoVivo());
    const main = parts.findIndex((x) => x.includes("v_email text :="));
    expect(main).toBeGreaterThan(10);
    for (const x of parts.slice(0, main)) await db.exec(x);
    const t0 = Date.now();
    for (const x of parts) await db.exec(x);
    console.log("ao vivo em", Date.now() - t0, "ms");

    // 4 funis publicados, etapas do construtor dos modelos
    const flows = await one<{ id: string; slug: string; steps: number; int: number }>(
      `select f.id, f.slug, (select count(*)::int from flow_steps s where s.flow_id = f.id) steps,
              (select position from flow_steps s where s.flow_id = f.id and s.config->>'key' = 'interesse') int
       from flows f where organization_id = $1 and status = 'published' order by created_at, slug`);
    expect(flows.map((f) => [f.slug, f.steps, f.int]).sort()).toEqual([
      ["emagrecimento-metabolismo", 11, 7], ["pele-rejuvenescimento", 11, 7], ["protese-mamaria", 10, 6], ["vasinhos-varizes", 10, 6],
    ]);

    // nada do futuro no painel
    const future = await one<Record<string, string>>(`
      select (select count(*) from lead_sessions where organization_id = $1 and created_at > ${at(NOW)}) leads,
             (select count(*) from events where organization_id = $1 and created_at > ${at(NOW)}) events,
             (select count(*) from schedule_patients where organization_id = $1 and created_at > ${at(NOW)}) pats,
             (select count(*) from schedule_appointments where organization_id = $1 and created_at > ${at(NOW)}) appts,
             (select count(*) from sales_offers where organization_id = $1 and offered_at > ${at(NOW)}) offers,
             (select count(*) from sales_followups where organization_id = $1 and sent_at > ${at(NOW)}) fus`);
    expect(Object.values(future[0]).map(Number)).toEqual([0, 0, 0, 0, 0, 0]);

    const st = await one<Record<string, string>>(`
      select (select count(*) from lead_sessions where organization_id = $1) leads,
             (select count(*) from lead_sessions where organization_id = $1 and status = 'scheduled') sched,
             (select count(*) from events where organization_id = $1 and type = 'appointment_booked') booked_ev,
             (select count(*) from events where organization_id = $1 and type = 'page_view') visits,
             (select count(*) from lead_answers where organization_id = $1) answers,
             (select count(*) from cliva_demo.leads) q_leads, (select count(*) from cliva_demo.events) q_events,
             (select count(*) from cliva_demo.appts) q_appts, (select count(*) from cliva_demo.patients) q_pats,
             (select count(*) from cliva_demo.lead_updates) q_upd`);
    console.log("ao vivo", JSON.stringify(st[0]));
    const s = Object.fromEntries(Object.entries(st[0]).map(([k, v]) => [k, Number(v)]));
    expect(s.leads).toBeGreaterThan(1000);
    expect(s.sched / s.leads).toBeGreaterThan(0.22);
    expect(s.visits).toBeGreaterThan(4000);
    expect(s.answers).toBe(s.leads * 4);
    // cada lead agendado gerou o evento "agendado" uma vez, com a hora em que marcou
    expect(s.booked_ev).toBe(s.sched);
    expect(await num(`select count(*) n from events where organization_id = $1 and type = 'appointment_booked' and created_at > ${at(NOW)}`)).toBe(0);
    expect(s.q_leads).toBeGreaterThan(500);
    expect(s.q_appts).toBeGreaterThan(500);
    expect(s.q_upd).toBeGreaterThan(50);

    // lead ligado à paciente e ao horário que ela marcou (o lead vem antes)
    const linked = await one<{ n: string; bad: string }>(`
      select count(*) n, count(*) filter (where l.created_at >= a.created_at) bad
      from schedule_appointments a join lead_sessions l on l.id = a.lead_session_id where a.organization_id = $1`);
    expect(Number(linked[0].n)).toBeGreaterThan(300);
    expect(Number(linked[0].bad)).toBe(0);

    // agenda em dia com o relógio
    expect(await num(`select count(*) n from schedule_appointments where organization_id = $1 and notes = 'demo-endo'
      and status in ('registered', 'confirmed', 'in_progress') and ends_at <= ${at(NOW)}`)).toBe(0);

    // analytics do funil (como a dona da conta vê) e o caminho dos funis na área da equipe
    const ov = await as(db, { role: "authenticated", userId: owner.userId }, (q) =>
      q<{ j: { totals: Record<string, number>; steps: { views: number }[] } }>(
        `select analytics_overview($1, ${at("2026-11-04T00:00:00-03:00")}, ${at("2026-12-05T00:00:00-03:00")}, $2) j`, [owner.orgId, flows[0].id]));
    console.log("analytics 30d", flows[0].slug, JSON.stringify(ov.rows[0].j.totals));
    expect(ov.rows[0].j.totals.visits).toBeGreaterThan(250);
    expect(ov.rows[0].j.totals.appointments).toBeGreaterThan(10);
    expect(ov.rows[0].j.steps.length).toBeGreaterThanOrEqual(10);
    const portal = await as(db, { role: "service_role" }, (q) =>
      q<{ j: { flows: { name: string; visits: number }[]; booked: { who: string; kind: string; total: number }[] } }>(
        `select staff_portal_funnels($1, ${at("2026-11-04T00:00:00-03:00")}, ${at(NOW)}) j`, [owner.orgId]));
    console.log("portal booked", JSON.stringify(portal.rows[0].j.booked));
    expect(portal.rows[0].j.flows.filter((f) => f.visits > 0)).toHaveLength(4);
    expect(portal.rows[0].j.booked.map((b) => b.kind)).toEqual(expect.arrayContaining(["ai", "human"]));

    // um dia depois: o relógio soltou leads, visitas, horários; nada falhou
    const tick = await one<{ j: Record<string, number> }>(`select cliva_demo.tick(${at("2026-12-05T15:00:00-03:00")}) j`, []);
    console.log("tick +1 dia", JSON.stringify(tick[0].j));
    expect(tick[0].j.leads).toBeGreaterThan(5);
    expect(tick[0].j.events).toBeGreaterThan(200);
    expect(tick[0].j.appts).toBeGreaterThan(3);
    expect(tick[0].j.lead_updates).toBeGreaterThan(5);
    expect(await num(`select count(*) n from schedule_appointments where organization_id = $1 and notes = 'demo-endo'
      and status in ('registered', 'confirmed', 'in_progress') and ends_at <= ${at("2026-12-05T15:00:00-03:00")}`)).toBe(0);
    const tries = await one<{ n: string }>(`select (select count(*) from cliva_demo.appts where tries > 0) + (select count(*) from cliva_demo.leads where tries > 0)
      + (select count(*) from cliva_demo.offers where tries > 0) + (select count(*) from cliva_demo.patients where tries > 0) n`, []);
    expect(Number(tries[0].n)).toBe(0);

    // desligar: o futuro da clínica volta para o painel, os funis e os leads saem
    await db.exec(readFileSync("supabase/seed/demo_ao_vivo_remove.sql", "utf8"));
    expect(await num(`select count(*) n from flows where organization_id = $1`)).toBe(0);
    expect(await num(`select count(*) n from lead_sessions where organization_id = $1`)).toBe(0);
    expect(await num(`select count(*) n from schedule_patients where organization_id = $1 and notes = 'demo-endo'`)).toBe(before.pat);
    expect(await num(`select count(*) n from schedule_appointments where organization_id = $1 and notes = 'demo-endo'`)).toBe(before.appt);
    expect(await num(`select count(*) n from sales_offers where organization_id = $1`)).toBe(before.offers);
    expect((await one<{ r: string | null }>(`select to_regclass('cliva_demo.cfg')::text r`, []))[0].r).toBeNull();

    // ligar de novo e deixar o relógio correr até junho: tudo o que já tinha hora saiu da fila,
    // sem erro (só fica o que a própria clínica de demonstração marcou para depois de junho)
    await db.exec(aoVivo());
    const FAR = "2027-06-15T12:00:00-03:00";
    const far = await one<{ j: Record<string, number> }>(`select cliva_demo.tick(${at(FAR)}) j`, []);
    console.log("tick junho", JSON.stringify(far[0].j));
    const due = ["leads", "answers", "events", "patients", "appts", "offers", "followups", "members", "lead_updates"]
      .map((t) => `(select count(*) from cliva_demo.${t} where drip_at <= ${at(FAR)} or tries > 0)`).join(" + ");
    expect(await num(`select ${due} n`, [])).toBe(0);
    expect(await num(`select (select count(*) from cliva_demo.leads) + (select count(*) from cliva_demo.events) + (select count(*) from cliva_demo.lead_updates) n`, [])).toBe(0);
    // desligar depois do fim: a clínica volta inteira
    await db.exec(readFileSync("supabase/seed/demo_ao_vivo_remove.sql", "utf8"));
    expect(await num(`select count(*) n from schedule_patients where organization_id = $1 and notes = 'demo-endo'`)).toBe(before.pat);
    expect(await num(`select count(*) n from schedule_appointments where organization_id = $1 and notes = 'demo-endo'`)).toBe(before.appt);
    expect(await num(`select count(*) n from sales_offers where organization_id = $1`)).toBe(before.offers);
  }, 600_000);
});
