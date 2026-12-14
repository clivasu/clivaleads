-- ============================================================================
-- Cliva — remove as conversas da IA da DEMONSTRAÇÃO (demo_ia_vendas.sql)
-- Conta: clivasuporte@gmail.com. Rodar no SQL Editor do Supabase.
-- ============================================================================
-- Apaga as conversas da IA guardadas no Ecossistema dessa clínica.
-- As vendas e os horários continuam na agenda como estão (marcados pela Lia):
-- são dados de demonstração e somem junto com demo_clinica_endocrino_remove.sql.
-- Para gerar tudo de novo do zero: remova a demonstração da clínica, crie de
-- novo (demo_clinica_endocrino.sql, e o ao vivo se usar) e rode demo_ia_vendas.sql.
do $$
declare
  v_org uuid;
  n int;
begin
  select o.id into v_org
  from public.organizations o
  join public.organization_members m on m.organization_id = o.id and m.role = 'owner'
  join auth.users u on u.id = m.user_id
  where lower(u.email) = 'clivasuporte@gmail.com'
  order by o.created_at limit 1;
  if v_org is null then raise exception 'Conta clivasuporte@gmail.com não encontrada.'; end if;
  if to_regclass('public.ai_conversations') is null then
    raise notice 'A tabela de conversas (0028) não existe: nada para apagar.';
    return;
  end if;
  delete from public.ai_conversations where organization_id = v_org;
  get diagnostics n = row_count;
  raise notice 'Conversas da IA apagadas: %.', n;
end $$;
