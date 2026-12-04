-- ============================================================================
-- Cliva — DEMONSTRAÇÃO AO VIVO da clínica de endocrinologia (dados FICTÍCIOS)
-- Conta: clivasuporte@gmail.com. Rodar no SQL Editor do Supabase.
-- Requer as migrations até a 0023 e a demonstração demo_clinica_endocrino.sql.
-- Remover: demo_ao_vivo_remove.sql (rode antes de remover a clínica de demonstração).
-- ============================================================================
--
-- Só na clínica dessa conta:
--   - 4 funis de pré-atendimento publicados, 1 por médico (endócrino, plástica,
--     dermato e vascular), com visitas, passagem por cada etapa, leads e
--     cliques no WhatsApp de 1º/set/2026 a 31/jan/2027;
--   - cada lead que marcou consulta fica ligado à paciente e ao horário dela
--     (quem marcou: Fernanda, Priscila, a IA ou a própria paciente pelo funil);
--   - AO VIVO: o que tem hora depois de agora fica guardado no esquema
--     cliva_demo (fora do painel) e entra sozinho na hora certa, a cada minuto
--     (pg_cron): visitas e leads chegando, leads sendo atendidos e agendados,
--     pacientes novas, ofertas, follow-ups e assinantes do plano;
--   - a agenda anda com o relógio: confirmado, em atendimento e concluído;
--   - plano Elite em cortesia, só se a conta não tiver assinatura paga
--     (a área da equipe é do plano Elite).
-- Telefones são inventados: não envie mensagens para eles.

begin;
set local statement_timeout = '15min';

do $$
declare
  v_org uuid;
  n bigint;
begin
  if to_regclass('public.staff_access') is null then
    raise exception 'Rode APLICAR_0023.sql antes (área da equipe).';
  end if;
  select o.id into v_org
  from public.organizations o
  join public.organization_members m on m.organization_id = o.id and m.role = 'owner'
  join auth.users u on u.id = m.user_id
  where lower(u.email) = 'clivasuporte@gmail.com'
  order by o.created_at
  limit 1;
  if v_org is null then raise exception 'Conta clivasuporte@gmail.com não encontrada (ou sem clínica).'; end if;
  if not exists (select 1 from public.schedule_appointments where organization_id = v_org and notes = 'demo-endo' limit 1) then
    raise exception 'Rode DEMO_CLINICA_ENDOCRINO.sql antes (a clínica de demonstração).';
  end if;
  if to_regclass('cliva_demo.cfg') is not null then
    execute 'select count(*) from cliva_demo.cfg' into n;
    if n > 0 then
      raise exception 'O ao vivo já está ligado. Rode demo_ao_vivo_remove.sql antes de recriar.';
    end if;
  end if;
  -- sobra de uma tentativa que parou no meio (sem clínica ligada): começa do zero
  if exists (select 1 from pg_namespace where nspname = 'cliva_demo') then
    drop schema cliva_demo cascade;
    raise notice 'Sobra de uma tentativa anterior apagada. Recriando do zero.';
  end if;
  if exists (select 1 from public.flows where organization_id = v_org
             and slug in ('emagrecimento-metabolismo', 'protese-mamaria', 'pele-rejuvenescimento', 'vasinhos-varizes')) then
    raise exception 'Os funis da demonstração já existem nesta clínica. Rode demo_ao_vivo_remove.sql antes de recriar.';
  end if;
end $$;

-- ------------------------------------------------------------------ fila
-- Cópias das tabelas do painel com a hora de entrada (drip_at). O que está
-- aqui ainda não aconteceu: o painel não vê este esquema.
create schema cliva_demo;
revoke all on schema cliva_demo from public, anon, authenticated;

create table cliva_demo.cfg (org uuid primary key, ligado_em timestamptz not null default now());
create table cliva_demo.leads (like public.lead_sessions);
create table cliva_demo.answers (like public.lead_answers);
create table cliva_demo.events (like public.events);
create table cliva_demo.patients (like public.schedule_patients);
create table cliva_demo.appts (like public.schedule_appointments);
create table cliva_demo.offers (like public.sales_offers);
create table cliva_demo.followups (like public.sales_followups);
create table cliva_demo.members (like public.sales_plan_members);
do $$
declare t text;
begin
  foreach t in array array['leads', 'answers', 'events', 'patients', 'appts', 'offers', 'followups', 'members'] loop
    execute format('alter table cliva_demo.%I add column drip_at timestamptz not null default now(), add column tries int not null default 0', t);
    execute format('create index on cliva_demo.%I (drip_at)', t);
    execute format('create index on cliva_demo.%I (id)', t);
  end loop;
end $$;
-- mudanças de situação dos leads (em conversa, agendado, sem interesse)
create table cliva_demo.lead_updates (
  id bigserial primary key, lead_id uuid not null, status text not null, drip_at timestamptz not null, tries int not null default 0
);
create index on cliva_demo.lead_updates (drip_at);

-- ------------------------------------------------------- uma visita ao funil
-- Grava os eventos de uma visita como o funil grava (página, início, cada
-- etapa vista e concluída, fim, saída, WhatsApp). Devolve a hora em que a
-- pessoa terminou o formulário (null = não terminou).
create function cliva_demo.visit(
  p_org uuid, p_flow uuid, p_sid text, p_ts timestamptz, p_src text, p_camp text,
  p_steps text[], p_int int, p_start float8, p_cont float8[], p_no float8, p_soon float8,
  p_form float8, p_wa float8, p_force boolean,
  out o_done timestamptz, out o_wa boolean, out o_yes boolean)
language plpgsql
set search_path = public
as $$
declare
  ty text[] := array['page_view', 'step_view'];
  ix int[] := array[null, 0];
  at timestamptz[] := array[p_ts, p_ts];
  t timestamptz := p_ts;
  i int := 1;
  r float8;
begin
  o_wa := false; o_yes := false;
  if p_force or random() < p_start then
    t := t + make_interval(secs => 4 + random() * 10);
    ty := ty || array['flow_started', 'step_completed']; ix := ix || array[null, 0]; at := at || array[t, t];
    loop
      t := t + make_interval(secs => 5 + random() * 16);
      ty := ty || 'step_view'::text; ix := ix || i; at := at || t;
      if i < p_int then
        exit when not p_force and random() >= p_cont[i];
        t := t + make_interval(secs => 3 + random() * 18);
        ty := ty || 'step_completed'::text; ix := ix || i; at := at || t;
        i := i + 1;
      else
        -- interesse: sai sem responder, "não tenho interesse" ou segue para o formulário
        r := random();
        exit when not p_force and r < 0.05;
        t := t + make_interval(secs => 3 + random() * 12);
        ty := ty || 'step_completed'::text; ix := ix || i; at := at || t;
        if not p_force and r < 0.05 + p_no then
          t := t + make_interval(secs => 1);
          ty := ty || array['step_view', 'flow_exited']; ix := ix || array[p_int + 3, null]; at := at || array[t, t];
          exit;
        end if;
        o_yes := case when p_force then random() < 0.8 else random() >= p_soon / (1 - p_no) end;
        t := t + make_interval(secs => 2);
        ty := ty || 'step_view'::text; ix := ix || (p_int + 1); at := at || t;
        exit when not p_force and random() >= p_form;
        t := t + make_interval(secs => 18 + random() * 40);
        ty := ty || array['step_completed', 'flow_completed', 'step_view']; ix := ix || array[p_int + 1, null, p_int + 2]; at := at || array[t, t, t];
        o_done := t;
        if random() < (case when p_force then 0.93 else p_wa end) then
          o_wa := true;
          t := t + make_interval(secs => 4 + random() * 20);
          ty := ty || 'whatsapp_clicked'::text; ix := ix || null::int; at := at || t;
        end if;
        exit;
      end if;
    end loop;
  end if;
  insert into public.events (organization_id, flow_id, session_id, type, step_index, step_id, metadata, created_at, utm_source, utm_campaign)
  select p_org, p_flow, p_sid, u.ty, u.ix, case when u.ix is null then null else p_steps[u.ix + 1] end, '{}'::jsonb, u.at, p_src, p_camp
  from unnest(ty, ix, at) as u(ty, ix, at);
