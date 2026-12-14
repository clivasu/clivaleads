-- ============================================================================
-- Cliva — DEMONSTRAÇÃO: vendas da IA do WhatsApp (dados FICTÍCIOS)
-- Conta: clivasuporte@gmail.com. Rodar no SQL Editor do Supabase.
-- Requer: a migration 0028 (APLICAR_0028.sql) e a demonstração da clínica de
-- endocrinologia (demo_clinica_endocrino.sql) já criada nesta conta.
-- Remover: demo_ia_vendas_remove.sql
-- ============================================================================
--
-- De 1º/dez/2026 a 31/jan/2027 a IA (Lia) atende no WhatsApp e cada conversa
-- fica guardada, mensagem por mensagem, com o horário de cada uma:
--   - dezembro: de 3 a 7 fechamentos por dia, e 8 em 14/dez (o recorde);
--     janeiro: de 3 a 6 por dia;
--   - em cada dia: até 3 funis completos (a paciente passou pela consulta e a
--     IA fechou o pacote no follow-up), 1 ponte para outro funil e o resto
--     são consultas novas que a IA marcou;
--   - quem fechou pacote já tem as sessões marcadas em janeiro (recorrência);
--   - além disso, de 8 a 13 conversas por dia com contatos novos que ainda não
--     fecharam (pensando, sumiram ou foram passados para a equipe).
-- Tudo bate com a Agenda e com o Ecossistema: a venda vira oferta aceita pela
-- IA na hora em que a conversa fechou, e os horários que ela marcou ficam com
-- "marcado por: Lia". O que é de depois de agora já fica gravado e vai
-- aparecendo sozinho: a conversa surge na hora em que começa e as mensagens
-- chegam no horário delas (quem está conversando agora aparece ao vivo).
-- A IA usa as vendas que a demonstração já tinha (passa a ser dela) e, nos dias
-- sem venda suficiente, fecha um pacote que tinha sido recusado e marca as
-- sessões em horários livres (almoço, fim da tarde e sábado à tarde).
-- Telefones e pessoas são inventados: não envie mensagens para eles.

-- ---------------------------------------------------------------- ajudantes
create or replace function pg_temp.brl(v numeric) returns text language sql immutable as $$
  select 'R$ ' || regexp_replace(round(v)::bigint::text, '(\d)(?=(\d{3})+$)', '\1.', 'g')
$$;

-- "9h" ou "9h30"
create or replace function pg_temp.hora(ts timestamptz) returns text language sql stable as $$
  select extract(hour from ts at time zone 'America/Sao_Paulo')::int || 'h' ||
         case when extract(minute from ts at time zone 'America/Sao_Paulo')::int = 0 then ''
              else lpad(extract(minute from ts at time zone 'America/Sao_Paulo')::int::text, 2, '0') end
$$;

-- "ter 16/12 às 9h"
create or replace function pg_temp.quando(ts timestamptz) returns text language sql stable as $$
  select (array['dom','seg','ter','qua','qui','sex','sáb'])[extract(dow from ts at time zone 'America/Sao_Paulo')::int + 1] || ' ' ||
         to_char(ts at time zone 'America/Sao_Paulo', 'DD/MM') || ' às ' || pg_temp.hora(ts)
$$;

-- "terça, 16/12"
create or replace function pg_temp.dia(ts timestamptz) returns text language sql stable as $$
  select (array['domingo','segunda','terça','quarta','quinta','sexta','sábado'])[extract(dow from ts at time zone 'America/Sao_Paulo')::int + 1] || ', ' ||
         to_char(ts at time zone 'America/Sao_Paulo', 'DD/MM')
$$;

create or replace function pg_temp.pick(a text[]) returns text language sql volatile as $$
  select a[1 + floor(random() * array_length(a, 1))::int]
$$;

create or replace function pg_temp.msg(m jsonb, f text, t timestamptz, x text) returns jsonb language sql stable as $$
  select m || jsonb_build_array(jsonb_build_object('f', f, 't', t, 'x', x))
$$;

-- Outro horário para oferecer junto: dia seguinte útil, em outra hora.
create or replace function pg_temp.outro(ts timestamptz) returns timestamptz language sql stable as $$
  select (((ts at time zone 'America/Sao_Paulo')::date
          + case when extract(dow from ts at time zone 'America/Sao_Paulo') in (5) then 3
                 when extract(dow from ts at time zone 'America/Sao_Paulo') in (6) then 2 else 1 end)
          + make_interval(hours => 8 + ((extract(hour from ts at time zone 'America/Sao_Paulo')::int + 2) % 9)))
         at time zone 'America/Sao_Paulo'
$$;

-- Horário livre do profissional (sem bater com a agenda): almoço 12h-13h e
-- 18h-20h de segunda a sexta, sábado das 13h às 17h. Começa no dia de "depois".
create or replace function pg_temp.livre(p_org uuid, p_pro uuid, p_after timestamptz, p_dur int) returns timestamptz
language plpgsql volatile as $$
declare d date; w record; s timestamptz; v_vivo boolean := pg_temp.vivo();
begin
  d := (p_after at time zone 'America/Sao_Paulo')::date;
  for i in 0..45 loop
    for w in
      select * from (values (12, 0, 13, 0, false), (18, 0, 20, 0, false), (13, 0, 17, 0, true)) v(h0, m0, h1, m1, sat)
    loop
      continue when extract(isodow from d + i) = 7;
      continue when (extract(isodow from d + i) = 6) <> w.sat;
      continue when d + i in (date '2026-12-25', date '2027-01-01');
      s := ((d + i) + make_interval(hours => w.h0)) at time zone 'America/Sao_Paulo';
      while s + make_interval(mins => p_dur) <= ((d + i) + make_interval(hours => w.h1)) at time zone 'America/Sao_Paulo' loop
        if s > p_after and not exists (
          select 1 from public.schedule_appointments a
          where a.professional_id = p_pro and a.status <> 'cancelled'
            and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(s, s + make_interval(mins => p_dur), '[)')) then
          if not v_vivo then return s; end if;
          if not exists (
            select 1 from cliva_demo.appts a
            where a.professional_id = p_pro and a.status <> 'cancelled'
              and a.starts_at < s + make_interval(mins => p_dur) and a.ends_at > s) then
            return s;
          end if;
        end if;
        s := s + interval '30 minutes';
      end loop;
    end loop;
  end loop;
  return null;
end $$;


-- ------------------------------------------------- ao vivo (fila do futuro)
-- Com o ao vivo ligado (demo_ao_vivo.sql), o que acontece depois de agora fica
-- na fila do esquema cliva_demo e entra no painel na hora certa (drip_at).
-- Estas funções mexem na linha onde ela estiver, e o que a IA marca para
-- depois de agora vai para a fila, para aparecer só na hora da conversa.
create or replace function pg_temp.vivo() returns boolean language plpgsql stable as $$
begin
  if to_regclass('cliva_demo.cfg') is null or to_regclass('cliva_demo.appts') is null then return false; end if;
  return exists (select 1 from cliva_demo.cfg);
end $$;

create or replace function pg_temp.para_fila(p_tab text, p_fila text, p_id uuid, p_drip timestamptz) returns void language plpgsql as $$
declare v_cols text;
begin
  select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position) into v_cols
  from information_schema.columns c
  where c.table_schema = 'cliva_demo' and c.table_name = p_fila and c.column_name not in ('drip_at', 'tries')
    and exists (select 1 from information_schema.columns x where x.table_schema = 'public' and x.table_name = p_tab and x.column_name = c.column_name);
  execute format('insert into cliva_demo.%I (%s, drip_at, tries) select %s, $2, 0 from public.%I where id = $1', p_fila, v_cols, v_cols, p_tab) using p_id, p_drip;
  execute format('delete from public.%I where id = $1', p_tab) using p_id;
