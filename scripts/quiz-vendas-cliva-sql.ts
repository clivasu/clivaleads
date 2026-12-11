// SQL dos quizzes de venda da Cliva (Brasil e México) na conta clivasuporte@gmail.com.
//
//   QUIZ_SQL=1 npx vite-node -c vitest.config.ts scripts/quiz-vendas-cliva-sql.ts > supabase/deploy/QUIZZES_CLIVA.sql
//   QUIZ_SQL=remove npx vite-node -c vitest.config.ts scripts/quiz-vendas-cliva-sql.ts > supabase/deploy/quizzes_cliva_remove.sql
import type { FlowStep } from "@/lib/types";
import type { Quiz } from "./quiz-blocks";
import { QUIZ_BR } from "./quiz-vendas-cliva-br";
import { QUIZ as QUIZ_ES } from "./quiz-vendas-cliva-es";

export const QUIZZES: Quiz[] = [QUIZ_BR, QUIZ_ES];
const EMAIL = "clivasuporte@gmail.com";

const sqlText = (s: string) => `'${s.replace(/'/g, "''")}'`;
const sqlJson = (v: unknown) => {
  const j = JSON.stringify(v);
  if (j.includes("$cfg$")) throw new Error("conteúdo com $cfg$");
  return `$cfg$${j}$cfg$::jsonb`;
};

// O editor guarda os blocos de uma seção em config.__children.
const stored = (s: FlowStep): Record<string, unknown> => (s.children?.length ? { ...s.config, __children: s.children } : { ...s.config });

const ORG = `select o.id, o.slug from public.organizations o
  join public.organization_members m on m.organization_id = o.id and m.role = 'owner'
  join auth.users u on u.id = m.user_id
  where lower(u.email) = ${sqlText(EMAIL)}
  order by o.created_at limit 1`;

const SLUGS = QUIZZES.map((q) => sqlText(q.slug)).join(", ");

function block(q: Quiz): string {
  const inserts = q.steps
    .map((s, i) => `    insert into public.flow_steps (flow_id, position, type, config) values (v_flow, ${i}, ${sqlText(s.type)}, ${sqlJson(stored(s))});`)
    .join("\n");
  return `  -- ${q.name}: cliva.me/<sua clínica>/${q.slug}
  v_flow := null; v_status := null;
  select id, status::text into v_flow, v_status from public.flows where organization_id = v_org and slug = ${sqlText(q.slug)};
  if v_status is null or v_status = 'draft' then
    if v_flow is null then
      insert into public.flows (organization_id, name, slug, procedure, description, status, settings)
      values (v_org, ${sqlText(q.name)}, ${sqlText(q.slug)}, ${sqlText(q.procedure)}, ${sqlText(q.description)}, 'draft', ${sqlJson(q.settings)})
      returning id into v_flow;
    else
      -- rascunho antigo: conteúdo novo, e o que você já configurou (como o pixel) fica
      update public.flows set settings = coalesce(settings, '{}'::jsonb) || ${sqlJson(q.settings)} where id = v_flow;
      delete from public.flow_steps where flow_id = v_flow;
    end if;
${inserts}
  end if;`;
}

export function quizzesSql(): string {
  return `-- ============================================================================
-- Cliva: quizzes de venda (Brasil e México)
-- Conta: ${EMAIL}. Rodar no SQL Editor do Supabase.
-- Gerado por scripts/quiz-vendas-cliva-sql.ts (não editar à mão).
-- Rode só DEPOIS do deploy com o bloco "Prévia da clínica".
-- ============================================================================
--
-- Mexe só nestes dois funis dessa conta:
${QUIZZES.map((q) => `--   - ${q.slug}: ${q.name}, ${q.steps.length} etapas, em RASCUNHO`).join("\n")}
-- Se o funil não existe, cria. Se existe em rascunho, atualiza o conteúdo e
-- mantém o pixel. Se já está publicado, NÃO mexe (o resumo no fim avisa).
-- Rodar de novo não duplica. Desfazer: quizzes_cliva_remove.sql

begin;
do $$
declare
  v_org    uuid;
  v_flow   uuid;
  v_status text;
begin
  select id into v_org from (${ORG}) o;
  if v_org is null then raise exception 'Conta ${EMAIL} não encontrada (ou sem clínica).'; end if;

${QUIZZES.map(block).join("\n\n")}
end $$;
commit;

-- Resumo (confira o resultado)
with org as (${ORG})
select f.name as quiz,
       f.status::text as situacao,
       'https://cliva.me/' || org.slug || '/' || f.slug as link,
       (select count(*) from public.flow_steps s where s.flow_id = f.id)::int as etapas,
       case when exists (select 1 from public.flow_steps s where s.flow_id = f.id and s.type = 'clinic_preview')
            then 'versão nova' else 'versão antiga (já estava publicado, não mexi)' end as conteudo
  from org join public.flows f on f.organization_id = org.id and f.slug in (${SLUGS})
 order by f.name;
`;
}

export function quizzesRemoveSql(): string {
  return `-- Desfaz QUIZZES_CLIVA.sql: apaga os quizzes de venda da conta ${EMAIL}
-- (as etapas saem junto). Só apaga o que ainda está em RASCUNHO e sem contatos.
begin;
delete from public.flows f
using (${ORG}) org
where f.organization_id = org.id
  and f.slug in (${SLUGS})
  and f.status::text = 'draft'
  and not exists (select 1 from public.lead_sessions l where l.flow_id = f.id);
commit;
`;
}

// O vite-node não repassa o caminho do arquivo em process.argv.
const mode = typeof process !== "undefined" ? process.env.QUIZ_SQL : undefined;
if (mode) process.stdout.write(mode === "remove" ? quizzesRemoveSql() : quizzesSql());
