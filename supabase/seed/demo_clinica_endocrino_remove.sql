-- ============================================================================
-- Cliva — remove a DEMONSTRAÇÃO da clínica de endocrinologia
-- Conta: clivasuporte@gmail.com. Rodar no SQL Editor do Supabase.
-- Apaga só o que demo_clinica_endocrino.sql criou:
--   - pacientes e agendamentos marcados "demo-endo" (com ofertas, follow-ups
--     e assinantes do plano dessas pacientes);
--   - os 5 funis da demonstração e a equipe de vendas (Fernanda, Priscila, Lia);
--   - a meta de R$ 500 mil em abril/2027;
--   - médicos e procedimentos da demonstração que não tenham agendamento real.
-- Os funis que já eram da conta voltam para o topo do quadro.
-- A configuração do plano (Acompanhamento Mensal) fica: ajuste no painel se quiser.
-- ============================================================================
do $$
declare
  v_email text := 'clivasuporte@gmail.com';
  v_org   uuid;
  v_fid   uuid[];
  n_appt  int;
  n_pat   int;
begin
  select o.id into v_org
  from public.organizations o
  join public.organization_members m on m.organization_id = o.id and m.role = 'owner'
  join auth.users u on u.id = m.user_id
  where lower(u.email) = lower(v_email)
  order by o.created_at limit 1;
  if v_org is null then raise exception 'Conta % não encontrada.', v_email; end if;
  if to_regclass('cliva_demo.cfg') is not null then
    raise exception 'O ao vivo está ligado: rode demo_ao_vivo_remove.sql antes de remover a clínica de demonstração.';
  end if;

  select coalesce(array_agg(id), '{}') into v_fid from public.sales_funnels
  where organization_id = v_org and name in ('Funil Emagrecimento e Metabolismo', 'Funil Prótese Mamária', 'Funil Pele e Rejuvenescimento',
                                             'Funil Vasinhos e Varizes', 'Atendimento Geral · Secretária IA');

  -- ofertas e envios primeiro (oferta não sai em cascata com o funil; envio ficaria sem paciente)
  delete from public.sales_offers where organization_id = v_org
    and (funnel_id = any(v_fid) or patient_id in (select id from public.schedule_patients where organization_id = v_org and notes = 'demo-endo'));
  delete from public.sales_followups where organization_id = v_org
    and patient_id in (select id from public.schedule_patients where organization_id = v_org and notes = 'demo-endo');
  delete from public.sales_plan_members where organization_id = v_org
    and patient_id in (select id from public.schedule_patients where organization_id = v_org and notes = 'demo-endo');
  delete from public.schedule_appointments where organization_id = v_org and notes = 'demo-endo';
  get diagnostics n_appt = row_count;
  delete from public.schedule_patients where organization_id = v_org and notes = 'demo-endo';
  get diagnostics n_pat = row_count;

  -- funis (as etapas saem em cascata) e o quadro volta à ordem de antes
  update public.sales_funnels set bridge_to = null where organization_id = v_org and bridge_to = any(v_fid);
  delete from public.sales_funnels where id = any(v_fid);
  if array_length(v_fid, 1) > 0 then
    update public.sales_funnels set position = greatest(0, position - 10) where organization_id = v_org and position >= 10;
  end if;

  -- equipe e meta só existem depois da 0022 (sem ela, a demonstração nunca foi criada)
  if to_regclass('public.sales_team') is not null then
    delete from public.sales_team where organization_id = v_org
      and name in ('Fernanda Lopes', 'Priscila Rocha', 'Lia · IA do WhatsApp');
    delete from public.sales_goals where organization_id = v_org and monthly_target = 500000 and target_month = date '2027-04-01';
  end if;

  delete from public.schedule_procedures p where p.organization_id = v_org
    and lower(p.name) in (
      'consulta endocrinológica', 'protocolo de emagrecimento 6 meses', 'protocolo de emagrecimento 3 meses', 'bioimpedância + plano alimentar',
      'consulta cirurgia plástica', 'prótese mamária + mastopexia', 'prótese mamária de silicone', 'ultraformer (lifting sem cirurgia)',
      'consulta dermatológica', 'full face (toxina + preenchimento + bioestimulador)', 'toxina botulínica', 'peeling químico',
      'consulta vascular + doppler', 'endolaser de varizes', 'laser de vasinhos (4 sessões)', 'escleroterapia (secagem de vasinhos)',
      'check-up express (bioimpedância + avaliação)', 'check-up metabólico completo', 'check-up essencial', 'bioimpedância avulsa',
      'retorno endocrinológico', 'sessão do protocolo de emagrecimento', 'retorno cirurgia plástica', 'retorno pós-operatório',
      'retorno dermatológico', 'sessão de bioestimulador', 'sessão de peeling', 'retorno vascular (doppler de controle)',
      'sessão de laser de vasinhos', 'sessão de escleroterapia')
    and not exists (select 1 from public.schedule_appointments a where a.organization_id = v_org and lower(a.procedure_name) = lower(p.name));
  delete from public.schedule_professionals pr where pr.organization_id = v_org
    and pr.name in ('Dr. Rafael · Endócrino', 'Dra. Helena · Plástica', 'Dra. Camila · Dermato', 'Dr. André · Vascular')
    and not exists (select 1 from public.schedule_appointments a where a.professional_id = pr.id);

  raise notice 'Demonstração removida: % agendamentos e % pacientes.', n_appt, n_pat;
end $$;