end $$;

create or replace function pg_temp.na_fila(p_fila text, p_id uuid) returns timestamptz language plpgsql as $$
declare v timestamptz;
begin
  if p_id is null or not pg_temp.vivo() then return null; end if;
  execute format('select drip_at from cliva_demo.%I where id = $1', p_fila) into v using p_id;
  return v;
end $$;

-- Horário marcado pela IA: quem marcou e quando.
create or replace function pg_temp.marcar(p_id uuid, p_by uuid, p_quando timestamptz) returns void language plpgsql as $$
declare v_at timestamptz;
begin
  update public.schedule_appointments set booked_by = p_by, created_at = least(starts_at - interval '1 hour', p_quando)
  where id = p_id returning created_at into v_at;
  if found then
    if v_at > now() and pg_temp.vivo() then
      perform pg_temp.para_fila('schedule_appointments', 'appts', p_id, greatest(v_at, coalesce(pg_temp.na_fila('patients', (select patient_id from public.schedule_appointments where id = p_id)), v_at)));
    end if;
  elsif pg_temp.vivo() then
    update cliva_demo.appts a set booked_by = p_by, created_at = least(a.starts_at - interval '1 hour', p_quando),
      drip_at = greatest(least(a.starts_at - interval '1 hour', p_quando), coalesce(pg_temp.na_fila('patients', a.patient_id), '-infinity'::timestamptz))
    where a.id = p_id;
  end if;
end $$;

-- Tudo o que a paciente tem marcado a partir de um horário passa a ser da IA.
create or replace function pg_temp.marcar_desde(p_org uuid, p_pid uuid, p_from timestamptz, p_by uuid, p_quando timestamptz) returns void language plpgsql as $$
declare r record;
begin
  for r in select id from public.schedule_appointments where organization_id = p_org and patient_id = p_pid and starts_at >= p_from loop
    perform pg_temp.marcar(r.id, p_by, p_quando);
  end loop;
  if pg_temp.vivo() then
    for r in select id from cliva_demo.appts where organization_id = p_org and patient_id = p_pid and starts_at >= p_from loop
      perform pg_temp.marcar(r.id, p_by, p_quando);
    end loop;
  end if;
end $$;

-- Datas marcadas da paciente a partir de um horário (agenda e fila).
create or replace function pg_temp.datas(p_org uuid, p_pid uuid, p_from timestamptz) returns timestamptz[] language plpgsql as $$
declare v timestamptz[];
begin
  if pg_temp.vivo() then
    select coalesce(array_agg(x order by x), '{}') into v from (
      select starts_at as x from public.schedule_appointments where organization_id = p_org and patient_id = p_pid and status <> 'cancelled' and starts_at >= p_from
      union
      select starts_at from cliva_demo.appts where organization_id = p_org and patient_id = p_pid and status <> 'cancelled' and starts_at >= p_from
      order by 1 limit 5) z;
  else
    select coalesce(array_agg(x order by x), '{}') into v from (
      select starts_at as x from public.schedule_appointments where organization_id = p_org and patient_id = p_pid and status <> 'cancelled' and starts_at >= p_from
      order by 1 limit 5) z;
  end if;
  return v;
end $$;

-- Venda da IA: a oferta passa a ser dela, na hora em que a conversa fechou.
create or replace function pg_temp.vender(p_id uuid, p_by uuid, p_quando timestamptz) returns void language plpgsql as $$
begin
  update public.sales_offers set seller_id = p_by, via = 'followup', offered_at = p_quando where id = p_id;
  if found then
    if p_quando > now() and pg_temp.vivo() then
      perform pg_temp.para_fila('sales_offers', 'offers', p_id, p_quando);
    end if;
  elsif pg_temp.vivo() then
    update cliva_demo.offers o set seller_id = p_by, via = 'followup', offered_at = p_quando,
      drip_at = greatest(p_quando, coalesce(pg_temp.na_fila('appts', o.appointment_id), '-infinity'::timestamptz), coalesce(pg_temp.na_fila('patients', o.patient_id), '-infinity'::timestamptz))
    where o.id = p_id;
  end if;
end $$;

-- Ofertas de uma consulta: tira as de depois da que foi aceita e limpa o motivo das recusas.
create or replace function pg_temp.refazer_ofertas(p_appt uuid, p_step text) returns void language plpgsql as $$
begin
  delete from public.sales_offers where appointment_id = p_appt
    and (step_kind = p_step or (p_step = 'up' and step_kind in ('ds1', 'ds2')) or (p_step = 'ds1' and step_kind = 'ds2'));
  update public.sales_offers set reason = null where appointment_id = p_appt and not accepted;
  if pg_temp.vivo() then
    delete from cliva_demo.offers where appointment_id = p_appt
      and (step_kind = p_step or (p_step = 'up' and step_kind in ('ds1', 'ds2')) or (p_step = 'ds1' and step_kind = 'ds2'));
    update cliva_demo.offers set reason = null where appointment_id = p_appt and not accepted;
  end if;
end $$;

-- Cadastro da paciente: a data de entrada não passa da conversa. Contato novo de
-- uma conversa que ainda vai acontecer espera na fila.
create or replace function pg_temp.cadastro(p_id uuid, p_quando timestamptz, p_novo boolean) returns void language plpgsql as $$
begin
  update public.schedule_patients set created_at = least(created_at, p_quando) where id = p_id;
  if found then
    if p_novo and p_quando > now() and pg_temp.vivo()
       and not exists (select 1 from public.schedule_appointments where patient_id = p_id) then
      perform pg_temp.para_fila('schedule_patients', 'patients', p_id, p_quando);
    end if;
  elsif pg_temp.vivo() then
    -- na fila: só a data do cadastro (a hora de entrar no painel depende do lead e fica como está)
    update cliva_demo.patients set created_at = least(created_at, p_quando) where id = p_id;
  end if;
end $$;

create or replace function pg_temp.status_de(s timestamptz, e timestamptz) returns text language sql volatile as $$
  select case when e <= now() then 'done' when s <= now() then 'in_progress'
              when s <= now() + interval '2 days' then 'confirmed'
              when random() < 0.45 then 'confirmed' else 'registered' end
$$;