end;
$$;

-- ------------------------------------------------------------- um lead
-- Grava o lead com as respostas e a situação de agora. O que muda depois
-- (em conversa, agendado, sem interesse) vai para a fila com a hora certa.
create function cliva_demo.new_lead(
  p_org uuid, p_flow uuid, p_proc text, p_entry text, p_q jsonb, p_sid text, p_at timestamptz,
  p_name text, p_phone text, p_src text, p_camp text, p_wa boolean, p_yes boolean,
  p_book timestamptz, p_now timestamptz)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_id uuid := gen_random_uuid();
  v_goal jsonb;
  v_np int := 1 + floor(random() * 3)::int;
  v_rv int;
  v_lbl text; v_val text;
  v_score int;
  t_wa timestamptz; t_lost timestamptz;
  v_status text;
begin
  v_goal := p_q->'goal'->'opts'->(floor(random() * jsonb_array_length(p_q->'goal'->'opts')))::int;
  select string_agg(o->>'label', ', '), string_agg(o->>'value', ',') into v_lbl, v_val
  from (select o from jsonb_array_elements(p_q->'pains'->'opts') o order by random() limit v_np) z;
  v_rv := case when p_yes then 6 + floor(random() * 5)::int else 3 + floor(random() * 7)::int end;
  v_score := 15 + 8 * v_np + v_rv + case when p_yes then 30 else 15 end;

  -- linha do tempo do atendimento
  if p_wa then
    t_wa := p_at + make_interval(mins => 3 + floor(random() * 37)::int);
    if p_book is not null and t_wa >= p_book then t_wa := p_at + (p_book - p_at) / 2; end if;
    if p_book is null and random() > 0.8 then t_wa := null; end if; -- clicou, mas ninguém respondeu ainda
  end if;
  if p_book is null then
    if t_wa is not null and random() < 0.45 then
      t_lost := t_wa + make_interval(days => 2 + floor(random() * 6)::int, hours => floor(random() * 8)::int);
    elsif t_wa is null and random() < 0.3 then
      t_lost := p_at + make_interval(days => 3 + floor(random() * 8)::int);
    end if;
  end if;
  v_status := case
    when p_book is not null and p_book <= p_now then 'scheduled'
    when t_lost is not null and t_lost <= p_now then 'lost'
    when t_wa is not null and t_wa <= p_now then 'whatsapp'
    else 'new' end;

  insert into public.lead_sessions (id, session_id, flow_id, organization_id, procedure, score, status, device, browser, entry_page,
    utm_source, utm_medium, utm_campaign, whatsapp_clicked, final_cta_clicked, created_at, name, phone, source)
  values (v_id, p_sid, p_flow, p_org, p_proc, v_score, v_status,
    case when random() < 0.83 then 'mobile' else 'desktop' end,
    case when p_src in ('instagram', 'facebook') and random() < 0.7 then 'Instagram' when random() < 0.5 then 'Safari' else 'Chrome' end,
    p_entry, p_src, case p_src when 'instagram' then 'social' when 'facebook' then 'cpc' when 'google' then 'cpc' end, p_camp,
    p_wa, true, p_at, p_name, p_phone, 'funnel');
  -- o gatilho grava "agendado" com a hora de agora: vale a hora em que marcou
  if v_status = 'scheduled' then
    update public.events set created_at = p_book where lead_session_id = v_id and type = 'appointment_booked';
  end if;

  insert into public.lead_answers (lead_session_id, organization_id, question_key, question_title, answer_value, answer_label, score, created_at) values
    (v_id, p_org, 'objetivo', p_q->'goal'->>'title', v_goal->>'value', v_goal->>'label', 15, p_at),
    (v_id, p_org, 'sinais', p_q->'pains'->>'title', v_val, v_lbl, 8 * v_np, p_at),
    (v_id, p_org, 'impacto', p_q->'impact'->>'title', v_rv::text, v_rv::text, v_rv, p_at),
    (v_id, p_org, 'interesse', p_q->'interest'->>'title',
     case when p_yes then p_q->'interest'->>'yes_v' else p_q->'interest'->>'soon_v' end,
     case when p_yes then p_q->'interest'->>'yes' else p_q->'interest'->>'soon' end,
     case when p_yes then 30 else 15 end, p_at);
  if v_score >= 61 then
    insert into public.events (organization_id, flow_id, session_id, type, lead_session_id, metadata, created_at, utm_source, utm_campaign)
    values (p_org, p_flow, p_sid, 'lead_qualified', v_id, '{}'::jsonb, p_at + interval '2 seconds', p_src, p_camp);
  end if;

  if t_wa is not null and t_wa > p_now then
    insert into cliva_demo.lead_updates (lead_id, status, drip_at) values (v_id, 'whatsapp', t_wa);
  end if;
  if p_book is not null and p_book > p_now then
    insert into cliva_demo.lead_updates (lead_id, status, drip_at) values (v_id, 'scheduled', p_book);
  end if;
  if t_lost is not null and t_lost > p_now then
    insert into cliva_demo.lead_updates (lead_id, status, drip_at) values (v_id, 'lost', t_lost);
  end if;
  return v_id;
end;
$$;

