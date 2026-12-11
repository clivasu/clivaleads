import { describe, expect, it } from "vitest";
import { freshDb, signUp } from "./harness";
import { QUIZZES, quizzesRemoveSql, quizzesSql } from "@/scripts/quiz-vendas-cliva-sql";

describe("SQL dos quizzes de venda", () => {
  it("recusa quando a conta não existe", async () => {
    const db = await freshDb();
    await expect(db.exec(quizzesSql())).rejects.toThrow(/não encontrada/);
  });

  it("cria, atualiza o rascunho sem perder o pixel e não mexe no publicado", async () => {
    const db = await freshDb();
    const other = await signUp(db, "outra@clinica.com", "Outra");
    const { orgId } = await signUp(db, "clivasuporte@gmail.com", "Cliva");
    const [br, es] = QUIZZES;
    const flow = async (slug: string) =>
      (await db.query<{ id: string; status: string; settings: Record<string, unknown>; steps: number; types: string[] }>(
        `select f.id, f.status, f.settings, count(s.*)::int steps, array_agg(s.type order by s.position) types
         from flows f left join flow_steps s on s.flow_id = f.id where f.organization_id = $1 and f.slug = $2 group by f.id`, [orgId, slug])).rows[0];

    // rascunho antigo do quiz em espanhol, já com pixel
    const old = (await db.query<{ id: string }>(
      `insert into flows (organization_id, name, slug, status, settings) values ($1, 'Velho', $2, 'draft', '{"metaPixelId":"123","seoTitle":"velho"}') returning id`, [orgId, es.slug])).rows[0].id;
    await db.query(`insert into flow_steps (flow_id, position, type, config) values ($1, 0, 'text', '{"body":"velho"}')`, [old]);

    await db.exec(quizzesSql());
    const a = await flow(br.slug), b = await flow(es.slug);
    expect(a).toMatchObject({ status: "draft", steps: br.steps.length });
    expect(a.types).toEqual(br.steps.map((s) => s.type));
    expect(b).toMatchObject({ id: old, status: "draft", steps: es.steps.length });
    expect(b.settings).toMatchObject({ metaPixelId: "123", seoTitle: es.settings.seoTitle, language: "es" });

    // blocos de dentro das seções vão junto
    const last = (await db.query<{ config: { __children: unknown[] } }>(`select config from flow_steps where flow_id = $1 order by position desc limit 1`, [a.id])).rows[0];
    expect(last.config.__children.length).toBe(br.steps.at(-1)!.children!.length);

    // publicado: rodar de novo não altera nada
    await db.query(`update flows set status = 'published' where id = $1`, [a.id]);
    await db.query(`delete from flow_steps where flow_id = $1 and position > 2`, [a.id]);
    await db.exec(quizzesSql());
    expect((await flow(br.slug)).steps).toBe(3);
    expect((await flow(es.slug)).steps).toBe(es.steps.length);
    expect((await db.query<{ n: number }>(`select count(*)::int n from flows where organization_id = $1`, [other.orgId])).rows[0].n).toBe(0);

    // desfazer só apaga o rascunho
    await db.exec(quizzesRemoveSql());
    expect(await flow(es.slug)).toBeUndefined();
    expect((await flow(br.slug)).status).toBe("published");
  });
});