-- --------------------------------------------------------------- textos
-- Funis pelo código: 1 EMA · 2 PRO · 3 DER · 4 VAS · 5 GER
drop table if exists _txt;
create temp table _txt (fi int primary key, code text, doc text, docu text, asks text[], details text[], what text, quality text, result text, pos text, interest text, apos text);
insert into _txt values
 (1, 'EMA', 'o Dr. Rafael', 'O Dr. Rafael',
  array['Oi, vi o perfil de vocês no Instagram. Como funciona o tratamento para emagrecer?', 'Boa tarde! Queria saber sobre o protocolo de emagrecimento', 'Oi, preciso perder uns 10 kg, vocês ajudam?'],
  array['Já tentei várias dietas e sempre volto a engordar', 'Depois da gravidez não consegui mais emagrecer', 'Quero chegar bem nas festas de fim de ano'],
  'Na consulta com o Dr. Rafael você faz a bioimpedância, ele vê seus exames e monta o plano para o seu metabolismo.',
  'O Dr. Rafael acompanha cada paciente de perto, com bioimpedância em todo retorno, então o plano é ajustado no seu ritmo.',
  'Imagina chegar no meio do ano com o peso que você quer, sem o efeito sanfona.',
  'Gostei muito! Ele explicou tudo, mas fiquei na dúvida sobre o protocolo', 'o tratamento para emagrecer', 'o protocolo de emagrecimento'),
 (2, 'PRO', 'a Dra. Helena', 'A Dra. Helena',
  array['Oi! Quanto custa a consulta para colocar silicone?', 'Boa noite, queria saber sobre prótese mamária', 'Oi, vocês fazem mastopexia com prótese?'],
  array['Quero ter mais volume, isso me incomoda há anos', 'Depois da amamentação o seio caiu muito', 'Quero resolver isso antes do verão'],
  'Na consulta a Dra. Helena examina, mostra os tamanhos de prótese e você prova qual fica mais natural no seu corpo.',
  'A Dra. Helena só indica a cirurgia depois de planejar tudo com você, e o pós-operatório é acompanhado por ela mesma.',
  'Imagina usar biquíni e roupa justa sem ficar pensando no seio.',
  'Gostei muito da Dra. Helena, agora preciso decidir', 'a prótese', 'a cirurgia'),
 (3, 'DER', 'a Dra. Camila', 'A Dra. Camila',
  array['Oi, vocês fazem botox?', 'Boa tarde! Queria cuidar da pele do rosto, estou com muita mancha', 'Oi, quanto fica um preenchimento?'],
  array['Tenho muita ruga na testa e quero algo natural', 'As manchas pioraram muito esse ano', 'Quero dar uma renovada para as festas'],
  'Na consulta a Dra. Camila avalia sua pele e monta o plano com o que faz sentido para você, sem exagero.',
  'A Dra. Camila trabalha com resultado natural: a pessoa fica descansada, sem cara de procedimento.',
  'Imagina olhar no espelho e ver a pele descansada, sem precisar de base pesada.',
  'Gostei! Ela me explicou o plano, mas ainda estou pensando', 'a pele do rosto', 'o tratamento da pele'),
 (4, 'VAS', 'o Dr. André', 'O Dr. André',
  array['Oi, tenho muitos vasinhos na perna, vocês tratam?', 'Boa tarde, minha perna dói e incha no fim do dia, vocês atendem?', 'Oi! Quanto custa o laser de vasinhos?'],
  array['Tenho vergonha de usar short', 'Fico em pé o dia todo e no fim do dia a perna pesa', 'Quero ir à praia em janeiro sem me preocupar'],
  'Na consulta o Dr. André já faz o Doppler, então você sai sabendo o que tem e qual é o tratamento certo.',
  'O Dr. André faz o Doppler de controle durante o tratamento, então você acompanha o resultado de perto.',
  'Imagina usar short e vestido sem pensar nas pernas.',
  'Foi ótimo, nem sabia que tinha tanta veia assim', 'os vasinhos nas pernas', 'o tratamento das pernas'),
 (5, 'GER', 'o Dr. Rafael', 'O Dr. Rafael',
  array['Oi, queria fazer um check-up, como funciona?', 'Boa tarde! Vocês fazem bioimpedância?', 'Oi, faz tempo que não faço exames, queria uma avaliação geral'],
  array['Ando muito cansada e quero saber se está tudo bem', 'Quero começar o ano cuidando da saúde', 'Meu médico pediu, mas não consigo marcar pelo convênio'],
  'No check-up você faz a bioimpedância e a avaliação com o Dr. Rafael, e sai com o resultado explicado na hora.',
  'O Dr. Rafael explica cada número com você e, se precisar de algum cuidado a mais, você já sai sabendo o próximo passo.',
  'Imagina começar o ano sabendo exatamente como está sua saúde.',
  'Foi bom, ele falou do check-up completo', 'o check-up', 'o check-up');

-- Sessões de cada pacote (como na demonstração da clínica): procedimento, quantas, de quantos em quantos dias.
drop table if exists _ses;
create temp table _ses (code text, kind text, proc text, n int, every int, total text, primary key (code, kind));
insert into _ses values
 ('EMA', 'up', 'Sessão do protocolo de emagrecimento', 11, 15, '6 meses'),
 ('EMA', 'ds1', 'Sessão do protocolo de emagrecimento', 5, 15, '3 meses'),
 ('EMA', 'ds2', '', 0, 0, '1 mês'),
 ('PRO', 'up', 'Retorno pós-operatório', 8, 7, ''), ('PRO', 'ds1', 'Retorno pós-operatório', 8, 7, ''), ('PRO', 'ds2', '', 0, 0, ''),
 ('DER', 'up', 'Sessão de bioestimulador', 2, 30, '3 meses'), ('DER', 'ds1', 'Retorno dermatológico', 1, 15, ''), ('DER', 'ds2', 'Sessão de peeling', 2, 21, ''),
 ('VAS', 'up', 'Retorno vascular (Doppler de controle)', 3, 10, ''), ('VAS', 'ds1', 'Sessão de laser de vasinhos', 3, 21, '4 sessões'), ('VAS', 'ds2', 'Sessão de escleroterapia', 2, 14, ''),
 ('GER', 'up', 'Retorno endocrinológico', 1, 20, ''), ('GER', 'ds1', '', 0, 0, ''), ('GER', 'ds2', '', 0, 0, '');

do $$
declare
  v_email text := 'clivasuporte@gmail.com';
  v_org uuid; v_lia uuid; v_now timestamptz := now();
  v_first text[] := array['Ana','Beatriz','Camila','Daniela','Eduarda','Fernanda','Gabriela','Helena','Isabela','Juliana',
    'Larissa','Letícia','Mariana','Natália','Patrícia','Rafaela','Sabrina','Tatiana','Vanessa','Yasmin','Aline','Bruna',
    'Carolina','Débora','Elaine','Flávia','Giovanna','Heloísa','Ingrid','Jéssica','Karina','Lívia','Luana','Manuela',
    'Nicole','Paula','Renata','Sara','Thaís','Valéria','Vitória','Amanda','Bianca','Cláudia','Denise','Érica',
    'Lucas','Bruno','Thiago','Gustavo','Felipe','Marcelo','Rodrigo','Eduardo'];
  v_last text[] := array['Silva','Santos','Oliveira','Souza','Lima','Pereira','Costa','Rodrigues','Almeida','Nascimento',
    'Carvalho','Araújo','Ribeiro','Gomes','Martins','Rocha','Barbosa','Melo','Cardoso','Teixeira','Moreira','Correia'];
  v_srcs text[] := array['Instagram','Instagram','Instagram','Instagram','Facebook','Facebook','Google','Google','Indicação','WhatsApp'];
  v_fid uuid[] := '{}'; v_pro uuid[] := '{}'; v_code text[] := array['EMA','PRO','DER','VAS','GER'];
  v_ent text[] := '{}'; v_entp numeric[] := '{}';
  d date; n int; nfull int; nbridge int; nsingle int; nlead int;
  w0 timestamptz; w1 timestamptz; slots timestamptz[]; kinds text[]; i int; k int; j int;
  t timestamptz; t0 timestamptz; m jsonb; done_ok boolean;
  o record; a record; ex record; b record; p record; s record; tx record; se record;
  v_fi int; v_fy int; v_name text; v_firstn text; v_src text; v_obr text; v_ses timestamptz[]; v_list text; v_val numeric;
  v_alt timestamptz; v_kindtxt text; v_deal text; v_obj int; v_exec timestamptz; v_dur int; v_appt uuid; v_e timestamptz;
  v_prevp text; v_pkg text; v_price numeric; v_step text; v_days int; r float8; v_conv uuid;
  v_aid uuid; v_astart timestamptz;
  v_offer uuid; v_pid uuid; v_fun uuid; v_entry uuid; v_execid uuid;
  c_full int := 0; c_bridge int := 0; c_single int := 0; c_lead int := 0; c_flip int := 0;