-- ------------------------------------------------------------ a cada minuto
-- Solta da fila o que já chegou a hora (na ordem das ligações entre tabelas),
-- aplica as mudanças de situação dos leads e anda a agenda com o relógio.
-- Linha que falha (ex.: horário ocupado por um agendamento real) tenta de
-- novo no minuto seguinte e é descartada depois de 30 tentativas.
create function cliva_demo.tick(p_now timestamptz default now(), p_agenda boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  t record; r record;
  v_cols text;
  n int;
  v_out jsonb := '{}'::jsonb;
begin
  select org into v_org from cliva_demo.cfg limit 1;
  if v_org is null then return v_out; end if;

  for t in select * from (values (1, 'leads', 'lead_sessions'), (2, 'answers', 'lead_answers'), (3, 'events', 'events'),
                                 (4, 'patients', 'schedule_patients'), (5, 'appts', 'schedule_appointments'),
                                 (6, 'offers', 'sales_offers'), (7, 'followups', 'sales_followups'),
                                 (8, 'members', 'sales_plan_members')) v(prio, src, dst) order by prio loop
    select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position) into v_cols
    from information_schema.columns c
    where c.table_schema = 'cliva_demo' and c.table_name = t.src and c.column_name not in ('drip_at', 'tries')
      and exists (select 1 from information_schema.columns d
                  where d.table_schema = 'public' and d.table_name = t.dst and d.column_name = c.column_name);
    begin
      execute format('with moved as (delete from cliva_demo.%I where drip_at <= $1 returning *) insert into public.%I (%s) select %s from moved',
                     t.src, t.dst, v_cols, v_cols) using p_now;
      get diagnostics n = row_count;
    exception when others then
      -- alguma linha não entrou: uma por vez
      n := 0;
      for r in execute format('select id from cliva_demo.%I where drip_at <= $1 order by drip_at', t.src) using p_now loop
        begin
          execute format('insert into public.%I (%s) select %s from cliva_demo.%I where id = $1', t.dst, v_cols, v_cols, t.src) using r.id;
          execute format('delete from cliva_demo.%I where id = $1', t.src) using r.id;
          n := n + 1;
        exception when others then
          execute format('update cliva_demo.%I set tries = tries + 1 where id = $1', t.src) using r.id;
        end;
      end loop;
      execute format('delete from cliva_demo.%I where tries >= 30', t.src);
    end;
    if n > 0 then v_out := v_out || jsonb_build_object(t.src, n); end if;
  end loop;

  -- situação dos leads: só avança (o que a equipe mudou à mão fica como está)
  n := 0;
  for r in select * from cliva_demo.lead_updates where drip_at <= p_now order by drip_at, id loop
    update public.lead_sessions l set status = r.status, whatsapp_clicked = l.whatsapp_clicked or r.status = 'whatsapp'
    where l.id = r.lead_id
      and (l.status in ('new', 'qualified') or (l.status = 'whatsapp' and r.status <> 'whatsapp'));
    if found then n := n + 1; end if;
    if found or r.tries >= 30 or exists (select 1 from public.lead_sessions where id = r.lead_id) then
      delete from cliva_demo.lead_updates where id = r.id;
    else
      update cliva_demo.lead_updates set tries = tries + 1 where id = r.id;
    end if;
  end loop;
  if n > 0 then v_out := v_out || jsonb_build_object('lead_updates', n); end if;

  -- agenda da demonstração anda com o relógio
  if p_agenda then
    update public.schedule_appointments set status = 'done'
    where organization_id = v_org and notes = 'demo-endo' and status in ('registered', 'confirmed', 'in_progress') and ends_at <= p_now;
    get diagnostics n = row_count;
    if n > 0 then v_out := v_out || jsonb_build_object('done', n); end if;
    update public.schedule_appointments set status = 'in_progress'
    where organization_id = v_org and notes = 'demo-endo' and status in ('registered', 'confirmed') and starts_at <= p_now and ends_at > p_now;
    update public.schedule_appointments set status = 'confirmed'
    where organization_id = v_org and notes = 'demo-endo' and status = 'registered'
      and starts_at > p_now and starts_at <= p_now + interval '2 days'
      and ('x' || substr(md5(id::text), 1, 6))::bit(24)::int % 100 < 82;
  end if;

  -- histórico do pg_cron: guarda só o último dia (1 vez por hora)
  if extract(minute from p_now) = 0 and to_regclass('cron.job_run_details') is not null then
    begin
      execute 'delete from cron.job_run_details where end_time < $1 - interval ''1 day''
               and jobid in (select jobid from cron.job where jobname = ''cliva-demo-ao-vivo'')' using p_now;
    exception when others then null;
    end;
  end if;
  return v_out;
end;
$$;
revoke all on function cliva_demo.tick(timestamptz, boolean) from public;
revoke all on function cliva_demo.visit(uuid, uuid, text, timestamptz, text, text, text[], int, float8, float8[], float8, float8, float8, float8, boolean) from public;
revoke all on function cliva_demo.new_lead(uuid, uuid, text, text, jsonb, text, timestamptz, text, text, text, text, boolean, boolean, timestamptz, timestamptz) from public;

do $$
declare
  v_email text := 'clivasuporte@gmail.com';
  v_now   timestamptz := now(); -- agora
  v_from  date := date '2026-09-01';
  v_to    date := date '2027-01-31';
  v_hol   date[] := array[date '2026-09-07', date '2026-10-12', date '2026-11-02', date '2026-11-15', date '2026-11-20',
                          date '2026-12-24', date '2026-12-25', date '2026-12-31', date '2027-01-01'];
  v_first text[] := array['Ana','Beatriz','Camila','Daniela','Eduarda','Fernanda','Gabriela','Helena','Isabela','Juliana',
    'Larissa','Letícia','Mariana','Natália','Patrícia','Rafaela','Sabrina','Tatiana','Vanessa','Yasmin','Aline','Bruna',
    'Carolina','Débora','Elaine','Flávia','Giovanna','Heloísa','Ingrid','Jéssica','Karina','Lívia','Luana','Manuela',
    'Nicole','Paula','Priscila','Renata','Sara','Thaís','Valéria','Vitória','Amanda','Bianca','Cláudia','Denise','Érica',
    'Fabiana','Graziela','Laura','Lorena','Marcela','Michele','Raquel','Simone','Talita','Adriana','Cristiane','Silvia',
    'Rafael','Lucas','Bruno','Thiago','Gustavo','Felipe','Diego','André','Marcelo','Rodrigo','Eduardo','Leonardo'];
  v_last text[] := array['Silva','Santos','Oliveira','Souza','Lima','Pereira','Costa','Rodrigues','Almeida','Nascimento',
    'Carvalho','Araújo','Ribeiro','Gomes','Martins','Rocha','Barbosa','Melo','Cardoso','Teixeira','Moreira','Correia',
    'Mendes','Freitas','Vieira','Monteiro','Campos','Moura','Castro','Pinto','Farias','Cavalcanti','Duarte','Nogueira'];

  -- funis: 1 emagrecimento (endócrino) · 2 prótese (plástica) · 3 pele (dermato) · 4 vasinhos (vascular)
  f_slug  text[] := array['emagrecimento-metabolismo', 'protese-mamaria', 'pele-rejuvenescimento', 'vasinhos-varizes'];
  f_code  text[] := array['emagrecimento', 'protese', 'pele', 'vasinhos'];
  f_base  float8[] := array[20, 9, 16, 11];       -- visitas por dia (antes do crescimento)
  f_start float8[] := array[0.64, 0.58, 0.66, 0.55];
  -- chance de concluir cada etapa até o interesse (6 por funil; onde cai mais: 3ª no 1, 2ª no 2, 4ª no 3, 5ª no 4)
  f_cont  float8[] := array[0.93, 0.90, 0.74, 0.95, 0.99, 0.90,
                            0.92, 0.70, 0.92, 0.99, 0.85, 1,
                            0.94, 0.91, 0.90, 0.78, 0.99, 0.92,
                            0.90, 0.88, 0.87, 0.98, 0.72, 1];
  f_no    float8[] := array[0.14, 0.18, 0.12, 0.16];   -- "não tenho interesse"
  f_soon  float8[] := array[0.30, 0.38, 0.28, 0.30];   -- "quero saber valores primeiro"
  f_form  float8[] := array[0.80, 0.74, 0.82, 0.78];
  f_wa    float8[] := array[0.88, 0.84, 0.90, 0.86];
  -- origem (acumulado): instagram, facebook, google; o resto é direto
  f_src   float8[] := array[0.45, 0.65, 0.85,  0.55, 0.75, 0.85,  0.50, 0.68, 0.85,  0.25, 0.45, 0.85];
  w_dow   float8[] := array[1.15, 1.10, 1.05, 1.0, 0.92, 0.72, 0.80];
  v_hw    float8[] := array[1, 0.5, 0.3, 0.2, 0.2, 0.4, 1, 2, 3, 4, 4.5, 5, 5.5, 5, 4.5, 4.5, 4.5, 5, 6, 7, 8, 8, 6, 3];
  v_hsum  float8;

  v_org uuid; v_handle text; v_wa text;
  v_flow uuid[] := '{}'; v_proc text[] := '{}'; v_int int[] := '{}'; v_q jsonb[] := '{}'; v_entry text[] := '{}';
  v_st text[]; v_cur int := 0;
  v_id uuid; v_lead uuid;
  fi int; d date; dow int; n int; k int; h int; r float8;
  v_ts timestamptz; v_at timestamptz; v_src text; v_camp text; v_sid text;
  v record; q record;
  n_vis int := 0; n_lead int := 0; n_book int := 0;
