-- ROLLBACK da 0021 (ecossistema de funis). Reverter o código antes.
-- ATENÇÃO: apaga os funis comerciais, as ofertas marcadas, as regras, o plano,
-- os assinantes e o histórico de follow-up. Não rodar sem autorização.
-- Agenda, pacientes e leads não são tocados.
begin;
drop table if exists public.sales_followups;
drop table if exists public.sales_plan_members;
drop table if exists public.sales_plan;
drop table if exists public.sales_rules;
drop table if exists public.sales_offers;
drop table if exists public.sales_funnel_steps;
drop table if exists public.sales_funnels;
drop index if exists public.schedule_appointments_id_org_key;
commit;
select 'rollback da 0021: tabelas do ecossistema de funis removidas' as aviso;
