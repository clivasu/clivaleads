-- ROLLBACK da 0022 (equipe de vendas, meta e médico do funil). Reverter o código antes.
-- ATENÇÃO: apaga a equipe de vendas, a meta e quem ofereceu, enviou ou agendou.
-- Ofertas, follow-ups, agenda e funis continuam (só perdem essas colunas).
begin;
alter table public.sales_offers drop constraint if exists sales_offers_seller_fk;
alter table public.sales_followups drop constraint if exists sales_followups_seller_fk;
alter table public.schedule_appointments drop constraint if exists schedule_appointments_booked_by_fk;
alter table public.sales_funnels drop constraint if exists sales_funnels_professional_fk;
alter table public.sales_offers drop column if exists seller_id;
alter table public.sales_followups drop column if exists seller_id;
alter table public.schedule_appointments drop column if exists booked_by;
alter table public.sales_funnels drop column if exists professional_id;
drop table if exists public.sales_goals;
drop table if exists public.sales_team;
commit;
select 'rollback da 0022: equipe de vendas e meta removidas' as aviso;