begin
  -- funis prontos: gerado por scripts/demo-ao-vivo-flows.ts (mesmo construtor dos modelos do app)
  drop table if exists pg_temp._demo_src;
  create temp table _demo_src (slug text, name text, procedure text, description text, cover text, final_message text, steps jsonb) on commit drop;
  insert into _demo_src values
      ('emagrecimento-metabolismo', 'Avaliação de emagrecimento e metabolismo', 'Consulta endocrinológica', 'Mostra se vale uma avaliação do metabolismo com o endocrinologista.', '/templates/nutri/cover.webp', 'Olá! Fiz a avaliação de emagrecimento e quero agendar uma consulta.',
       '[{"type":"hero","config":{"title":"Você faz dieta, perde peso e ele volta?","subtitle":"Responda em 2 minutos e veja se vale uma avaliação do seu metabolismo com o endocrinologista.","button_label":"Começar avaliação","image_url":"/templates/nutri/cover.webp","overlay_color":"#0b1220","overlay_opacity":55,"overlay_dir":"bottom","hero_height":"md","text_align":"left","text_light":true}},{"type":"question","config":{"key":"objetivo","title":"O que você mais quer hoje?","options":[{"label":"Perder peso com acompanhamento","value":"perder-peso-com-acompanhamento","score":15,"emoji":"⚖️","phrase":"Meu foco é: perder peso com acompanhamento."},{"label":"Entender meu metabolismo","value":"entender-meu-metabolismo","score":15,"emoji":"🔬","phrase":"Meu foco é: entender meu metabolismo."},{"label":"Controlar a ansiedade com comida","value":"controlar-a-ansiedade-com-comida","score":15,"emoji":"🍫","phrase":"Meu foco é: controlar a ansiedade com comida."},{"label":"Cuidar da tireoide e dos hormônios","value":"cuidar-da-tireoide-e-dos-hormonios","score":15,"emoji":"🦋","phrase":"Meu foco é: cuidar da tireoide e dos hormônios."}]}},{"type":"multi_choice","config":{"key":"sinais","title":"Você percebe algum destes sinais?","subtitle":"Pode escolher mais de uma opção.","min_select":1,"options":[{"label":"Cansaço mesmo dormindo bem","value":"cansaco-mesmo-dormindo-bem","score":8,"phrase":"Cansaço mesmo dormindo bem."},{"label":"Fome fora de hora","value":"fome-fora-de-hora","score":8,"phrase":"Fome fora de hora."},{"label":"Peso que volta depois da dieta","value":"peso-que-volta-depois-da-dieta","score":8,"phrase":"Peso que volta depois da dieta."},{"label":"Inchaço frequente","value":"inchaco-frequente","score":8,"phrase":"Inchaço frequente."},{"label":"Exames alterados","value":"exames-alterados","score":8,"phrase":"Exames alterados."}]}},{"type":"rating","config":{"key":"impacto","title":"O quanto o peso atrapalha a sua rotina?","subtitle":"Sendo 0 nada e 10 muito.","mode":"scale","min":0,"max":10,"low_label":"Pouco","high_label":"Muito"}},{"type":"before_after","config":{"title":"Acompanhamento com metas por etapa","before_url":"/templates/nutri/before.webp","after_url":"/templates/nutri/after.webp","caption":"Imagem ilustrativa. Use fotos reais com autorização do paciente."}},{"type":"loading","config":{"messages":["Analisando suas respostas...","Cruzando com casos parecidos...","Montando o seu diagnóstico..."],"duration_ms":2600}},{"type":"chart_growth","config":{"title":"Seu diagnóstico está pronto","growth_style":"curve","chart_you_value":33,"chart_ideal_value":75,"chart_you_text":"VOCÊ","chart_ideal_text":"IDEAL","chart_axis_labels":["0%","Início","> 75%","100%"],"chart_callout":"**Atenção:** o ideal é chegar a **75%** de equilíbrio entre alimentação, sono e exames","chart_warning":"⭕ **Efeito sanfona:** dietas sem acompanhamento costumam trazer o peso de volta.","chart_message":"Uma avaliação com exames mostra o que está travando e qual caminho faz sentido para você.","chart_accent":"#0d9488","chart_speed":4,"chart_live":true,"chart_loop":false}},{"type":"question","config":{"key":"interesse","title":"Você gostaria de agendar uma consulta com o endocrinologista?","options":[{"label":"Sim, quero agendar","value":"sim-quero-agendar","score":30,"emoji":"✅","phrase":"Quero agendar o quanto antes."},{"label":"Quero saber valores primeiro","value":"quero-saber-valores-primeiro","score":15,"emoji":"💬","phrase":"Antes, gostaria de entender valores e como funciona."},{"label":"Não tenho interesse agora","value":"nao-tenho-interesse-agora","score":0,"emoji":"🙅","goto":"@exit"}]}},{"type":"form","config":{"title":"Falta pouco!","subtitle":"Preencha para receber o seu resultado pelo WhatsApp.","fields":[{"name":"name","label":"Seu nome","type":"text","required":true,"placeholder":"Como podemos te chamar?"},{"name":"phone","label":"WhatsApp","type":"tel","required":true,"placeholder":"(00) 00000-0000"}],"consent":"Ao continuar, você concorda em ser contatado(a). Seus dados estão protegidos (LGPD)."}},{"type":"whatsapp","config":{"title":"Sua avaliação está pronta","body":"Envie suas respostas para a equipe e escolha o melhor horário para a consulta.","button_label":"Falar com a clínica no WhatsApp"}},{"type":"exit","config":{"title":"Tudo bem, obrigado por responder! 💚","body":"Tudo bem! Quando quiser cuidar disso, volte por aqui. A gente te ajuda a dar o primeiro passo.","button_label":"","cta_href":"","exit_reason":"Sem interesse"}}]'::jsonb),
      ('protese-mamaria', 'Prótese mamária: avaliação com a cirurgiã', 'Consulta cirurgia plástica', 'Prepara a paciente para a consulta de avaliação de prótese mamária.', '/templates/enfermagem/cover.webp', 'Olá! Respondi a avaliação de prótese mamária e quero agendar uma consulta.',
       '[{"type":"hero","config":{"title":"Pensando em colocar prótese de silicone?","subtitle":"Responda algumas perguntas e chegue à consulta sabendo o que perguntar à cirurgiã plástica.","button_label":"Começar","image_url":"/templates/enfermagem/cover.webp","overlay_color":"#0b1220","overlay_opacity":55,"overlay_dir":"bottom","hero_height":"md","text_align":"left","text_light":true}},{"type":"question","config":{"key":"objetivo","title":"O que você busca?","options":[{"label":"Mais volume","value":"mais-volume","score":15,"emoji":"✨","phrase":"Meu foco é: mais volume."},{"label":"Recuperar após a gestação","value":"recuperar-apos-a-gestacao","score":15,"emoji":"🤱","phrase":"Meu foco é: recuperar após a gestação."},{"label":"Corrigir assimetria","value":"corrigir-assimetria","score":15,"emoji":"⚖️","phrase":"Meu foco é: corrigir assimetria."},{"label":"Trocar uma prótese antiga","value":"trocar-uma-protese-antiga","score":15,"emoji":"🔁","phrase":"Meu foco é: trocar uma prótese antiga."}]}},{"type":"multi_choice","config":{"key":"sinais","title":"O que mais pesa na sua decisão?","subtitle":"Pode escolher mais de uma opção.","min_select":1,"options":[{"label":"Medo da cirurgia","value":"medo-da-cirurgia","score":8,"phrase":"Medo da cirurgia."},{"label":"Tempo de recuperação","value":"tempo-de-recuperacao","score":8,"phrase":"Tempo de recuperação."},{"label":"Resultado natural","value":"resultado-natural","score":8,"phrase":"Resultado natural."},{"label":"Valor e formas de pagamento","value":"valor-e-formas-de-pagamento","score":8,"phrase":"Valor e formas de pagamento."},{"label":"Opinião da família","value":"opiniao-da-familia","score":8,"phrase":"Opinião da família."}]}},{"type":"rating","config":{"key":"impacto","title":"O quanto isso mexe com a sua autoestima?","subtitle":"Sendo 0 nada e 10 muito.","mode":"scale","min":0,"max":10,"low_label":"Pouco","high_label":"Muito"}},{"type":"loading","config":{"messages":["Analisando suas respostas...","Cruzando com casos parecidos...","Montando o seu diagnóstico..."],"duration_ms":2600}},{"type":"chart_growth","config":{"title":"Seu diagnóstico está pronto","growth_style":"curve","chart_you_value":33,"chart_ideal_value":75,"chart_you_text":"VOCÊ","chart_ideal_text":"IDEAL","chart_axis_labels":["0%","Dúvidas","> 75%","100%"],"chart_callout":"**Importante:** uma decisão segura começa com **avaliação presencial** e exames","chart_warning":"⭕ **Cada corpo é um caso:** tipo de prótese, tamanho e técnica só são definidos na avaliação.","chart_message":"Na consulta, a cirurgiã explica as opções, os riscos e a recuperação, sem compromisso de cirurgia.","chart_accent":"#e11d48","chart_speed":4,"chart_live":true,"chart_loop":false}},{"type":"question","config":{"key":"interesse","title":"Você gostaria de agendar a consulta de avaliação?","options":[{"label":"Sim, quero agendar","value":"sim-quero-agendar","score":30,"emoji":"✅","phrase":"Quero agendar o quanto antes."},{"label":"Quero entender valores primeiro","value":"quero-entender-valores-primeiro","score":15,"emoji":"💬","phrase":"Antes, gostaria de entender valores e como funciona."},{"label":"Não tenho interesse agora","value":"nao-tenho-interesse-agora","score":0,"emoji":"🙅","goto":"@exit"}]}},{"type":"form","config":{"title":"Falta pouco!","subtitle":"Preencha para receber o seu resultado pelo WhatsApp.","fields":[{"name":"name","label":"Seu nome","type":"text","required":true,"placeholder":"Como podemos te chamar?"},{"name":"phone","label":"WhatsApp","type":"tel","required":true,"placeholder":"(00) 00000-0000"}],"consent":"Ao continuar, você concorda em ser contatado(a). Seus dados estão protegidos (LGPD)."}},{"type":"whatsapp","config":{"title":"Suas respostas estão prontas","body":"Envie para a equipe da Dra. Helena e combine o melhor horário.","button_label":"Falar com a clínica no WhatsApp"}},{"type":"exit","config":{"title":"Tudo bem, obrigado por responder! 💚","body":"Tudo bem! Essa é uma decisão importante. Quando quiser conversar, é só voltar por aqui.","button_label":"","cta_href":"","exit_reason":"Sem interesse"}}]'::jsonb),
      ('pele-rejuvenescimento', 'Pele e rejuvenescimento: diagnóstico', 'Consulta dermatológica', 'Diagnóstico de pele que leva para a consulta dermatológica.', '/templates/estetica/cover.webp', 'Olá! Fiz o diagnóstico de pele e quero agendar uma consulta.',
       '[{"type":"hero","config":{"title":"Manchas, rugas ou flacidez te incomodam no espelho?","subtitle":"Faça o diagnóstico gratuito e veja qual cuidado dermatológico combina com a sua pele.","button_label":"Começar diagnóstico","image_url":"/templates/estetica/cover.webp","overlay_color":"#0b1220","overlay_opacity":55,"overlay_dir":"bottom","hero_height":"md","text_align":"left","text_light":true}},{"type":"question","config":{"key":"objetivo","title":"O que você quer melhorar primeiro?","options":[{"label":"Rugas e linhas de expressão","value":"rugas-e-linhas-de-expressao","score":15,"emoji":"🪞","phrase":"Meu foco é: rugas e linhas de expressão."},{"label":"Manchas e melasma","value":"manchas-e-melasma","score":15,"emoji":"🌞","phrase":"Meu foco é: manchas e melasma."},{"label":"Flacidez","value":"flacidez","score":15,"emoji":"💆","phrase":"Meu foco é: flacidez."},{"label":"Acne e oleosidade","value":"acne-e-oleosidade","score":15,"emoji":"💧","phrase":"Meu foco é: acne e oleosidade."}]}},{"type":"multi_choice","config":{"key":"sinais","title":"Quais destes você percebe?","subtitle":"Pode escolher mais de uma opção.","min_select":1,"options":[{"label":"Pele sem viço","value":"pele-sem-vico","score":8,"phrase":"Pele sem viço."},{"label":"Olheiras marcadas","value":"olheiras-marcadas","score":8,"phrase":"Olheiras marcadas."},{"label":"Poros dilatados","value":"poros-dilatados","score":8,"phrase":"Poros dilatados."},{"label":"Manchas que voltam","value":"manchas-que-voltam","score":8,"phrase":"Manchas que voltam."},{"label":"Bigode chinês","value":"bigode-chines","score":8,"phrase":"Bigode chinês."}]}},{"type":"rating","config":{"key":"impacto","title":"O quanto isso afeta a sua confiança?","subtitle":"Sendo 0 nada e 10 muito.","mode":"scale","min":0,"max":10,"low_label":"Pouco","high_label":"Muito"}},{"type":"before_after","config":{"title":"Tratamento planejado por etapas","before_url":"/templates/estetica/before.webp","after_url":"/templates/estetica/after.webp","caption":"Imagem ilustrativa. Use fotos reais com autorização do paciente."}},{"type":"loading","config":{"messages":["Analisando suas respostas...","Cruzando com casos parecidos...","Montando o seu diagnóstico..."],"duration_ms":2600}},{"type":"chart_growth","config":{"title":"Seu diagnóstico está pronto","growth_style":"curve","chart_you_value":33,"chart_ideal_value":75,"chart_you_text":"VOCÊ","chart_ideal_text":"IDEAL","chart_axis_labels":["0%","Sinais leves","> 75%","100%"],"chart_callout":"**Atenção:** a pele saudável fica acima de **75%** de hidratação e proteção","chart_warning":"⭕ **Sem proteção diária:** manchas e linhas tendem a se aprofundar com o tempo.","chart_message":"A consulta define o tratamento certo para o seu tipo de pele, sem excessos.","chart_accent":"#7c3aed","chart_speed":4,"chart_live":true,"chart_loop":false}},{"type":"question","config":{"key":"interesse","title":"Você gostaria de agendar uma consulta com a dermatologista?","options":[{"label":"Sim, quero agendar","value":"sim-quero-agendar","score":30,"emoji":"✅","phrase":"Quero agendar o quanto antes."},{"label":"Quero saber valores primeiro","value":"quero-saber-valores-primeiro","score":15,"emoji":"💬","phrase":"Antes, gostaria de entender valores e como funciona."},{"label":"Não tenho interesse agora","value":"nao-tenho-interesse-agora","score":0,"emoji":"🙅","goto":"@exit"}]}},{"type":"form","config":{"title":"Falta pouco!","subtitle":"Preencha para receber o seu resultado pelo WhatsApp.","fields":[{"name":"name","label":"Seu nome","type":"text","required":true,"placeholder":"Como podemos te chamar?"},{"name":"phone","label":"WhatsApp","type":"tel","required":true,"placeholder":"(00) 00000-0000"}],"consent":"Ao continuar, você concorda em ser contatado(a). Seus dados estão protegidos (LGPD)."}},{"type":"whatsapp","config":{"title":"Seu diagnóstico está pronto","body":"Envie suas respostas para a equipe da Dra. Camila e escolha o melhor horário.","button_label":"Falar com a clínica no WhatsApp"}},{"type":"exit","config":{"title":"Tudo bem, obrigado por responder! 💚","body":"Tudo bem! Quando quiser cuidar da sua pele, volte por aqui.","button_label":"","cta_href":"","exit_reason":"Sem interesse"}}]'::jsonb),
      ('vasinhos-varizes', 'Vasinhos e varizes: avaliação vascular', 'Consulta vascular + Doppler', 'Mostra se é hora de uma avaliação vascular com Doppler.', '/templates/fisio/cover.webp', 'Olá! Fiz a avaliação vascular e quero agendar uma consulta.',
       '[{"type":"hero","config":{"title":"Vasinhos nas pernas ou sensação de peso no fim do dia?","subtitle":"Responda em 2 minutos e veja se é hora de uma avaliação com o angiologista.","button_label":"Começar avaliação","image_url":"/templates/fisio/cover.webp","overlay_color":"#0b1220","overlay_opacity":55,"overlay_dir":"bottom","hero_height":"md","text_align":"left","text_light":true}},{"type":"question","config":{"key":"objetivo","title":"O que mais te incomoda?","options":[{"label":"Vasinhos aparentes","value":"vasinhos-aparentes","score":15,"emoji":"🦵","phrase":"Meu foco é: vasinhos aparentes."},{"label":"Varizes","value":"varizes","score":15,"emoji":"🩺","phrase":"Meu foco é: varizes."},{"label":"Pernas pesadas e inchadas","value":"pernas-pesadas-e-inchadas","score":15,"emoji":"🎈","phrase":"Meu foco é: pernas pesadas e inchadas."},{"label":"Dor ou câimbra à noite","value":"dor-ou-caimbra-a-noite","score":15,"emoji":"🌙","phrase":"Meu foco é: dor ou câimbra à noite."}]}},{"type":"multi_choice","config":{"key":"sinais","title":"Você percebe algum destes sinais?","subtitle":"Pode escolher mais de uma opção.","min_select":1,"options":[{"label":"Inchaço no fim do dia","value":"inchaco-no-fim-do-dia","score":8,"phrase":"Inchaço no fim do dia."},{"label":"Coceira ou queimação","value":"coceira-ou-queimacao","score":8,"phrase":"Coceira ou queimação."},{"label":"Manchas escuras na pele","value":"manchas-escuras-na-pele","score":8,"phrase":"Manchas escuras na pele."},{"label":"Piora no calor","value":"piora-no-calor","score":8,"phrase":"Piora no calor."},{"label":"Histórico na família","value":"historico-na-familia","score":8,"phrase":"Histórico na família."}]}},{"type":"rating","config":{"key":"impacto","title":"O quanto isso atrapalha o seu dia a dia?","subtitle":"Sendo 0 nada e 10 muito.","mode":"scale","min":0,"max":10,"low_label":"Pouco","high_label":"Muito"}},{"type":"loading","config":{"messages":["Analisando suas respostas...","Cruzando com casos parecidos...","Montando o seu diagnóstico..."],"duration_ms":2600}},{"type":"chart_growth","config":{"title":"Seu diagnóstico está pronto","growth_style":"curve","chart_you_value":33,"chart_ideal_value":75,"chart_you_text":"VOCÊ","chart_ideal_text":"IDEAL","chart_axis_labels":["0%","Sinais leves","> 75%","100%"],"chart_callout":"**Atenção:** a circulação ideal das pernas fica acima de **75%**","chart_warning":"⭕ **Sem cuidado:** vasinhos e varizes costumam aumentar com os anos.","chart_message":"O exame com Doppler mostra a causa e o tratamento indicado para o seu caso.","chart_accent":"#0284c7","chart_speed":4,"chart_live":true,"chart_loop":false}},{"type":"question","config":{"key":"interesse","title":"Você gostaria de agendar a avaliação vascular com Doppler?","options":[{"label":"Sim, quero agendar","value":"sim-quero-agendar","score":30,"emoji":"✅","phrase":"Quero agendar o quanto antes."},{"label":"Quero saber valores primeiro","value":"quero-saber-valores-primeiro","score":15,"emoji":"💬","phrase":"Antes, gostaria de entender valores e como funciona."},{"label":"Não tenho interesse agora","value":"nao-tenho-interesse-agora","score":0,"emoji":"🙅","goto":"@exit"}]}},{"type":"form","config":{"title":"Falta pouco!","subtitle":"Preencha para receber o seu resultado pelo WhatsApp.","fields":[{"name":"name","label":"Seu nome","type":"text","required":true,"placeholder":"Como podemos te chamar?"},{"name":"phone","label":"WhatsApp","type":"tel","required":true,"placeholder":"(00) 00000-0000"}],"consent":"Ao continuar, você concorda em ser contatado(a). Seus dados estão protegidos (LGPD)."}},{"type":"whatsapp","config":{"title":"Sua avaliação está pronta","body":"Envie suas respostas para a equipe do Dr. André e escolha o melhor horário.","button_label":"Falar com a clínica no WhatsApp"}},{"type":"exit","config":{"title":"Tudo bem, obrigado por responder! 💚","body":"Tudo bem! Se os sinais aumentarem, volte por aqui.","button_label":"","cta_href":"","exit_reason":"Sem interesse"}}]'::jsonb)
  ;

  perform setseed(0.47);
  select sum(x) into v_hsum from unnest(v_hw) x;

  select o.id, o.slug, o.whatsapp_number into v_org, v_handle, v_wa
  from public.organizations o
  join public.organization_members m on m.organization_id = o.id and m.role = 'owner'
  join auth.users u on u.id = m.user_id
  where lower(u.email) = lower(v_email)
  order by o.created_at
  limit 1;
  insert into cliva_demo.cfg (org) values (v_org);

  -- -------------------------------------------------------------- funis
  for fi in 1..4 loop
    insert into public.flows (organization_id, name, slug, procedure, description, cover_image_url, status, whatsapp_number, final_message, settings, created_at)
    select v_org, s.name, s.slug, s.procedure, s.description, s.cover, 'published', v_wa, s.final_message, '{}'::jsonb, timestamptz '2026-08-24 10:00-03'
    from _demo_src s where s.slug = f_slug[fi]
    returning id into v_id;
    v_flow := v_flow || v_id;
    insert into public.flow_steps (flow_id, position, type, config, created_at)
    select v_id, (e.ord - 1)::int, e.x->>'type', e.x->'config', timestamptz '2026-08-24 10:00-03'
    from _demo_src s, jsonb_array_elements(s.steps) with ordinality e(x, ord)
    where s.slug = f_slug[fi];
    v_proc := v_proc || (select procedure from _demo_src where slug = f_slug[fi]);
    v_entry := v_entry || ('/' || v_handle || '/' || f_slug[fi]);
    v_int := v_int || (select position from public.flow_steps where flow_id = v_id and config->>'key' = 'interesse');
    v_q := v_q || (
      select jsonb_build_object(
        'goal', jsonb_build_object('title', g.config->>'title',
          'opts', (select jsonb_agg(jsonb_build_object('label', o->>'label', 'value', o->>'value')) from jsonb_array_elements(g.config->'options') o)),
        'pains', jsonb_build_object('title', p.config->>'title',
          'opts', (select jsonb_agg(jsonb_build_object('label', o->>'label', 'value', o->>'value')) from jsonb_array_elements(p.config->'options') o)),
        'impact', jsonb_build_object('title', i.config->>'title'),
        'interest', jsonb_build_object('title', n2.config->>'title',
          'yes', n2.config->'options'->0->>'label', 'yes_v', n2.config->'options'->0->>'value',
          'soon', n2.config->'options'->1->>'label', 'soon_v', n2.config->'options'->1->>'value'))
      from public.flow_steps g, public.flow_steps p, public.flow_steps i, public.flow_steps n2
      where g.flow_id = v_id and g.config->>'key' = 'objetivo' and p.flow_id = v_id and p.config->>'key' = 'sinais'
        and i.flow_id = v_id and i.config->>'key' = 'impacto' and n2.flow_id = v_id and n2.config->>'key' = 'interesse');
  end loop;

  -- ------------------------------------- leads que marcaram consulta
  -- Pacientes novas das primeiras consultas: boa parte chegou pelo funil
  -- minutos ou horas antes de marcar (indicação não passa pelo funil).
  for q in
    select a.id, a.created_at as booked_at, a.patient_id, p.name, p.phone, p.source, p.created_at as p_created,
           p.lead_session_id as p_lead, e.fi::int as fi
    from public.schedule_appointments a
    join public.schedule_patients p on p.id = a.patient_id
    join unnest(v_proc) with ordinality e(proc, fi) on e.proc = a.procedure_name
    where a.organization_id = v_org and a.notes = 'demo-endo' and not a.is_return and a.status <> 'cancelled'
      and p.created_at >= a.created_at - interval '1 minute'
      and a.created_at >= (v_from + 1)::timestamp at time zone 'America/Sao_Paulo'
      and a.created_at < (v_to + 1)::timestamp at time zone 'America/Sao_Paulo'
    order by e.fi, a.created_at
  loop
    if q.fi <> v_cur then
      v_cur := q.fi;
      select array_agg(id::text order by position) into v_st from public.flow_steps where flow_id = v_flow[v_cur];
    end if;
    continue when random() >= case q.source when 'Indicação' then 0 when 'WhatsApp' then 0.3 else 0.75 end;
    v_at := q.booked_at - make_interval(mins => 15 + floor(random() * 1800)::int);
    v_src := case q.source when 'Instagram' then 'instagram' when 'Facebook' then 'facebook' when 'Google' then 'google' end;
    v_camp := case v_src when 'instagram' then 'reels-' || f_code[q.fi] when 'facebook' then 'meta-ads-' || f_code[q.fi] when 'google' then 'google-' || f_code[q.fi] end;
    v_sid := md5(random()::text || q.id::text);
    select * into v from cliva_demo.visit(v_org, v_flow[q.fi], v_sid, v_at - interval '4 minutes', v_src, v_camp, v_st, v_int[q.fi],
      1, f_cont[(q.fi - 1) * 6 + 1 : (q.fi - 1) * 6 + 6], 0, 0, 1, 1, true);
    v_lead := cliva_demo.new_lead(v_org, v_flow[q.fi], v_proc[q.fi], v_entry[q.fi], v_q[q.fi], v_sid, v.o_done,
      q.name, q.phone, v_src, v_camp, v.o_wa, v.o_yes, q.booked_at, v_now);
    update public.schedule_appointments set lead_session_id = v_lead, flow_id = v_flow[q.fi] where id = q.id;
    if q.p_lead is null and q.p_created >= v.o_done then
      update public.schedule_patients set lead_session_id = v_lead where id = q.patient_id;
    end if;
    n_vis := n_vis + 1; n_lead := n_lead + 1; n_book := n_book + 1;
  end loop;

  -- ------------------------------- visitas do dia a dia (24 h por dia)
  for fi in 1..4 loop
    select array_agg(id::text order by position) into v_st from public.flow_steps where flow_id = v_flow[fi];
    d := v_from;
    while d <= v_to loop
      dow := extract(isodow from d)::int;
      n := round(f_base[fi] * w_dow[dow] * (0.85 + 0.45 * (d - v_from)::float8 / (v_to - v_from))
                 * case when d = any(v_hol) then 0.55 else 1 end * (0.8 + 0.4 * random()))::int;
      for k in 1..n loop
        r := random() * v_hsum; h := 0;
        while h < 23 and r > v_hw[h + 1] loop r := r - v_hw[h + 1]; h := h + 1; end loop;
        v_ts := (d + make_interval(hours => h, mins => floor(random() * 60)::int, secs => floor(random() * 60)::int)) at time zone 'America/Sao_Paulo';
        r := random();
        v_src := case when r < f_src[(fi - 1) * 3 + 1] then 'instagram' when r < f_src[(fi - 1) * 3 + 2] then 'facebook'
                      when r < f_src[(fi - 1) * 3 + 3] then 'google' end;
        v_camp := case v_src when 'instagram' then 'reels-' || f_code[fi] when 'facebook' then 'meta-ads-' || f_code[fi] when 'google' then 'google-' || f_code[fi] end;
        v_sid := md5(random()::text || fi::text || d::text || k::text);
        select * into v from cliva_demo.visit(v_org, v_flow[fi], v_sid, v_ts, v_src, v_camp, v_st, v_int[fi],
          f_start[fi], f_cont[(fi - 1) * 6 + 1 : (fi - 1) * 6 + 6], f_no[fi], f_soon[fi], f_form[fi], f_wa[fi], false);
        n_vis := n_vis + 1;
        if v.o_done is not null then
          perform cliva_demo.new_lead(v_org, v_flow[fi], v_proc[fi], v_entry[fi], v_q[fi], v_sid, v.o_done,
            v_first[1 + floor(random() * array_length(v_first, 1))::int] || ' ' || v_last[1 + floor(random() * array_length(v_last, 1))::int],
            '55619' || lpad((80000000 + floor(random() * 9999999))::bigint::text, 8, '0'),
            v_src, v_camp, v.o_wa, v.o_yes, null, v_now);
          n_lead := n_lead + 1;
        end if;
      end loop;
      d := d + 1;
    end loop;
  end loop;

  -- ------------------------------------------------- o futuro vai para a fila
  -- Tudo com hora depois de agora sai do painel e volta na hora certa.
  -- Uma linha nunca entra antes daquilo de que depende (lead > paciente > horário > oferta).
  insert into cliva_demo.leads
  select l.*, l.created_at, 0 from public.lead_sessions l
  where l.organization_id = v_org and l.flow_id = any(v_flow) and l.created_at > v_now;

  insert into cliva_demo.answers
  select a.*, greatest(a.created_at, l.drip_at), 0
  from public.lead_answers a join cliva_demo.leads l on l.id = a.lead_session_id;

  insert into cliva_demo.events
  select e.*, greatest(e.created_at, coalesce(l.drip_at, e.created_at)), 0
  from public.events e left join cliva_demo.leads l on l.id = e.lead_session_id
  where e.organization_id = v_org and e.flow_id = any(v_flow) and (e.created_at > v_now or l.id is not null);

  insert into cliva_demo.patients
  select p.*, greatest(p.created_at, coalesce(l.drip_at, p.created_at)), 0
  from public.schedule_patients p left join cliva_demo.leads l on l.id = p.lead_session_id
  where p.organization_id = v_org and p.notes = 'demo-endo' and (p.created_at > v_now or l.id is not null);

  insert into cliva_demo.appts
  select a.*, greatest(a.created_at, coalesce(p.drip_at, a.created_at), coalesce(l.drip_at, a.created_at)), 0
  from public.schedule_appointments a
  left join cliva_demo.patients p on p.id = a.patient_id
  left join cliva_demo.leads l on l.id = a.lead_session_id
  where a.organization_id = v_org and a.notes = 'demo-endo' and (a.created_at > v_now or p.id is not null or l.id is not null);

  insert into cliva_demo.offers
  select o.*, greatest(o.offered_at, coalesce(a.drip_at, o.offered_at), coalesce(p.drip_at, o.offered_at)), 0
  from public.sales_offers o
  left join cliva_demo.appts a on a.id = o.appointment_id
  left join cliva_demo.patients p on p.id = o.patient_id
  where o.organization_id = v_org and (o.offered_at > v_now or a.id is not null or p.id is not null)
    and o.patient_id in (select id from public.schedule_patients where organization_id = v_org and notes = 'demo-endo');

  insert into cliva_demo.followups
  select f.*, greatest(f.sent_at, coalesce(p.drip_at, f.sent_at)), 0
  from public.sales_followups f left join cliva_demo.patients p on p.id = f.patient_id
  where f.organization_id = v_org and (f.sent_at > v_now or p.id is not null)
    and f.patient_id in (select id from public.schedule_patients where organization_id = v_org and notes = 'demo-endo');

  insert into cliva_demo.members
  select m.*, greatest((m.started_at + time '09:00') at time zone 'America/Sao_Paulo', coalesce(p.drip_at, v_now)), 0
  from public.sales_plan_members m left join cliva_demo.patients p on p.id = m.patient_id
  where m.organization_id = v_org and ((m.started_at + time '09:00') at time zone 'America/Sao_Paulo' > v_now or p.id is not null)
    and m.patient_id in (select id from public.schedule_patients where organization_id = v_org and notes = 'demo-endo');

  delete from public.events e using cliva_demo.events x where e.id = x.id;
  delete from public.lead_answers a using cliva_demo.answers x where a.id = x.id;
  delete from public.sales_offers o using cliva_demo.offers x where o.id = x.id;
  delete from public.sales_followups f using cliva_demo.followups x where f.id = x.id;
  delete from public.sales_plan_members m using cliva_demo.members x where m.id = x.id;
  delete from public.schedule_appointments a using cliva_demo.appts x where a.id = x.id;
  delete from public.schedule_patients p using cliva_demo.patients x where p.id = x.id;
  delete from public.lead_sessions l using cliva_demo.leads x where l.id = x.id;

  -- agenda em dia com o relógio
  perform cliva_demo.tick(v_now);

  raise notice 'Ao vivo ligado: % visitas, % leads (% marcaram consulta). Na fila: % leads, % horários, % pacientes.',
    n_vis, n_lead, n_book, (select count(*) from cliva_demo.leads), (select count(*) from cliva_demo.appts), (select count(*) from cliva_demo.patients);
