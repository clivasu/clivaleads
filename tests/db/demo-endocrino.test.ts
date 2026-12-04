import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { as, freshDb, signUp } from "./harness";
import { defaultRules } from "@/lib/sales/config";
import { buildModel, dayOf, metrics, monthOf, monthStart, mLab } from "@/lib/sales/engine";
import { goalView, proView, teamView } from "@/lib/sales/insights";
import type { SalesData, StepKind } from "@/lib/sales/types";

// Lê a clínica como a tela do Ecossistema lê (mesmo formato de lib/data/sales.ts).
async function load(db: PGlite, org: string, now: string): Promise<SalesData> {
  const q = async <T,>(sql: string) => (await db.query<T>(sql, [org])).rows;
  const n = (v: unknown) => Number(v ?? 0) || 0;
  const funnels = await q<Record<string, unknown>>(`select * from sales_funnels where organization_id = $1 order by position`);
  const steps = await q<Record<string, unknown>>(`select * from sales_funnel_steps where organization_id = $1`);
  const order: StepKind[] = ["entry", "up", "ds1", "ds2"];
  const plan = (await q<Record<string, unknown>>(`select * from sales_plan where organization_id = $1`))[0];
  const goal = (await q<Record<string, unknown>>(`select * from sales_goals where organization_id = $1`))[0];
  return {
    available: true, demo: false, canEdit: true, orgName: "Demo", now, teamReady: true,
    funnels: funnels.map((f) => ({
      id: f.id as string, name: f.name as string, code: f.code as string, color: f.color as string, returnDays: n(f.return_days),
      bridgeTo: (f.bridge_to as string) ?? null, position: n(f.position), active: Boolean(f.active), professionalId: (f.professional_id as string) ?? null,
      steps: steps.filter((s) => s.funnel_id === f.id).map((s) => ({ kind: s.kind as StepKind, procedure: s.procedure_name as string, price: n(s.price), cost: n(s.cost), minutes: n(s.minutes) }))
        .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)),
    })),
    offers: (await q<Record<string, unknown>>(`select * from sales_offers where organization_id = $1 order by offered_at`)).map((o) => ({
      id: o.id as string, funnelId: o.funnel_id as string, kind: o.step_kind as "up", appointmentId: (o.appointment_id as string) ?? null, patientId: (o.patient_id as string) ?? null,
      patientName: o.patient_name as string, accepted: Boolean(o.accepted), price: n(o.price), cost: n(o.cost), minutes: n(o.minutes), reason: (o.reason as string) ?? null,
      via: o.via as "agenda", at: new Date(o.offered_at as string).toISOString(), sellerId: (o.seller_id as string) ?? null,
    })),
    appts: (await q<Record<string, unknown>>(`select * from schedule_appointments where organization_id = $1 order by starts_at`)).map((a) => ({
      id: a.id as string, patientId: (a.patient_id as string) ?? null, patientName: a.patient_name as string, procedure: a.procedure_name as string,
      at: new Date(a.starts_at as string).toISOString(), status: a.status as string, professionalId: a.professional_id as string, bookedBy: (a.booked_by as string) ?? null,
      createdAt: new Date(a.created_at as string).toISOString(), isReturn: Boolean(a.is_return),
    })),
    patients: (await q<Record<string, unknown>>(`select * from schedule_patients where organization_id = $1`)).map((p) => ({
      id: p.id as string, name: p.name as string, phone: (p.phone as string) ?? "", source: (p.source as string) ?? "", createdAt: new Date(p.created_at as string).toISOString(),
    })),
    plan: { name: plan.name as string, price: n(plan.price), cost: n(plan.cost), minutes: n(plan.minutes), enabled: Boolean(plan.enabled) },
    members: (await q<Record<string, unknown>>(`select * from sales_plan_members where organization_id = $1`)).map((m) => ({
      id: m.id as string, patientId: m.patient_id as string, fromFunnelId: (m.from_funnel_id as string) ?? null, price: n(m.price),
      startedAt: new Date(m.started_at as string).toISOString().slice(0, 10), endedAt: m.ended_at ? new Date(m.ended_at as string).toISOString().slice(0, 10) : null,
    })),
    rules: defaultRules(),
    followups: (await q<Record<string, unknown>>(`select * from sales_followups where organization_id = $1`)).map((f) => ({
      id: f.id as string, patientId: (f.patient_id as string) ?? null, patientName: f.patient_name as string, rule: f.rule as "posfu", at: new Date(f.sent_at as string).toISOString(),
      sellerId: (f.seller_id as string) ?? null,
    })),
    procedures: [],
    team: (await q<Record<string, unknown>>(`select * from sales_team where organization_id = $1 order by position`)).map((t) => ({
      id: t.id as string, name: t.name as string, kind: t.kind as "human", role: t.role as string, commissionPct: n(t.commission_pct), monthlyCost: n(t.monthly_cost), color: t.color as string, active: true,
    })),
    pros: (await q<{ id: string; name: string }>(`select id, name from schedule_professionals where organization_id = $1`)),
    goal: goal ? { target: n(goal.monthly_target), month: new Date(goal.target_month as string).toISOString().slice(0, 10) } : null,
  };
}