begin
  perform setseed(0.1412);

  if to_regclass('public.ai_conversations') is null then
    raise exception 'Rode APLICAR_0028.sql antes (conversas da IA no Ecossistema).';
  end if;

  select o2.id into v_org
  from public.organizations o2
  join public.organization_members mb on mb.organization_id = o2.id and mb.role = 'owner'
  join auth.users u on u.id = mb.user_id
  where lower(u.email) = lower(v_email)
  order by o2.created_at limit 1;
  if v_org is null then raise exception 'Conta % não encontrada (ou sem clínica).', v_email; end if;

  select id into v_lia from public.sales_team where organization_id = v_org and kind = 'ai' and name = 'Lia · IA do WhatsApp' limit 1;
  if v_lia is null then raise exception 'Rode demo_clinica_endocrino.sql antes (a IA Lia não está na equipe).'; end if;
  if exists (select 1 from public.ai_conversations where organization_id = v_org) then
    raise exception 'As conversas da IA já foram criadas nesta clínica. Para gerar de novo, recrie a demonstração da clínica (veja demo_ia_vendas_remove.sql).';
  end if;

  for i in 1..5 loop
    select f.id, f.professional_id into o from public.sales_funnels f where f.organization_id = v_org and f.code = v_code[i] and f.active
      and f.name in ('Funil Emagrecimento e Metabolismo', 'Funil Prótese Mamária', 'Funil Pele e Rejuvenescimento', 'Funil Vasinhos e Varizes', 'Atendimento Geral · Secretária IA')
      limit 1;
    if o.id is null then raise exception 'Funil % da demonstração não encontrado.', v_code[i]; end if;
    v_fid := v_fid || o.id;
    v_pro := v_pro || coalesce(o.professional_id, (select professional_id from public.sales_funnels where organization_id = v_org and code = 'EMA' and active limit 1));
    select procedure_name, price into s from public.sales_funnel_steps where funnel_id = o.id and kind = 'entry';
    v_ent := v_ent || s.procedure_name; v_entp := v_entp || s.price;
  end loop;

  -- ao vivo ligado: o que já chegou a hora entra antes (a fila fica só com o futuro)
  if pg_temp.vivo() then perform cliva_demo.tick(); end if;
  drop table if exists _used, _uoff, _ap, _of, _pat;
  create temp table _used (pid uuid primary key);   -- cada paciente entra numa só conversa de venda
  create temp table _uoff (id uuid primary key);
  -- cópia da agenda da demonstração com índice por paciente (as buscas abaixo ficam rápidas)
  create temp table _ap as
    select id, patient_id, patient_name, procedure_name, starts_at, ends_at, status, is_return, professional_id, false as q
    from public.schedule_appointments where organization_id = v_org and notes = 'demo-endo' and patient_id is not null;
  create temp table _of as
    select id, funnel_id, step_kind, appointment_id, patient_id, accepted, offered_at
    from public.sales_offers where organization_id = v_org and funnel_id = any(v_fid);
  create temp table _pat as
    select id, name, gender, source, birth_date, false as q, lead_session_id is not null as lead from public.schedule_patients where organization_id = v_org and notes = 'demo-endo';
  if pg_temp.vivo() then
    insert into _ap select id, patient_id, patient_name, procedure_name, starts_at, ends_at, status, is_return, professional_id, true
      from cliva_demo.appts where organization_id = v_org and notes = 'demo-endo' and patient_id is not null;
    insert into _of select id, funnel_id, step_kind, appointment_id, patient_id, accepted, offered_at
      from cliva_demo.offers where organization_id = v_org and funnel_id = any(v_fid);
    insert into _pat select id, name, gender, source, birth_date, true, lead_session_id is not null from cliva_demo.patients where organization_id = v_org and notes = 'demo-endo';
    create index if not exists cliva_demo_appts_pro_idx on cliva_demo.appts (professional_id, starts_at);
  end if;
  create index on _of (appointment_id); create index on _of (patient_id);
  create unique index on _pat (id);
  create index on _ap (patient_id, starts_at);
  create index on _ap (starts_at);
  analyze _ap;

  d := date '2026-12-01';
  while d <= date '2027-01-31' loop
    -- quantas vendas no dia: 14/dez é o recorde
    if d = date '2026-12-14' then n := 8;
    elsif d in (date '2026-12-24', date '2026-12-25', date '2026-12-31', date '2027-01-01') then n := 3;
    elsif d < date '2027-01-01' then n := 3 + floor(random() * 5)::int;
    else n := 3 + floor(random() * 4)::int; end if;
    nfull := least(3, n - 1); nbridge := 1; nsingle := n - nfull - nbridge;
    nlead := 8 + floor(random() * 6)::int;

    -- janela das vendas: começam entre 7h30 e 20h; hoje, só até agora
    w0 := (d + time '07:30') at time zone 'America/Sao_Paulo';
    w1 := (d + time '20:00') at time zone 'America/Sao_Paulo';
    if d = (v_now at time zone 'America/Sao_Paulo')::date then
      w1 := least(w1, v_now - interval '2 hours 15 minutes');
      if w1 < w0 + interval '2 hours' then w0 := (d + time '00:30') at time zone 'America/Sao_Paulo'; end if;
    end if;

    select array_agg(x order by x) into slots from (
      select w0 + random() * (w1 - w0) as x from generate_series(1, n)) z;
    kinds := array_fill('full'::text, array[nfull]) || array_fill('bridge'::text, array[nbridge]) || array_fill('single'::text, array[greatest(0, nsingle)]);
    select array_agg(x order by random()) into kinds from unnest(kinds) x;

    for i in 1..n loop
      t0 := slots[i];
      done_ok := false;

      -- ===================================================== funil completo
      if kinds[i] = 'full' then
        -- 1) venda de pacote que já existia (consulta nos 3 dias antes da conversa)
        for o in
          select so.*, ap.ends_at as cons_end, ap.professional_id as pro_id
          from _of so
          join _ap ap on ap.id = so.appointment_id and ap.status <> 'cancelled'
          where so.accepted and so.step_kind in ('up', 'ds1', 'ds2')
            and ap.ends_at between t0 - interval '5 days' and t0 - interval '40 minutes'
            and so.patient_id is not null
            and not exists (select 1 from _used u where u.pid = so.patient_id)
            and not exists (select 1 from _uoff u where u.id = so.id)
          order by random()
        loop
          insert into _uoff values (o.id) on conflict do nothing;
          select * into tx from _txt where fi = array_position(v_fid, o.funnel_id);
          select sa.* into ex from _ap sa
            join public.sales_funnel_steps st on st.funnel_id = o.funnel_id and st.kind = o.step_kind and st.procedure_name = sa.procedure_name
            where sa.patient_id = o.patient_id and sa.status <> 'cancelled' and sa.starts_at > o.cons_end
            order by sa.starts_at limit 1;
          continue when ex.id is null or ex.starts_at < t0 + interval '1 day';
          v_fi := tx.fi; v_step := o.step_kind; v_exec := ex.starts_at; v_execid := ex.id;
          v_offer := o.id; v_pid := o.patient_id; v_fun := o.funnel_id; v_entry := o.appointment_id;
          done_ok := true; exit;
        end loop;

        -- 2) sem venda pronta: a IA fecha um pacote que tinha sido recusado (funis com sessões curtas)
        if not done_ok then
          for o in
            select ap.id as appt_id, ap.patient_id, ap.patient_name, ap.ends_at as cons_end, ap.professional_id as pro_id, f.id as funnel_id
            from _ap ap
            join public.sales_funnels f on f.organization_id = v_org and f.id = any(v_fid) and f.code in ('EMA', 'DER', 'GER', 'VAS')
            join public.sales_funnel_steps st on st.funnel_id = f.id and st.kind = 'entry'
            where ap.status <> 'cancelled' and not ap.q
              and exists (select 1 from _pat pt where pt.id = ap.patient_id and not pt.q)
              and (st.procedure_name = ap.procedure_name
                   or (f.code = 'EMA' and ap.procedure_name = 'Retorno endocrinológico')
                   or (f.code = 'DER' and ap.procedure_name = 'Retorno dermatológico')
                   or (f.code = 'VAS' and ap.procedure_name = 'Retorno vascular (Doppler de controle)'))
              and ap.ends_at between t0 - interval '5 days' and t0 - interval '40 minutes'
              and ap.patient_id is not null
              and not exists (select 1 from _used u where u.pid = ap.patient_id)
              and not exists (select 1 from _of so where so.patient_id = ap.patient_id and so.funnel_id = f.id and so.accepted)
            order by random() limit 1
          loop
            -- pacote que cabe num horário livre (até 1 hora na agenda)
            select st.* into s from public.sales_funnel_steps st
              join public.schedule_procedures pr on pr.organization_id = v_org and lower(pr.name) = lower(st.procedure_name) and pr.duration_min <= 60
              where st.funnel_id = o.funnel_id and st.kind in ('up', 'ds1', 'ds2')
              order by case st.kind when 'up' then 1 + random() when 'ds1' then 1.4 + random() else 2.5 end limit 1;
            exit when s.procedure_name is null;
            v_step := s.kind;
            select duration_min into v_dur from public.schedule_procedures where organization_id = v_org and lower(name) = lower(s.procedure_name);
            v_exec := pg_temp.livre(v_org, o.pro_id, t0 + interval '4 days', coalesce(v_dur, 45));
            exit when v_exec is null;
            -- a oferta aceita (as recusas de antes ficam; as de depois somem)
            perform pg_temp.refazer_ofertas(o.appt_id, v_step);
            insert into public.sales_offers (organization_id, funnel_id, step_kind, appointment_id, patient_id, patient_name, accepted, price, cost, minutes, via, offered_at, seller_id)
            values (v_org, o.funnel_id, v_step, o.appt_id, o.patient_id, o.patient_name, true, s.price, s.cost, s.minutes, 'followup', t0, v_lia)
            returning id into v_offer;
            insert into _uoff values (v_offer);
            v_pid := o.patient_id; v_fun := o.funnel_id; v_entry := o.appt_id;
            v_appt := gen_random_uuid(); v_execid := v_appt;
            insert into public.schedule_appointments (id, organization_id, professional_id, patient_id, patient_name, procedure_name, starts_at, ends_at,
              status, is_return, notes, source, booked_by, created_at)
            values (v_appt, v_org, o.pro_id, o.patient_id, o.patient_name, s.procedure_name, v_exec, v_exec + make_interval(mins => coalesce(v_dur, 45)),
              pg_temp.status_de(v_exec, v_exec + make_interval(mins => coalesce(v_dur, 45))), false, 'demo-endo', 'manual', v_lia, t0);
            select * into se from _ses where code = (select code from public.sales_funnels where id = o.funnel_id) and kind = v_step;
            for k in 1..least(coalesce(se.n, 0), 6) loop
              select duration_min into v_dur from public.schedule_procedures where organization_id = v_org and lower(name) = lower(se.proc);
              v_e := pg_temp.livre(v_org, o.pro_id, v_exec + make_interval(days => k * se.every), coalesce(v_dur, 30));
              exit when v_e is null;
              insert into public.schedule_appointments (organization_id, professional_id, patient_id, patient_name, procedure_name, starts_at, ends_at,
                status, is_return, notes, source, booked_by, created_at)
              values (v_org, o.pro_id, o.patient_id, o.patient_name, se.proc, v_e, v_e + make_interval(mins => coalesce(v_dur, 30)),
                pg_temp.status_de(v_e, v_e + make_interval(mins => coalesce(v_dur, 30))), true, 'demo-endo', 'manual', v_lia, t0);
            end loop;
            select * into tx from _txt where fi = array_position(v_fid, o.funnel_id);
            v_fi := tx.fi; c_flip := c_flip + 1;
            done_ok := true;
          end loop;
        end if;

        if done_ok then
          insert into _used values (v_pid) on conflict do nothing;
          select * into p from _pat where id = v_pid;
          v_name := p.name; v_firstn := split_part(p.name, ' ', 1);
          v_obr := case when p.gender = 'M' then 'Obrigado' else 'Obrigada' end;
          select * into s from public.sales_funnel_steps where funnel_id = v_fun and kind = v_step;
          v_pkg := s.procedure_name; v_price := s.price;
          select * into se from _ses where code = tx.code and kind = v_step;
          -- sessões já marcadas depois do pacote (janeiro em diante)
          v_ses := pg_temp.datas(v_org, v_pid, v_exec);
          -- recusa que já tinha acontecido na consulta (a IA retoma de onde parou)
          v_prevp := null;
          select st.procedure_name into v_prevp from _of so
            join public.sales_funnel_steps st on st.funnel_id = so.funnel_id and st.kind = so.step_kind
            where so.appointment_id = v_entry and not so.accepted and so.step_kind <> v_step
            order by so.offered_at limit 1;

          t := t0; m := '[]'::jsonb;
          m := pg_temp.msg(m, 'ia', t, format('Oi, %s! Aqui é a Lia, da clínica. Como você saiu da consulta com %s?', v_firstn, tx.doc));
          t := t + make_interval(secs => 120 + floor(random() * 900)::int);
          m := pg_temp.msg(m, 'p', t, tx.pos);
          t := t + make_interval(secs => 40 + floor(random() * 40)::int);
          if v_prevp is not null then
            m := pg_temp.msg(m, 'ia', t, format('Que bom! Vi que a opção de %s ficou pesada agora.', lower(left(v_prevp, 1)) || substr(v_prevp, 2)));
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, format('Tenho uma opção que cabe melhor: %s, por %s em até 3x sem juros.', v_pkg, pg_temp.brl(v_price)));
          else
            m := pg_temp.msg(m, 'ia', t, format('Que bom! %s indicou para você: %s.', tx.docu, v_pkg));
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, format('Fica %s, em até 3x sem juros.', pg_temp.brl(v_price)));
          end if;
          t := t + make_interval(secs => 10 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, tx.result);

          v_obj := 1 + floor(random() * 4)::int;
          t := t + make_interval(secs => 90 + floor(random() * 600)::int);
          if v_obj = 1 then
            m := pg_temp.msg(m, 'p', t, 'Achei um pouco caro');
            t := t + make_interval(secs => 40 + floor(random() * 30)::int);
            if se.total <> '' and tx.code in ('EMA', 'DER') then
              v_days := case se.total when '6 meses' then 180 when '3 meses' then 90 else 30 end;
              m := pg_temp.msg(m, 'ia', t, format('Dividindo pelos %s de tratamento, fica em torno de %s por dia.', se.total, pg_temp.brl(v_price / v_days)));
            else
              m := pg_temp.msg(m, 'ia', t, format('Em 3x sem juros ficam %s por mês, sem nada a mais.', pg_temp.brl(v_price / 3)));
            end if;
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, tx.quality);
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, case when se.n >= 2 then 'E o acompanhamento já está incluído, você não paga consulta de retorno durante o tratamento.'
                                              else 'E o valor já inclui tudo, sem taxa extra no dia.' end);
          elsif v_obj = 2 then
            m := pg_temp.msg(m, 'p', t, 'Consegue parcelar em 6x?');
            t := t + make_interval(secs => 40 + floor(random() * 30)::int);
            m := pg_temp.msg(m, 'ia', t, 'Aqui a clínica faz em até 3x sem juros.');
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, case when se.n > 2 then 'Em 3x você termina de pagar antes da metade do tratamento e segue o resto só colhendo resultado.'
                                              else 'Em 3x você já está com tudo pago quando o resultado aparecer.' end);
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, tx.quality);
          elsif v_obj = 3 then
            m := pg_temp.msg(m, 'p', t, 'Se eu pagar no Pix tem desconto?');
            t := t + make_interval(secs => 30 + floor(random() * 20)::int);
            m := pg_temp.msg(m, 'ia', t, 'Deixa eu ver o que eu consigo pra você.');
            t := t + make_interval(secs => 8 + floor(random() * 8)::int);
            m := pg_temp.msg(m, 'ia', t, 'No Pix o valor é o mesmo, porque em 3x sem juros você já paga o preço de à vista.');
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, 'Ou seja: você divide sem pagar nada a mais e fica com o dinheiro rendendo.');
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, tx.quality);
          else
            m := pg_temp.msg(m, 'p', t, 'Preciso ver com meu marido antes');
            t := t + make_interval(secs => 40 + floor(random() * 30)::int);
            m := pg_temp.msg(m, 'ia', t, 'Claro, é bom decidir junto.');
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, 'Te mando um resumo com o plano, o valor e as datas para você mostrar para ele.');
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, format('E eu seguro o horário de %s para você até amanhã.', pg_temp.quando(v_exec)));
            t := t + make_interval(secs => 1500 + floor(random() * 2400)::int);
            m := pg_temp.msg(m, 'p', t, 'Conversei com ele, pode fechar!');
          end if;

          if v_obj <> 4 then
            t := t + make_interval(secs => 10 + floor(random() * 8)::int);
            m := pg_temp.msg(m, 'ia', t, format('E aí, vamos fechar? Tenho %s ou %s.', pg_temp.quando(v_exec), pg_temp.quando(pg_temp.outro(v_exec))));
            t := t + make_interval(secs => 120 + floor(random() * 900)::int);
            m := pg_temp.msg(m, 'p', t, pg_temp.pick(array['Vamos! Pode ser ' || pg_temp.quando(v_exec), 'Fechado, a primeira opção', 'Pode marcar ' || pg_temp.quando(v_exec)]));
          end if;
          t := t + make_interval(secs => 30 + floor(random() * 30)::int);
          m := pg_temp.msg(m, 'ia', t, format('Fechado, %s! Está confirmado: %s.', v_firstn, v_pkg));
          select string_agg(pg_temp.quando(x), E'\n\n' order by x) into v_list from unnest(v_ses) x;
          if array_length(v_ses, 1) > 1 then
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, E'Já deixei suas datas marcadas:\n\n' || v_list);
          else
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, format('Já deixei marcado: %s com %s.', pg_temp.quando(v_exec), tx.doc));
          end if;
          t := t + make_interval(secs => 10 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, case when array_length(v_ses, 1) > 1 then 'Te mando um lembrete na véspera de cada uma.' else 'Te mando um lembrete na véspera.' end);
          t := t + make_interval(secs => 60 + floor(random() * 240)::int);
          m := pg_temp.msg(m, 'p', t, v_obr || ', Lia!');

          -- a venda é da IA, na hora em que fechou, e o que vem depois foi marcado por ela
          perform pg_temp.vender(v_offer, v_lia, t - interval '3 minutes');
          perform pg_temp.marcar_desde(v_org, v_pid, v_exec, v_lia, t - interval '2 minutes');

          v_deal := v_pkg || ' · ' || pg_temp.brl(v_price) || case when array_length(v_ses, 1) > 1 then ' · ' || array_length(v_ses, 1) || ' datas marcadas' else '' end;
          insert into public.ai_conversations (organization_id, patient_id, patient_name, channel, funnel_id, appointment_id, kind, outcome, deal, value, started_at, ended_at, messages)
          values (v_org, v_pid, v_name, p.source, v_fun, v_execid, 'full', 'closed', v_deal, v_price, t0, t, m);
          c_full := c_full + 1;
          continue;
        end if;
        kinds[i] := 'single'; -- sem pacote para fechar: vira consulta nova
      end if;

      -- ============================================================ ponte
      if kinds[i] = 'bridge' then
        v_aid := null;
        -- 1) consulta que já existia: primeira vez da paciente no outro funil
        for a in
          select ap.*, array_position(v_ent, ap.procedure_name) as fy
          from _ap ap
          where ap.status <> 'cancelled' and not ap.is_return and ap.procedure_name = any(v_ent)
            and ap.starts_at between t0 + interval '20 hours' and t0 + interval '30 days'
            and not exists (select 1 from _used u where u.pid = ap.patient_id)
            and not exists (select 1 from _ap x where x.patient_id = ap.patient_id and x.procedure_name = ap.procedure_name and x.starts_at < ap.starts_at)
            and exists (select 1 from _pat pt where pt.id = ap.patient_id and not pt.lead)
            and exists (select 1 from _ap x where x.patient_id = ap.patient_id and x.status <> 'cancelled' and x.professional_id <> ap.professional_id and x.ends_at < t0)
          order by random() limit 1
        loop
          v_aid := a.id; v_astart := a.starts_at; v_fy := a.fy; v_pid := a.patient_id;
        end loop;
        -- 2) senão: paciente que já é da clínica ganha a consulta do outro funil num horário livre
        if v_aid is null then
          for a in
            select x.patient_id, x.procedure_name, x.professional_id from _ap x
            where x.status <> 'cancelled' and x.ends_at between t0 - interval '60 days' and t0 - interval '1 day'
              and exists (select 1 from _pat pt where pt.id = x.patient_id and not pt.q)
              and not exists (select 1 from _used u where u.pid = x.patient_id)
            order by random() limit 40
          loop
            select f2 into v_fy from generate_series(1, 5) f2
              where (select fi from _txt t2 where t2.fi = f2) is not null
                and v_pro[f2] <> a.professional_id
                and not exists (select 1 from _ap y where y.patient_id = a.patient_id and y.procedure_name = v_ent[f2])
              order by random() limit 1;
            continue when v_fy is null;
            select duration_min into v_dur from public.schedule_procedures where organization_id = v_org and lower(name) = lower(v_ent[v_fy]);
            v_astart := pg_temp.livre(v_org, v_pro[v_fy], t0 + interval '20 hours', coalesce(v_dur, 60));
            continue when v_astart is null;
            select * into p from _pat where id = a.patient_id;
            v_aid := gen_random_uuid(); v_pid := a.patient_id;
            insert into public.schedule_appointments (id, organization_id, professional_id, patient_id, patient_name, procedure_name, starts_at, ends_at,
              status, is_return, notes, source, booked_by, created_at)
            values (v_aid, v_org, v_pro[v_fy], v_pid, p.name, v_ent[v_fy], v_astart, v_astart + make_interval(mins => coalesce(v_dur, 60)),
              pg_temp.status_de(v_astart, v_astart + make_interval(mins => coalesce(v_dur, 60))), false, 'demo-endo', 'manual', v_lia, t0);
            exit;
          end loop;
        end if;

        if v_aid is not null then
          -- quem atendeu por último (outro médico da clínica)
          select array_position(v_pro, x.professional_id) into v_fi from _ap x
            where x.patient_id = v_pid and x.status <> 'cancelled' and x.ends_at < t0 and x.professional_id <> v_pro[v_fy]
            order by x.starts_at desc limit 1;
          v_fi := coalesce(v_fi, case when v_fy = 1 then 3 else 1 end);
          select * into p from _pat where id = v_pid;
          v_firstn := split_part(p.name, ' ', 1);
          v_obr := case when p.gender = 'M' then 'Obrigado' else 'Obrigada' end;
          select * into tx from _txt where fi = v_fy;
          t := t0; m := '[]'::jsonb;
          m := pg_temp.msg(m, 'ia', t, format('Oi, %s! Aqui é a Lia, da clínica. Como você está depois do seu último atendimento com %s?', v_firstn, (select doc from _txt where fi = v_fi)));
          t := t + make_interval(secs => 300 + floor(random() * 1800)::int);
          m := pg_temp.msg(m, 'p', t, pg_temp.pick(array['Oi, Lia! Estou amando o resultado', 'Oi! Estou ótima, seguindo tudo certinho', 'Tudo certo! Gostei muito do atendimento']));
          t := t + make_interval(secs => 40 + floor(random() * 30)::int);
          m := pg_temp.msg(m, 'ia', t, 'Que bom saber disso!');
          t := t + make_interval(secs => 10 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, format('Você comentou com a gente sobre %s. %s atende aqui mesmo, e como você já é paciente, eu organizo tudo por aqui.', tx.interest, tx.docu));
          t := t + make_interval(secs => 10 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, tx.what);
          t := t + make_interval(secs => 120 + floor(random() * 900)::int);
          m := pg_temp.msg(m, 'p', t, 'Quero sim! Quanto fica?');
          t := t + make_interval(secs => 40 + floor(random() * 30)::int);
          m := pg_temp.msg(m, 'ia', t, format('A consulta é %s.', pg_temp.brl(v_entp[v_fy])));
          t := t + make_interval(secs => 10 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, tx.quality);
          t := t + make_interval(secs => 10 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, format('E aí, vamos marcar? Tenho %s ou %s.', pg_temp.quando(v_astart), pg_temp.quando(pg_temp.outro(v_astart))));
          t := t + make_interval(secs => 120 + floor(random() * 900)::int);
          m := pg_temp.msg(m, 'p', t, 'Pode ser ' || pg_temp.quando(v_astart));
          t := t + make_interval(secs => 30 + floor(random() * 30)::int);
          m := pg_temp.msg(m, 'ia', t, format('Marcado: %s com %s, %s.', v_ent[v_fy], tx.doc, pg_temp.quando(v_astart)));
          t := t + make_interval(secs => 10 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, 'Te mando um lembrete na véspera.');
          t := t + make_interval(secs => 60 + floor(random() * 240)::int);
          m := pg_temp.msg(m, 'p', t, v_obr || '!');

          perform pg_temp.marcar(v_aid, v_lia, t - interval '2 minutes');
          insert into _used values (v_pid) on conflict do nothing;
          insert into public.ai_conversations (organization_id, patient_id, patient_name, channel, funnel_id, appointment_id, kind, outcome, deal, value, started_at, ended_at, messages)
          values (v_org, v_pid, p.name, 'Ponte', v_fid[v_fy], v_aid, 'bridge', 'closed',
                  v_ent[v_fy] || ' · ' || pg_temp.quando(v_astart), v_entp[v_fy], t0, t, m);
          c_bridge := c_bridge + 1;
          continue;
        end if;
        kinds[i] := 'single';
      end if;

      -- ==================================================== consulta nova
      if kinds[i] = 'single' then
        r := random();
        v_fy := case when r < 0.32 then 1 when r < 0.45 then 2 when r < 0.72 then 3 when r < 0.86 then 4 else 5 end;
        v_aid := null;
        -- 1) primeira consulta que já existia na agenda
        for a in
          select ap.*, array_position(v_ent, ap.procedure_name) as fy
          from _ap ap
          where ap.status <> 'cancelled' and not ap.is_return and ap.procedure_name = any(v_ent)
            and ap.starts_at between t0 + interval '20 hours' and t0 + interval '14 days'
            and not exists (select 1 from _used u where u.pid = ap.patient_id)
            and not exists (select 1 from _ap x where x.patient_id = ap.patient_id and x.starts_at < ap.starts_at)
            and exists (select 1 from _pat pt where pt.id = ap.patient_id and not pt.lead)
          order by (array_position(v_ent, ap.procedure_name) = v_fy) desc, random() limit 1
        loop
          v_aid := a.id; v_astart := a.starts_at; v_fy := a.fy; v_pid := a.patient_id;
        end loop;
        -- 2) senão: contato novo vira paciente e a consulta vai para um horário livre
        if v_aid is null then
          select duration_min into v_dur from public.schedule_procedures where organization_id = v_org and lower(name) = lower(v_ent[v_fy]);
          v_astart := pg_temp.livre(v_org, v_pro[v_fy], t0 + interval '20 hours', coalesce(v_dur, 60));
          if v_astart is not null then
            v_firstn := v_first[1 + floor(random() * array_length(v_first, 1))::int];
            v_name := v_firstn || ' ' || v_last[1 + floor(random() * array_length(v_last, 1))::int] || ' ' || v_last[1 + floor(random() * array_length(v_last, 1))::int];
            v_pid := gen_random_uuid(); v_aid := gen_random_uuid();
            insert into public.schedule_patients (id, organization_id, name, phone, notes, source, birth_date, gender, created_at)
            values (v_pid, v_org, v_name, '55619' || lpad((80000000 + floor(random() * 9999999))::bigint::text, 8, '0'), 'demo-endo',
                    v_srcs[1 + floor(random() * array_length(v_srcs, 1))::int], date '1965-01-01' + floor(random() * 13000)::int,
                    case when v_firstn in ('Lucas','Bruno','Thiago','Gustavo','Felipe','Marcelo','Rodrigo','Eduardo') then 'M' else 'F' end, t0);
            insert into _pat select id, name, gender, source, birth_date, false, false from public.schedule_patients where id = v_pid;
            insert into public.schedule_appointments (id, organization_id, professional_id, patient_id, patient_name, procedure_name, starts_at, ends_at,
              status, is_return, notes, source, booked_by, created_at)
            values (v_aid, v_org, v_pro[v_fy], v_pid, v_name, v_ent[v_fy], v_astart, v_astart + make_interval(mins => coalesce(v_dur, 60)),
              pg_temp.status_de(v_astart, v_astart + make_interval(mins => coalesce(v_dur, 60))), false, 'demo-endo', 'manual', v_lia, t0);
          end if;
        end if;

        if v_aid is not null then
          select * into p from _pat where id = v_pid;
          select * into tx from _txt where fi = v_fy;
          v_firstn := split_part(p.name, ' ', 1);
          v_obr := case when p.gender = 'M' then 'Obrigado' else 'Obrigada' end;
          v_src := coalesce(p.source, 'Instagram');
          j := 1 + floor(random() * 3)::int;
          t := t0; m := '[]'::jsonb;
          m := pg_temp.msg(m, 'p', t, case when v_src = 'Indicação' then format('Oi! A %s me indicou vocês. ', pg_temp.pick(v_first[1:40])) else '' end || tx.asks[1 + floor(random() * 3)::int]);
          t := t + make_interval(secs => 25 + floor(random() * 35)::int);
          m := pg_temp.msg(m, 'ia', t, case when v_src = 'Indicação' then format('Oi! Aqui é a Lia, da clínica. Que bom que veio por indicação: quem chega assim já sabe como %s cuida de cada paciente.', tx.doc)
                                            else 'Oi! Aqui é a Lia, da clínica. Que bom que você chegou até a gente.' end);
          t := t + make_interval(secs => 8 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, 'Me conta: o que mais te incomoda hoje?');
          t := t + make_interval(secs => 60 + floor(random() * 600)::int);
          m := pg_temp.msg(m, 'p', t, tx.details[j]);
          t := t + make_interval(secs => 40 + floor(random() * 30)::int);
          m := pg_temp.msg(m, 'ia', t, tx.what);
          t := t + make_interval(secs => 10 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, format('A consulta é %s.', pg_temp.brl(v_entp[v_fy])));
          if j = 3 and d <= date '2026-12-20' then
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, 'Dá tempo de começar antes das festas.');
          end if;
          if random() < 0.35 then
            t := t + make_interval(secs => 60 + floor(random() * 300)::int);
            m := pg_temp.msg(m, 'p', t, 'Achei a consulta um pouco cara');
            t := t + make_interval(secs => 40 + floor(random() * 30)::int);
            m := pg_temp.msg(m, 'ia', t, tx.quality);
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, 'Você sai da consulta com o plano completo e sabendo exatamente o que fazer, sem gastar com tentativa.');
            t := t + make_interval(secs => 10 + floor(random() * 6)::int);
            m := pg_temp.msg(m, 'ia', t, 'E dá para pagar no cartão, no Pix ou em 2x.');
          end if;
          t := t + make_interval(secs => 10 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, format('E aí, vamos marcar? Tenho %s ou %s.', pg_temp.quando(v_astart), pg_temp.quando(pg_temp.outro(v_astart))));
          t := t + make_interval(secs => 60 + floor(random() * 900)::int);
          m := pg_temp.msg(m, 'p', t, pg_temp.pick(array['Pode ser ' || pg_temp.quando(v_astart), 'A primeira opção', 'Quero ' || pg_temp.quando(v_astart)]));
          t := t + make_interval(secs => 30 + floor(random() * 30)::int);
          m := pg_temp.msg(m, 'ia', t, format('Marcado: %s com %s, %s.', v_ent[v_fy], tx.doc, pg_temp.quando(v_astart)));
          t := t + make_interval(secs => 10 + floor(random() * 6)::int);
          m := pg_temp.msg(m, 'ia', t, 'Me passa seu nome completo e a data de nascimento para eu deixar sua ficha pronta?');
          t := t + make_interval(secs => 60 + floor(random() * 300)::int);
          m := pg_temp.msg(m, 'p', t, p.name || coalesce(', ' || to_char(p.birth_date, 'DD/MM/YYYY'), ''));
          t := t + make_interval(secs => 30 + floor(random() * 30)::int);
          m := pg_temp.msg(m, 'ia', t, format('Prontinho, %s. Te mando a localização e um lembrete na véspera.', v_firstn));
          t := t + make_interval(secs => 30 + floor(random() * 180)::int);
          m := pg_temp.msg(m, 'p', t, v_obr || '!');

          perform pg_temp.marcar(v_aid, v_lia, t - interval '2 minutes');
          perform pg_temp.cadastro(v_pid, t0, true);
          insert into _used values (v_pid) on conflict do nothing;
          insert into public.ai_conversations (organization_id, patient_id, patient_name, channel, funnel_id, appointment_id, kind, outcome, deal, value, started_at, ended_at, messages)
          values (v_org, v_pid, p.name, v_src, v_fid[v_fy], v_aid, 'single', 'closed',
                  v_ent[v_fy] || ' · ' || pg_temp.quando(v_astart), v_entp[v_fy], t0, t, m);
          c_single := c_single + 1;
        end if;
      end if;
    end loop;

    -- ============================== contatos novos que ainda não fecharam
    for i in 1..nlead loop
      t0 := ((d + time '07:00') at time zone 'America/Sao_Paulo') + random() * interval '15 hours';
      v_fy := 1 + floor(random() * 5)::int;
      select * into tx from _txt where fi = v_fy;
      v_firstn := v_first[1 + floor(random() * array_length(v_first, 1))::int];
      v_name := v_firstn || ' ' || v_last[1 + floor(random() * array_length(v_last, 1))::int];
      v_src := v_srcs[1 + floor(random() * array_length(v_srcs, 1))::int];
      r := random();
      t := t0; m := '[]'::jsonb;
      m := pg_temp.msg(m, 'p', t, tx.asks[1 + floor(random() * 3)::int]);
      t := t + make_interval(secs => 25 + floor(random() * 35)::int);
      if r < 0.10 then
        -- pede algo que só a equipe responde
        m := pg_temp.msg(m, 'ia', t, 'Oi! Aqui é a Lia, da clínica. Que bom que você chegou até a gente.');
        t := t + make_interval(secs => 60 + floor(random() * 400)::int);
        m := pg_temp.msg(m, 'p', t, 'Fiz uns exames e queria que o médico olhasse antes, pode ser por aqui?');
        t := t + make_interval(secs => 40 + floor(random() * 30)::int);
        m := pg_temp.msg(m, 'ia', t, 'Consigo te ajudar com o agendamento, mas resultado de exame quem avalia é o médico.');
        t := t + make_interval(secs => 10 + floor(random() * 6)::int);
        m := pg_temp.msg(m, 'ia', t, 'Vou chamar alguém da equipe para te responder sobre isso.');
        insert into public.ai_conversations (organization_id, patient_name, channel, funnel_id, outcome, started_at, ended_at, messages)
        values (v_org, v_name, v_src, v_fid[v_fy], 'team', t0, t, m);
      else
        v_alt := pg_temp.outro(t0 + interval '1 day');
        m := pg_temp.msg(m, 'ia', t, 'Oi! Aqui é a Lia, da clínica. Que bom que você chegou até a gente.');
        t := t + make_interval(secs => 8 + floor(random() * 6)::int);
        m := pg_temp.msg(m, 'ia', t, 'Me conta: o que mais te incomoda hoje?');
        t := t + make_interval(secs => 60 + floor(random() * 900)::int);
        m := pg_temp.msg(m, 'p', t, tx.details[1 + floor(random() * 3)::int]);
        t := t + make_interval(secs => 40 + floor(random() * 30)::int);
        m := pg_temp.msg(m, 'ia', t, tx.what);
        t := t + make_interval(secs => 10 + floor(random() * 6)::int);
        m := pg_temp.msg(m, 'ia', t, format('A consulta é %s.', pg_temp.brl(v_entp[v_fy])));
        t := t + make_interval(secs => 10 + floor(random() * 6)::int);
        m := pg_temp.msg(m, 'ia', t, format('E aí, vamos marcar? Tenho %s ou %s.', pg_temp.quando(v_alt), pg_temp.quando(pg_temp.outro(v_alt))));
        t := t + make_interval(secs => 300 + floor(random() * 2400)::int);
        m := pg_temp.msg(m, 'p', t, pg_temp.pick(array['Vou ver com meu marido e te aviso', 'Vou pensar e te chamo', 'Agora não consigo, depois eu vejo']));
        t := t + make_interval(secs => 40 + floor(random() * 30)::int);
        m := pg_temp.msg(m, 'ia', t, 'Faz sentido. O que ainda te deixa em dúvida: o valor ou o horário?');
        if random() < 0.45 then
          t := t + make_interval(secs => 300 + floor(random() * 2400)::int);
          m := pg_temp.msg(m, 'p', t, pg_temp.pick(array['O valor, vou me organizar', 'O horário, essa semana está corrida']));
          t := t + make_interval(secs => 40 + floor(random() * 30)::int);
          m := pg_temp.msg(m, 'ia', t, 'Combinado. Te chamo na semana que vem para ver os horários.');
        end if;
        insert into public.ai_conversations (organization_id, patient_name, channel, funnel_id, outcome, started_at, ended_at, messages)
        values (v_org, v_name, v_src, v_fid[v_fy], 'lost', t0, t, m);
      end if;
      c_lead := c_lead + 1;
    end loop;

    d := d + 1;
  end loop;

  drop table if exists _used, _uoff, _ap, _of, _pat, _txt, _ses;
  raise notice 'Conversas da IA: % funis completos (% fechados agora), % pontes, % consultas novas, % contatos que ainda não fecharam.',
    c_full, c_flip, c_bridge, c_single, c_lead;
end $$;

-- Resumo por dia (dezembro): fechamentos da IA
select (ended_at at time zone 'America/Sao_Paulo')::date as dia,
       count(*) filter (where outcome = 'closed') as fechou,
       count(*) filter (where outcome = 'closed' and kind = 'full') as funil_completo,
       count(*) filter (where outcome = 'closed' and kind = 'bridge') as ponte,
       count(*) filter (where outcome = 'closed' and kind = 'single') as consulta_nova,
       count(*) as conversas
from public.ai_conversations
where organization_id in (select mb.organization_id from public.organization_members mb join auth.users u on u.id = mb.user_id
                          where lower(u.email) = 'clivasuporte@gmail.com' and mb.role = 'owner')
  and ended_at < timestamptz '2027-01-01 00:00-03'
group by 1 order by 1;
