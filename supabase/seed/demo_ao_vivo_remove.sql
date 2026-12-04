-- ============================================================================
-- Cliva — desliga a DEMONSTRAÇÃO AO VIVO (clivasuporte@gmail.com)
-- Rodar no SQL Editor do Supabase.
-- Desfaz só o que demo_ao_vivo.sql criou:
--   - para o relógio (pg_cron);
--   - devolve para a agenda da clínica de demonstração o que estava na fila
--     (pacientes, horários, ofertas, follow-ups e assinantes futuros);
--   - apaga os 4 funis da demonstração com as visitas, os leads e as respostas;
--   - apaga o esquema cliva_demo.
-- A clínica de demonstração (médicos, agenda, ecossistema) continua.
-- O plano Elite em cortesia continua: ajuste no admin se quiser.
-- ============================================================================

-- relógio
do $$
begin
  if to_regclass('cron.job') is not null then
    perform cron.unschedule(jobid) from cron.job where jobname = 'cliva-demo-ao-vivo';
  end if;
end $$;

begin;
do $$
declare
  v_org uuid;
  n int;
begin
  if to_regclass('cliva_demo.cfg') is null then
    raise notice 'O ao vivo não está ligado. Nada a remover.';
    return;
  end if;
  select org into v_org from cliva_demo.cfg limit 1;

  -- o que ainda não tinha chegado a hora volta para o painel (sem os leads)
  delete from cliva_demo.leads;
  delete from cliva_demo.answers;
  delete from cliva_demo.events;
  delete from cliva_demo.lead_updates;
  update cliva_demo.patients set lead_session_id = null;
  update cliva_demo.appts set lead_session_id = null, flow_id = null;
  perform cliva_demo.tick('infinity', false);

  delete from public.flows where organization_id = v_org
    and slug in ('emagrecimento-metabolismo', 'protese-mamaria', 'pele-rejuvenescimento', 'vasinhos-varizes');
  get diagnostics n = row_count;
  raise notice 'Ao vivo desligado: % funis removidos (com visitas e leads).', n;
end $$;
drop schema if exists cliva_demo cascade;
commit;