const k = (v: number) => `${Math.round(v / 1000)}k`;
// Data fixa da leitura: tudo até aqui sai igual em qualquer dia em que o script rodar depois
// (semente fixa; o sorteio só muda a partir da hora em que o script roda).
const NOW = "2026-12-03T15:00:00.000Z";

// Script da clínica de endocrinologia (supabase/seed/demo_clinica_endocrino.sql).
describe("demonstração clínica de endocrinologia", () => {
  it("cria a clínica, a agenda cheia até maio e os números do painel", async () => {
    const db = await freshDb();
    const owner = await signUp(db, "clivasuporte@gmail.com", "Cliva");
    const other = await signUp(db, "outra@clinica.com");
    // funil que a conta já tinha: vai para o fim do quadro e volta quando a demonstração sai
    const own = (await db.query<{ id: string }>(`insert into sales_funnels (organization_id, name, code, position) values ($1, 'Funil da Cliva', 'CLV', 0) returning id`, [owner.orgId])).rows[0].id;
    let seed = readFileSync("supabase/seed/demo_clinica_endocrino.sql", "utf8");
    if (process.env.DEMO_SEED) seed = seed.replace("setseed(0.31)", `setseed(${Number(process.env.DEMO_SEED)})`); // calibrar com outra semente
    const t0 = Date.now();
    const summary = await db.exec(seed);
    console.log("seed em", Date.now() - t0, "ms", JSON.stringify(summary.at(-1)?.rows));
    const one = async <T,>(sql: string, p: unknown[] = [owner.orgId]) => (await db.query<T>(sql, p)).rows;

    // agenda: sem domingos nem feriados; sábado só de manhã; cheia até 31/mai/2027
    const ag = (await one<Record<string, number>>(`
      with a as (select *, (starts_at at time zone 'America/Sao_Paulo') as s, (ends_at at time zone 'America/Sao_Paulo') as e
                 from schedule_appointments where organization_id = $1 and status <> 'cancelled')
      select (select count(*)::int from a where extract(isodow from s) = 7) as sundays,
             (select count(*)::int from a where s::date in ('2026-09-07','2026-11-20','2026-12-25','2027-01-01','2027-02-09','2027-04-21','2027-05-27')) as holidays,
             (select count(*)::int from a where extract(isodow from s) = 6 and e::time > '12:00') as sat_after_noon,
             (select count(*)::int from a where s::time < '08:00' or e::time > '18:00' or (s::time < '13:00' and e::time > '12:00')) as off_hours,
             (select max(s::date) = '2027-05-31' from a)::int as until_may,
             (select count(distinct professional_id)::int from a) as profs`))[0];
    console.log("agenda", JSON.stringify(ag));
    expect(ag).toMatchObject({ sundays: 0, holidays: 0, sat_after_noon: 0, off_hours: 0, until_may: 1, profs: 4 });

    // ocupação por médico e mês (minutos marcados ÷ minutos do expediente)
    const occ = await one<{ pro: string; m: string; n: number; occ: number }>(`
      with days as (select d::date as d from generate_series(date '2026-07-01', date '2027-05-31', interval '1 day') d
                    where extract(isodow from d) <> 7),
      a as (select p.name as pro, to_char(starts_at at time zone 'America/Sao_Paulo', 'YYYY-MM') as m, count(*) as n,
                   sum(extract(epoch from ends_at - starts_at) / 60) as mins
            from schedule_appointments x join schedule_professionals p on p.id = x.professional_id
            where x.organization_id = $1 and x.status <> 'cancelled' group by 1, 2),
      cap as (select to_char(d, 'YYYY-MM') as m, sum(case when extract(isodow from d) = 6 then 240 else 540 end) as mins from days group by 1)
      select a.pro, a.m, a.n::int, round((a.mins / cap.mins)::numeric, 2)::float as occ from a join cap using (m) order by 1, 2`);
    const occBy = new Map<string, string[]>();
    for (const r of occ) occBy.set(r.pro, [...(occBy.get(r.pro) ?? []), `${r.m.slice(2)}:${r.n}/${Math.round(r.occ * 100)}%`]);
    for (const [p, v] of occBy) console.log("ocupação", p, v.join(" "));

    // números do Ecossistema, pelo mesmo motor da tela
    const data = await load(db, owner.orgId, NOW);
    const model = buildModel(data);
    const today = dayOf(data.now);
    const rows: string[] = [];
    for (let mi = monthOf(dayOf("2026-07-01T12:00:00Z")); mi <= monthOf(dayOf("2027-05-15T12:00:00Z")); mi++) {
      const a = monthStart(mi), b = monthStart(mi + 1);
      if (a > today) { rows.push(`${mLab(mi)} agenda ${k(model.booked.get(mi) ?? 0)}`); continue; }
      const m = metrics(model, a, Math.min(b, today + 1));
      rows.push(`${mLab(mi)} ${k(m.rev)}${b > today ? ` (+agenda ${k(model.booked.get(mi) ?? 0)})` : ""}`);
      if (process.env.DEMO_DEBUG) console.log(mLab(mi), model.funnels.map((f) => `${f.code} ${k(m.F[f.id].rev)}`).join(" "), "plano", k(m.planRev));
    }
    console.log("faturamento por mês:", rows.join(" · "));
    const m30 = metrics(model, today - 29, today + 1);
    console.log("30 dias:", k(m30.rev), "lucro", k(m30.profit), "plano", k(m30.mrr), m30.planActive, "assinantes", "unmatched", JSON.stringify(model.unmatched.slice(0, 3)));
    for (const p of model.pros) { const s = m30.pro[p.id]; console.log("médico", p.name, s && `atend ${s.n} fat ${k(s.rev)} lucro ${k(s.rev - s.cost)} ofertas ${s.offers}/${s.acc}`); }
    for (const t of model.team) { const s = m30.sel[t.id]; console.log("equipe", t.name, s && `ofertas ${s.offers} aceitas ${s.acc} vendido ${k(s.sold)} viaFU ${k(s.viaFu)} fu ${s.fu} agendou ${s.books} atend ${s.touch.size}`); }
    for (const f of model.funnels) { const F = m30.F[f.id]; console.log("funil", f.code, k(F.rev), "ent", F.ent, F.steps.map((s) => `${s.kind} ${s.a}/${s.n}`).join(" ")); }

    // o que a demonstração mostra: ~R$ 400 mil/mês crescendo, meta de R$ 500 mil em abril
    const rev = (mi: number) => metrics(model, monthStart(mi), monthStart(mi + 1)).rev;
    const jul = monthOf(dayOf("2026-07-15T12:00:00Z"));
    const months = [0, 1, 2, 3, 4].map((i) => rev(jul + i));
    for (const v of months) { expect(v).toBeGreaterThan(330_000); expect(v).toBeLessThan(480_000); }
    expect(months[4]).toBeGreaterThan(months[0]);
    expect(m30.rev).toBeGreaterThan(380_000); expect(m30.rev).toBeLessThan(480_000);
    expect(model.unmatched).toEqual([]);
    const g = goalView(model)!;
    expect(g.target).toBe(500_000); expect(mLab(g.targetMi)).toBe("abr 27");
    expect(g.progress).toBeGreaterThan(0.75); expect(g.progress).toBeLessThan(0.97);
    expect(g.ahead).toBeGreaterThan(5_000);
    // equipe: Fernanda vende mais, Priscila menos, a IA atende mais e economiza
    const tv = teamView(model, m30);
    expect(tv.best?.t.name).toBe("Fernanda Lopes"); expect(tv.worst?.t.name).toBe("Priscila Rocha");
    expect(tv.aiTouch).toBeGreaterThan(Math.max(...tv.humans.map((r) => r.touch)));
    expect(tv.aiSaved).toBeGreaterThan(0);
    console.log("IA economizou", k(tv.aiSaved), "equivale a", tv.aiEquiv.toFixed(1), "secretárias; atendimento humano", tv.humanPerTouch.toFixed(2));
    // médicos: os quatro perfis
    const pv = proView(model, m30), q = Object.fromEntries(pv.rows.map((r) => [r.p.name.split(" ·")[0], r.q]));
    expect(q).toEqual({ "Dr. Rafael": "mm", "Dra. Helena": "lm", "Dra. Camila": "ml", "Dr. André": "ll" });

    // a outra clínica não recebe nada
    const otherN = await one<{ n: number }>(`select (select count(*) from schedule_appointments where organization_id = $1) + (select count(*) from sales_team where organization_id = $1) as n`, [other.orgId]);
    expect(Number(otherN[0].n)).toBe(0);

    // dono lê a equipe e a meta pela RLS
    const team = await as(db, { role: "authenticated", userId: owner.userId }, async (q) => (await q<{ n: number }>(`select count(*)::int as n from sales_team`)).rows[0].n);
    expect(team).toBe(3);

    // rodar de novo não duplica
    await expect(db.exec(seed)).rejects.toThrow(/já existe/);

    // atualizar: horários que já passaram viram concluídos
    await db.exec(readFileSync("supabase/seed/demo_clinica_endocrino_atualizar.sql", "utf8"));
    const open = await one<{ n: number }>(`select count(*)::int as n from schedule_appointments where organization_id = $1 and notes = 'demo-endo' and ends_at < now() and status not in ('done', 'cancelled')`);
    expect(open[0].n).toBe(0);

    // remover: sai tudo da demonstração e o funil da conta volta para o topo
    await db.exec(readFileSync("supabase/seed/demo_clinica_endocrino_remove.sql", "utf8"));
    const left = (await one<Record<string, number>>(`
      select (select count(*)::int from schedule_appointments where organization_id = $1) as appts,
             (select count(*)::int from schedule_patients where organization_id = $1) as patients,
             (select count(*)::int from sales_offers where organization_id = $1) as offers,
             (select count(*)::int from sales_followups where organization_id = $1) as fus,
             (select count(*)::int from sales_plan_members where organization_id = $1) as members,
             (select count(*)::int from sales_team where organization_id = $1) as team,
             (select count(*)::int from sales_goals where organization_id = $1) as goals,
             (select count(*)::int from schedule_professionals where organization_id = $1 and name like '%·%') as pros,
             (select count(*)::int from schedule_procedures where organization_id = $1) as procs,
             (select count(*)::int from sales_funnels where organization_id = $1) as funnels`))[0];
    expect(left).toEqual({ appts: 0, patients: 0, offers: 0, fus: 0, members: 0, team: 0, goals: 0, pros: 0, procs: 0, funnels: 1 });
    expect((await one<{ position: number }>(`select position from sales_funnels where id = $1`, [own]))[0].position).toBe(0);
  }, 600_000);
});
