-- ============================================================================
-- Cliva — atualiza a DEMONSTRAÇÃO da clínica de endocrinologia
-- Conta: clivasuporte@gmail.com. Rodar quando quiser (por exemplo, antes de
-- uma apresentação): marca como concluídos os horários da demonstração que
-- já passaram, para a Agenda mostrar o dia certo.
-- O painel do Ecossistema não precisa disso: ele conta pela data e hora.
-- ============================================================================
update public.schedule_appointments a
set status = 'done'
where a.notes = 'demo-endo'
  and a.status in ('registered', 'confirmed', 'in_progress')
  and a.ends_at < now()
  and a.organization_id in (
    select m.organization_id from public.organization_members m
    join auth.users u on u.id = m.user_id
    where lower(u.email) = 'clivasuporte@gmail.com' and m.role = 'owner');