end $$;

-- -------------------------------------------------------- plano Elite
-- Cortesia só se a conta não tiver assinatura paga (não mexe em cobrança real).
do $$
begin
  insert into public.org_billing (organization_id, plan, status, manual, admin_note)
  select org, 'elite', 'comp', true, 'Demonstração ao vivo (clínica de endocrinologia)' from cliva_demo.cfg
  on conflict (organization_id) do update
    set plan = 'elite', status = 'comp', manual = true,
        admin_note = coalesce(nullif(public.org_billing.admin_note, ''), excluded.admin_note), updated_at = now()
    where public.org_billing.stripe_subscription_id is null;
end $$;

commit;

-- ------------------------------------------------- relógio (a cada minuto)
-- Fora da transação: se o pg_cron não estiver disponível, o resto já ficou salvo.
do $$
begin
  begin
    create extension if not exists pg_cron with schema pg_catalog;
  exception when others then
    raise notice 'pg_cron indisponível (%). Ative em Database > Extensions > pg_cron e rode só este bloco de novo.', sqlerrm;
    return;
  end;
  perform cron.schedule('cliva-demo-ao-vivo', '* * * * *', 'select cliva_demo.tick()');
  raise notice 'Relógio ligado: a cada minuto o que chegou a hora entra no painel.';
end $$;

-- Resumo
with org as (
  select o.id from public.organizations o
  join public.organization_members m on m.organization_id = o.id and m.role = 'owner'
  join auth.users u on u.id = m.user_id
  where lower(u.email) = 'clivasuporte@gmail.com'
  order by o.created_at limit 1
), demo as (
  select f.id from public.flows f, org
  where f.organization_id = org.id and f.slug in ('emagrecimento-metabolismo', 'protese-mamaria', 'pele-rejuvenescimento', 'vasinhos-varizes')
)
select 'funis da demonstração' as item, (select count(*) from demo)::text as total
union all
select 'leads no painel', (select count(*) from public.lead_sessions where flow_id in (select id from demo))::text
union all
select 'consultas ligadas aos funis', (select count(*) from public.schedule_appointments where flow_id in (select id from demo))::text
union all
select 'ao vivo', case when to_regclass('cliva_demo.cfg') is null then 'desligado' else 'ligado' end
union all
select 'relógio (pg_cron)', case when exists (select 1 from pg_extension where extname = 'pg_cron') then 'ligado' else 'desligado: ative o pg_cron' end;
