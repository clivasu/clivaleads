-- ROLLBACK da 0023 (acesso da equipe por link e código). Reverter o código antes.
-- ATENÇÃO: apaga os links e códigos da equipe. Agenda, pacientes e funis continuam.
begin;
drop function if exists public.staff_portal_funnels(uuid, timestamptz, timestamptz);
drop table if exists public.staff_access;
commit;
select 'rollback da 0023: acessos da equipe removidos' as aviso;
