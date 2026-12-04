-- ============================================================================
-- Cliva — DEMONSTRAÇÃO: clínica médica de endocrinologia (dados FICTÍCIOS)
-- Conta: clivasuporte@gmail.com. Rodar no SQL Editor do Supabase.
-- Requer as migrations até a 0022. Remover tudo: demo_clinica_endocrino_remove.sql
-- ============================================================================
--
-- Cria, só na clínica dessa conta:
--   - 4 médicos: endocrinologia (dono), cirurgia plástica (prótese mamária),
--     dermatologia e angiologia (vasinhos e varizes);
--   - equipe de vendas: 2 secretárias com comissão e a IA do WhatsApp;
--   - 5 funis do ecossistema (1 por médico + atendimento geral da IA),
--     plano de acompanhamento mensal e meta de R$ 500 mil/mês em abril/2027;
--   - agenda cheia de 1º/jul/2026 a 31/mai/2027: seg-sex 8h-12h e 13h-18h,
--     sáb 8h-12h, sem domingos e sem feriados;
--   - pacientes, ofertas (quem ofereceu e se aceitou), motivos do não,
--     follow-ups (a IA faz a maior parte) e assinantes do plano.
-- O que acontece depois de hoje (consultas, ofertas e envios futuros) já fica
-- gravado com data futura e vai aparecendo no painel conforme os dias passam.
-- Marcadores para remoção: agendamentos e pacientes com notas "demo-endo".
-- Telefones são inventados: não envie mensagens para eles.

do $$
declare
  v_email   text := 'clivasuporte@gmail.com';
  v_org     uuid;
  v_start   date := date '2026-07-01';
  v_sim     date := date '2026-03-02'; -- a simulação começa antes; o que é anterior a julho é apagado no fim
  v_end     date := date '2027-05-31';
  v_now     timestamptz := now();
  v_holidays date[] := array[date '2026-09-07', date '2026-10-12', date '2026-11-02', date '2026-11-20',
                             date '2026-11-30', date '2026-12-25', date '2027-01-01', date '2027-02-08',
                             date '2027-02-09', date '2027-03-26', date '2027-04-21', date '2027-05-01',
                             date '2027-05-27'];
  v_first text[] := array['Ana','Beatriz','Camila','Daniela','Eduarda','Fernanda','Gabriela','Helena','Isabela','Juliana',
    'Larissa','Letícia','Mariana','Natália','Patrícia','Rafaela','Sabrina','Tatiana','Vanessa','Yasmin','Aline','Bruna',
    'Carolina','Débora','Elaine','Flávia','Giovanna','Heloísa','Ingrid','Jéssica','Karina','Lívia','Luana','Manuela',
    'Nicole','Paula','Priscila','Renata','Sara','Thaís','Valéria','Vitória','Amanda','Bianca','Cláudia','Denise','Érica',
    'Fabiana','Graziela','Laura','Lorena','Marcela','Michele','Raquel','Simone','Talita','Adriana','Cristiane','Silvia',
    'Rafael','Lucas','Bruno','Thiago','Gustavo','Felipe','Diego','André','Marcelo','Rodrigo','Eduardo','Leonardo',
    'Ricardo','Fábio','Paulo','Carlos','Roberto','Sérgio','Daniel','Vinícius'];
  v_last text[] := array['Silva','Santos','Oliveira','Souza','Lima','Pereira','Costa','Rodrigues','Almeida','Nascimento',
    'Carvalho','Araújo','Ribeiro','Gomes','Martins','Rocha','Barbosa','Melo','Cardoso','Teixeira','Moreira','Correia',
    'Mendes','Freitas','Vieira','Monteiro','Campos','Moura','Castro','Pinto','Farias','Cavalcanti','Duarte','Nogueira',
    'Peixoto','Rezende','Fontes','Siqueira','Bastos','Leal','Batista','Queiroz','Macedo','Brandão','Sales','Prado'];

  -- Funis: 1 EMA endócrino · 2 PRO plástica · 3 DER dermato · 4 VAS vascular · 5 GER geral (IA)
  f_name text[] := array['Funil Emagrecimento e Metabolismo', 'Funil Prótese Mamária', 'Funil Pele e Rejuvenescimento',
                         'Funil Vasinhos e Varizes', 'Atendimento Geral · Secretária IA'];
  f_code text[] := array['EMA', 'PRO', 'DER', 'VAS', 'GER'];
  f_color text[] := array['#0d9488', '#e11d48', '#7c3aed', '#0284c7', '#d97706'];
  f_retdays int[] := array[45, 90, 60, 60, 120];
  f_pro int[] := array[1, 2, 3, 4, 1]; -- quem atende (o geral é feito pelo endocrinologista)
  -- etapas: entrada, upsell, downsell 1, downsell 2
  s_proc text[] := array[
    ['Consulta endocrinológica', 'Protocolo de emagrecimento 6 meses', 'Protocolo de emagrecimento 3 meses', 'Bioimpedância + plano alimentar'],
    ['Consulta cirurgia plástica', 'Prótese mamária + mastopexia', 'Prótese mamária de silicone', 'Ultraformer (lifting sem cirurgia)'],
    ['Consulta dermatológica', 'Full face (toxina + preenchimento + bioestimulador)', 'Toxina botulínica', 'Peeling químico'],
    ['Consulta vascular + Doppler', 'Endolaser de varizes', 'Laser de vasinhos (4 sessões)', 'Escleroterapia (secagem de vasinhos)'],
    ['Check-up express (bioimpedância + avaliação)', 'Check-up metabólico completo', 'Check-up essencial', 'Bioimpedância avulsa']];
  s_price numeric[] := array[[600, 9800, 5400, 520], [450, 32000, 22000, 3800], [350, 7800, 1900, 650], [380, 12500, 3200, 550], [350, 2900, 1490, 190]];
  s_cost numeric[]  := array[[60, 3100, 1700, 70], [40, 14000, 9500, 900], [40, 2600, 520, 120], [70, 4800, 700, 90], [50, 950, 420, 25]];
  s_min int[]       := array[[60, 375, 195, 30], [90, 540, 480, 60], [40, 140, 60, 120], [60, 330, 240, 120], [40, 90, 45, 20]]; -- pacote: soma das sessões
  s_dur int[]       := array[[60, 45, 45, 30], [90, 300, 240, 60], [40, 60, 40, 40], [60, 180, 60, 40], [40, 60, 45, 20]];   -- duração na agenda
  s_p float8[]      := array[[0, 0.04, 0.08, 0.20], [0, 0.010, 0.020, 0.065], [0, 0.024, 0.056, 0.10], [0, 0.016, 0.036, 0.072], [0, 0.064, 0.08, 0.20]];
  s_dmin int[]      := array[[0, 5, 5, 3], [0, 20, 20, 7], [0, 7, 3, 3], [0, 15, 7, 5], [0, 7, 7, 3]];
  s_dmax int[]      := array[[0, 14, 14, 10], [0, 45, 45, 20], [0, 21, 14, 14], [0, 30, 14, 14], [0, 21, 21, 10]];
  -- sessões depois da execução (retornos e sessões do pacote, sem cobrança nova)
  s_sproc text[] := array[
    ['', 'Sessão do protocolo de emagrecimento', 'Sessão do protocolo de emagrecimento', ''],
    ['', 'Retorno pós-operatório', 'Retorno pós-operatório', ''],
    ['', 'Sessão de bioestimulador', 'Retorno dermatológico', 'Sessão de peeling'],
    ['', 'Retorno vascular (Doppler de controle)', 'Sessão de laser de vasinhos', 'Sessão de escleroterapia'],
    ['', 'Retorno endocrinológico', '', '']];
  s_sn int[]   := array[[0, 11, 5, 0], [0, 8, 8, 0], [0, 2, 1, 2], [0, 3, 3, 2], [0, 1, 0, 0]];
  s_sint int[] := array[[0, 15, 15, 0], [0, 7, 7, 0], [0, 30, 15, 21], [0, 10, 21, 14], [0, 20, 0, 0]];
  s_sdur int[] := array[[0, 30, 30, 0], [0, 30, 30, 0], [0, 40, 20, 40], [0, 50, 60, 40], [0, 30, 0, 0]];
  -- retorno da consulta (sem cobrança); r_c = chance de marcar mais um depois de cada retorno
  r_proc text[] := array['Retorno endocrinológico', 'Retorno cirurgia plástica', 'Retorno dermatológico', 'Retorno vascular (Doppler de controle)', 'Retorno endocrinológico'];
  r_p float8[]  := array[0.85, 0.65, 0.85, 0.75, 0.40];
  r_c float8[]  := array[0.50, 0.35, 0.75, 0.70, 0.30];
  r_min int[]   := array[30, 10, 25, 25, 30];
  r_max int[]   := array[50, 25, 35, 40, 60];
  r_dur int[]   := array[30, 30, 20, 50, 30];
  -- ponte para outro funil
  b_to int[]   := array[3, 3, 2, 3, 1];
  b_p float8[] := array[0.06, 0.08, 0.05, 0.06, 0.18];
  -- origem e motivo do não (sorteio uniforme; repetição = peso)
  o_src text[] := array[
    ['Instagram','Instagram','Instagram','Instagram','Google','Google','Indicação','Indicação','Facebook','Site'],
    ['Instagram','Instagram','Instagram','Instagram','Instagram','Indicação','Indicação','Google','Google','Facebook'],
    ['Instagram','Instagram','Instagram','Instagram','Google','Google','Indicação','Indicação','Facebook','Facebook'],
    ['Google','Google','Google','Google','Facebook','Facebook','Facebook','Instagram','Instagram','Indicação'],
    ['Instagram','Instagram','Instagram','Facebook','Facebook','Facebook','Google','Google','WhatsApp','WhatsApp']];
  o_why text[] := array[
    ['Preço','Preço','Preço','Vai pensar','Vai pensar','Tempo','Tempo','Família ou parceiro','Já faz em outro lugar','Medo ou dor'],
    ['Preço','Preço','Preço','Medo ou dor','Medo ou dor','Medo ou dor','Família ou parceiro','Família ou parceiro','Vai pensar','Vai pensar'],
    ['Vai pensar','Vai pensar','Vai pensar','Preço','Preço','Medo ou dor','Medo ou dor','Já faz em outro lugar','Já faz em outro lugar','Tempo'],
    ['Medo ou dor','Medo ou dor','Medo ou dor','Preço','Preço','Preço','Tempo','Tempo','Vai pensar','Vai pensar'],
    ['Vai pensar','Vai pensar','Vai pensar','Tempo','Tempo','Tempo','Preço','Preço','Já faz em outro lugar','Outro']];
  k_name text[] := array['entry', 'up', 'ds1', 'ds2'];

  v_pro uuid[] := '{}';  -- 1 endócrino · 2 plástica · 3 dermato · 4 vascular
  v_fid uuid[] := '{}';  -- funis 1..5
  v_sid uuid[] := '{}';  -- 1 Fernanda · 2 Priscila · 3 IA
  v_sf float8[] := array[1.25, 0.70, 1.10]; -- jeito de vender de cada uma (multiplica o aceite)
  -- aceite por acúmulo (a venda sai quando a chance somada passa de 1): meses sem saltos bruscos
  v_err float8[] := array_fill(0::float8, array[5, 4]);
  v_rerr float8[] := array_fill(0::float8, array[5]);

  d date; dow int; frac float8; g float8;
  i int; blk int; b0 int; b1 int; t int; rem int; k int; j int; kk int;
  q record; v_has boolean;
  v_kind text; v_fi int; v_step int; v_pid uuid; v_pname text; v_proc text; v_dur int; v_isret boolean;
  v_bk int; v_bk_at timestamptz; v_src text; v_appt uuid;
  v_s timestamptz; v_e timestamptz; v_status text; v_cancel boolean;
  v_sel int; v_mult float8; v_acc boolean; v_won int; v_why text; v_at timestamptz; v_fu int; r float8;
  v_fj int; n_appt int := 0; n_pat int := 0;
begin
  perform setseed(0.31); -- semente fixa: o mesmo resultado em qualquer banco (calibrada para a curva de faturamento)
  for i in 1..5 loop
    v_rerr[i] := random();
    for k in 1..4 loop v_err[i][k] := random(); end loop;
  end loop;

  if to_regclass('public.sales_team') is null then
    raise exception 'Rode APLICAR_0022.sql antes (equipe de vendas e meta).';
  end if;

  select o.id into v_org
  from public.organizations o
  join public.organization_members m on m.organization_id = o.id and m.role = 'owner'
  join auth.users u on u.id = m.user_id
  where lower(u.email) = lower(v_email)
  order by o.created_at
  limit 1;
  if v_org is null then raise exception 'Conta % não encontrada (ou sem clínica).', v_email; end if;

  if exists (select 1 from public.schedule_appointments where organization_id = v_org and notes = 'demo-endo' limit 1)
     or exists (select 1 from public.sales_funnels where organization_id = v_org and name = any(f_name)) then
    raise exception 'A demonstração já existe nesta clínica. Rode demo_clinica_endocrino_remove.sql antes de recriar.';
  end if;

  -- ------------------------------------------------------------ médicos
  insert into public.schedule_professionals (organization_id, name, initials, avatar_color) values
    (v_org, 'Dr. Rafael · Endócrino', 'RM', 'bg-teal-100 text-teal-700'),
    (v_org, 'Dra. Helena · Plástica', 'HD', 'bg-rose-100 text-rose-700'),
    (v_org, 'Dra. Camila · Dermato', 'CR', 'bg-violet-100 text-violet-700'),
    (v_org, 'Dr. André · Vascular', 'AS', 'bg-sky-100 text-sky-700')
  on conflict do nothing;
  foreach v_proc in array array['Dr. Rafael · Endócrino', 'Dra. Helena · Plástica', 'Dra. Camila · Dermato', 'Dr. André · Vascular'] loop
    select id into v_pid from public.schedule_professionals where organization_id = v_org and lower(name) = lower(v_proc) and active limit 1;
    v_pro := v_pro || v_pid;
  end loop;

  -- ------------------------------------------------------ procedimentos
  insert into public.schedule_procedures (organization_id, name, color, price_cents, duration_min)
  select v_org, s_proc[fi][kx], f_color[fi], (s_price[fi][kx] * 100)::int, s_dur[fi][kx]
  from generate_series(1, 5) fi, generate_series(1, 4) kx
  on conflict (organization_id, lower(name)) do update set price_cents = excluded.price_cents, color = excluded.color, duration_min = excluded.duration_min;
  insert into public.schedule_procedures (organization_id, name, color, price_cents, duration_min) values
    (v_org, 'Retorno endocrinológico', '#5eead4', 0, 30),
    (v_org, 'Sessão do protocolo de emagrecimento', '#5eead4', 0, 30),
    (v_org, 'Retorno cirurgia plástica', '#fda4af', 0, 30),
    (v_org, 'Retorno pós-operatório', '#fda4af', 0, 30),
    (v_org, 'Retorno dermatológico', '#c4b5fd', 0, 20),
    (v_org, 'Sessão de bioestimulador', '#c4b5fd', 0, 40),
    (v_org, 'Sessão de peeling', '#c4b5fd', 0, 40),
    (v_org, 'Retorno vascular (Doppler de controle)', '#7dd3fc', 0, 50),
    (v_org, 'Sessão de laser de vasinhos', '#7dd3fc', 0, 60),
    (v_org, 'Sessão de escleroterapia', '#7dd3fc', 0, 40)
  on conflict (organization_id, lower(name)) do update set price_cents = 0, color = excluded.color, duration_min = excluded.duration_min;

  -- --------------------------------------------------- equipe de vendas
  insert into public.sales_team (organization_id, name, kind, role, commission_pct, monthly_cost, color, position) values
    (v_org, 'Fernanda Lopes', 'human', 'Secretária', 3, 2800, '#0ea5e9', 0) returning id into v_pid;
  v_sid := v_sid || v_pid;
  insert into public.sales_team (organization_id, name, kind, role, commission_pct, monthly_cost, color, position) values
    (v_org, 'Priscila Rocha', 'human', 'Secretária', 3, 2800, '#f59e0b', 1) returning id into v_pid;
  v_sid := v_sid || v_pid;
  insert into public.sales_team (organization_id, name, kind, role, commission_pct, monthly_cost, color, position) values
    (v_org, 'Lia · IA do WhatsApp', 'ai', 'Secretária IA no WhatsApp, 24h', 0, 1497, '#7c3aed', 2) returning id into v_pid;
  v_sid := v_sid || v_pid;

  -- ------------------------------------------------------------- funis
  update public.sales_funnels set position = least(1000, position + 10) where organization_id = v_org; -- os da conta vão para o fim do quadro
  for i in 1..5 loop
    insert into public.sales_funnels (organization_id, name, code, color, return_days, position, professional_id)
    values (v_org, f_name[i], f_code[i], f_color[i], f_retdays[i], i - 1, case when i = 5 then null else v_pro[f_pro[i]] end)
    returning id into v_pid;
    v_fid := v_fid || v_pid;
    insert into public.sales_funnel_steps (organization_id, funnel_id, kind, procedure_name, price, cost, minutes)
    select v_org, v_pid, k_name[kx], s_proc[i][kx], s_price[i][kx], s_cost[i][kx], s_min[i][kx] from generate_series(1, 4) kx;
  end loop;
  for i in 1..5 loop
    update public.sales_funnels set bridge_to = v_fid[b_to[i]] where id = v_fid[i];
  end loop;

  insert into public.sales_plan (organization_id, name, price, cost, minutes, enabled)
  values (v_org, 'Acompanhamento Mensal', 349, 60, 30, true)
  on conflict (organization_id) do update set name = excluded.name, price = excluded.price, cost = excluded.cost, minutes = excluded.minutes, enabled = true;

  insert into public.sales_goals (organization_id, monthly_target, target_month)
  values (v_org, 500000, date '2027-04-01')
  on conflict (organization_id) do update set monthly_target = excluded.monthly_target, target_month = excluded.target_month;

  -- -------------------------------------------------- fila de horários
  -- Cada consulta gera o que vem depois (execução do que comprou, sessões,
  -- retornos, ponte para outro médico). A agenda é preenchida dia a dia:
  -- primeiro o que já está marcado, depois pacientes novas nos horários livres.
  create temp table _q (
    id bigserial primary key, pro int, due date, kind text, fi int, step int,
    pid uuid, pname text, proc text, dur int, isret boolean, bk int, bk_at timestamptz
  ) on commit drop;
  create index on _q (pro, due, id);
  create temp table _pf (pid uuid, fi int, primary key (pid, fi)) on commit drop; -- funis de cada paciente
  create temp table _plan (pid uuid primary key) on commit drop;

  d := v_sim;
  while d <= v_end loop
    dow := extract(isodow from d)::int;
    if dow <> 7 and not (d = any(v_holidays)) then
      frac := greatest(0, (d - v_start)::float8 / (v_end - v_start));
      g := 0.82 + 0.68 * frac; -- a clínica vende melhor a cada mês (IA no WhatsApp desde julho)
      for i in 1..4 loop
        for blk in 1..(case when dow = 6 then 1 else 2 end) loop
          b0 := case blk when 1 then 480 else 780 end;   -- 8h · 13h
          b1 := case blk when 1 then 720 else 1080 end;  -- 12h · 18h
          t := b0;
          loop
            rem := b1 - t;
            exit when rem < 20;
            v_has := false;
            select * into q from _q where pro = i and due <= d and dur <= rem order by due, id limit 1;
            if found then
              delete from _q where id = q.id; v_has := true;
            elsif d < date '2026-12-01' and r_dur[i] <= rem and random() < 0.30 * least(1, 1 - (d - v_start) / 153.0) then
              -- até dezembro: pacientes de antes de julho voltando para retorno (a base nova cresce mês a mês)
              v_fi := i;
              v_pid := gen_random_uuid();
              v_pname := v_first[1 + floor(random() * array_length(v_first, 1))::int] || ' ' ||
                         v_last[1 + floor(random() * array_length(v_last, 1))::int] || ' ' ||
                         v_last[1 + floor(random() * array_length(v_last, 1))::int];
              v_src := o_src[v_fi][1 + floor(random() * 10)::int];
              insert into public.schedule_patients (id, organization_id, name, phone, notes, source, birth_date, gender, created_at)
              values (v_pid, v_org, v_pname, '55619' || lpad((80000000 + floor(random() * 9999999))::bigint::text, 8, '0'), 'demo-endo', v_src,
                      date '1960-01-01' + floor(random() * 15000)::int,
                      case when v_pname ~ '^(Rafael|Lucas|Bruno|Thiago|Gustavo|Felipe|Diego|André|Marcelo|Rodrigo|Eduardo|Leonardo|Ricardo|Fábio|Paulo|Carlos|Roberto|Sérgio|Daniel|Vinícius) ' then 'M' else 'F' end,
                      timestamptz '2026-01-05 10:00-03' + make_interval(days => floor(random() * 170)::int));
              n_pat := n_pat + 1;
              select pro, due, 'return' as kind, v_fi as fi, 1 as step, v_pid as pid, v_pname as pname, r_proc[v_fi] as proc, r_dur[v_fi] as dur,
                     true as isret, case when random() < 0.6 then 1 else 2 end as bk, (d - 20)::timestamp at time zone 'America/Sao_Paulo' as bk_at
                into q from (select i as pro, d as due) z;
              v_has := true;
            end if;
            if not v_has then
              v_fi := case when i = 1 then (case when random() < 0.42 then 5 else 1 end) else i end;
              if s_dur[v_fi][1] > rem then
                select * into q from _q where pro = i and due <= d + 21 and dur <= rem order by due, id limit 1;
                if found then delete from _q where id = q.id; v_has := true; else exit; end if;
              end if;
            end if;

            if v_has then
              v_kind := q.kind; v_fi := q.fi; v_step := q.step; v_pid := q.pid; v_pname := q.pname;
              v_proc := q.proc; v_dur := q.dur; v_isret := q.isret; v_bk := q.bk; v_bk_at := q.bk_at;
              -- execução de venda feita antes de julho: a venda não fica registrada, então entra como sessão
              if v_kind = 'exec' and v_bk_at < v_start::timestamp at time zone 'America/Sao_Paulo' then v_isret := true; end if;
              select source into v_src from public.schedule_patients where id = v_pid;
            else
              -- paciente nova
              v_kind := 'entry'; v_step := 1; v_proc := s_proc[v_fi][1]; v_dur := s_dur[v_fi][1]; v_isret := false;
              r := random();
              v_bk := case when v_fi = 5 then (case when r < 0.85 then 3 when r < 0.93 then 1 else 2 end)
                           else (case when r < 0.56 then 3 when r < 0.80 then 1 when r < 0.95 then 2 else 0 end) end;
              v_src := case when v_bk = 3 and random() < 0.15 then 'WhatsApp' else o_src[v_fi][1 + floor(random() * 10)::int] end;
              v_bk_at := ((d + make_interval(mins => t)) at time zone 'America/Sao_Paulo')
                         - make_interval(days => 1 + floor(random() * 12)::int, hours => floor(random() * 10)::int);
              v_pid := gen_random_uuid();
              v_pname := v_first[1 + floor(random() * array_length(v_first, 1))::int] || ' ' ||
                         v_last[1 + floor(random() * array_length(v_last, 1))::int] || ' ' ||
                         v_last[1 + floor(random() * array_length(v_last, 1))::int];
              insert into public.schedule_patients (id, organization_id, name, phone, notes, source, birth_date, gender, created_at)
              values (v_pid, v_org, v_pname, '55619' || lpad((80000000 + floor(random() * 9999999))::bigint::text, 8, '0'), 'demo-endo', v_src,
                      date '1960-01-01' + floor(random() * 15000)::int,
                      case when v_pname ~ '^(Rafael|Lucas|Bruno|Thiago|Gustavo|Felipe|Diego|André|Marcelo|Rodrigo|Eduardo|Leonardo|Ricardo|Fábio|Paulo|Carlos|Roberto|Sérgio|Daniel|Vinícius) ' then 'M' else 'F' end,
                      v_bk_at);
              n_pat := n_pat + 1;
            end if;

            -- horário
            v_s := (d + make_interval(mins => t)) at time zone 'America/Sao_Paulo';
            v_e := v_s + make_interval(mins => v_dur);
            v_cancel := v_e <= v_now and v_kind in ('entry', 'return') and random() < 0.03;
            v_status := case
              when v_cancel then 'cancelled'
              when v_e <= v_now then 'done'
              when v_s <= v_now then 'in_progress'
              when v_s <= v_now + interval '2 days' then case when random() < 0.85 then 'confirmed' else 'registered' end
              else case when random() < 0.45 then 'confirmed' else 'registered' end end;
            v_appt := gen_random_uuid();
            insert into public.schedule_appointments
              (id, organization_id, professional_id, patient_id, patient_name, procedure_name, starts_at, ends_at, status, is_return, notes,
               source, booked_by, created_at)
            values (v_appt, v_org, v_pro[i], v_pid, v_pname, v_proc, v_s, v_e, v_status, v_isret, 'demo-endo',
                    case when v_bk = 0 then 'funnel' else 'manual' end, case when v_bk > 0 then v_sid[v_bk] end, least(v_bk_at, v_s - interval '1 hour'));
            n_appt := n_appt + 1;
            t := t + v_dur;

            if v_cancel then
              -- a IA chama quem faltou e remarca metade
              if v_e < v_now - interval '1 day' then
                insert into public.sales_followups (organization_id, patient_id, patient_name, rule, sent_at, seller_id)
                values (v_org, v_pid, v_pname, 'falta', v_e + interval '20 hours', v_sid[3]);
              end if;
              if random() < 0.5 then
                insert into _q (pro, due, kind, fi, step, pid, pname, proc, dur, isret, bk, bk_at)
                values (i, d + 3 + floor(random() * 10)::int, v_kind, v_fi, v_step, v_pid, v_pname, v_proc, v_dur, v_isret, 3, v_e + interval '20 hours');
              end if;
              continue;
            end if;

            if v_kind = 'entry' then
              insert into _pf values (v_pid, v_fi) on conflict do nothing;
              -- ofertas: na recepção (secretárias) ou, no funil geral, pela IA no WhatsApp
              v_sel := case when v_fi = 5 then 3 when random() < 0.55 then 1 else 2 end;
              v_mult := g * v_sf[v_sel];
              v_won := 0;
              for k in 2..4 loop
                v_err[v_fi][k] := v_err[v_fi][k] + s_p[v_fi][k] * v_mult * (0.85 + 0.3 * random());
                v_acc := v_err[v_fi][k] >= 1;
                if v_acc then v_err[v_fi][k] := v_err[v_fi][k] - 1; end if;
                v_why := case when not v_acc and k = 4 then o_why[v_fi][1 + floor(random() * 10)::int] end;
                insert into public.sales_offers (organization_id, funnel_id, step_kind, appointment_id, patient_id, patient_name, accepted,
                  price, cost, minutes, reason, via, offered_at, seller_id)
                values (v_org, v_fid[v_fi], k_name[k], v_appt, v_pid, v_pname, v_acc, s_price[v_fi][k], s_cost[v_fi][k], s_min[v_fi][k], v_why,
                  case when v_sel = 3 then 'followup' else 'agenda' end,
                  v_e + case when v_sel = 3 then interval '2 hours' else interval '5 minutes' end + make_interval(mins => k), v_sid[v_sel]);
                if v_acc then v_won := k; exit; end if;
              end loop;

              if v_won = 0 then
                -- disse não a tudo: reaquecimento (a IA faz quase sempre e converte mais)
                v_fu := case when random() < 0.82 then 3 when random() < 0.6 then 1 else 2 end;
                v_at := v_e + make_interval(days => 5 + floor(random() * 8)::int, hours => floor(random() * 5)::int);
                insert into public.sales_followups (organization_id, patient_id, patient_name, rule, sent_at, seller_id)
                values (v_org, v_pid, v_pname, 'reheat', v_at, v_sid[v_fu]);
                v_rerr[v_fi] := v_rerr[v_fi] + s_p[v_fi][3] * (case when v_fu = 3 then 1.4 else 0.5 end) * g * (0.85 + 0.3 * random());
                if v_rerr[v_fi] >= 1 then
                  v_rerr[v_fi] := v_rerr[v_fi] - 1;
                  insert into public.sales_offers (organization_id, funnel_id, step_kind, patient_id, patient_name, accepted,
                    price, cost, minutes, via, offered_at, seller_id)
                  values (v_org, v_fid[v_fi], 'ds1', v_pid, v_pname, true, s_price[v_fi][3], s_cost[v_fi][3], s_min[v_fi][3], 'followup', v_at + interval '40 minutes', v_sid[v_fu]);
                  v_won := 3; v_sel := v_fu;
                end if;
              end if;

              if v_won > 0 then
                insert into _q (pro, due, kind, fi, step, pid, pname, proc, dur, isret, bk, bk_at)
                values (f_pro[v_fi], d + s_dmin[v_fi][v_won] + floor(random() * (s_dmax[v_fi][v_won] - s_dmin[v_fi][v_won] + 1))::int,
                        'exec', v_fi, v_won, v_pid, v_pname, s_proc[v_fi][v_won], s_dur[v_fi][v_won], false, v_sel, v_e + interval '10 minutes');
              end if;

              -- retorno da consulta (sem cobrança); a IA lembra dois dias antes
              if random() < r_p[v_fi] then
                j := r_min[v_fi] + floor(random() * (r_max[v_fi] - r_min[v_fi] + 1))::int;
                r := random();
                insert into _q (pro, due, kind, fi, step, pid, pname, proc, dur, isret, bk, bk_at)
                values (f_pro[v_fi], d + j, 'return', v_fi, 1, v_pid, v_pname, r_proc[v_fi], r_dur[v_fi], true,
                        case when r < 0.5 then 1 when r < 0.8 then 2 else 3 end, v_e + interval '3 minutes');
                if random() < 0.75 then
                  insert into public.sales_followups (organization_id, patient_id, patient_name, rule, sent_at, seller_id)
                  values (v_org, v_pid, v_pname, 'ret', v_s + make_interval(days => j - 2), v_sid[3]);
                end if;
              end if;

              -- ponte: a paciente conhece outro médico da clínica
              v_fj := b_to[v_fi];
              if random() < b_p[v_fi] and not exists (select 1 from _pf where pid = v_pid and fi = v_fj) then
                insert into _pf values (v_pid, v_fj) on conflict do nothing;
                r := random();
                insert into _q (pro, due, kind, fi, step, pid, pname, proc, dur, isret, bk, bk_at)
                values (f_pro[v_fj], d + 10 + floor(random() * 30)::int, 'entry', v_fj, 1, v_pid, v_pname, s_proc[v_fj][1], s_dur[v_fj][1], false,
                        case when r < 0.5 then 3 when r < 0.8 then 1 else 2 end, v_e + interval '1 day');
              end if;

            elsif v_kind = 'return' then
              -- quem volta sempre recebe o convite do plano
              if v_fi in (1, 3, 5) and random() < 0.012 and not exists (select 1 from _plan where pid = v_pid) then
                insert into _plan values (v_pid);
                insert into public.sales_followups (organization_id, patient_id, patient_name, rule, sent_at, seller_id)
                values (v_org, v_pid, v_pname, 'plan', v_e + interval '1 day', v_sid[case when random() < 0.6 then 3 when random() < 0.6 then 1 else 2 end]);
                insert into public.sales_plan_members (organization_id, patient_id, from_funnel_id, price, started_at)
                values (v_org, v_pid, v_fid[v_fi], 349, d + 3);
              end if;
              -- quem está em acompanhamento volta de novo
              if random() < r_c[v_fi] then
                j := r_min[v_fi] + floor(random() * (r_max[v_fi] - r_min[v_fi] + 1))::int;
                r := random();
                insert into _q (pro, due, kind, fi, step, pid, pname, proc, dur, isret, bk, bk_at)
                values (i, d + j, 'return', v_fi, 1, v_pid, v_pname, r_proc[v_fi], r_dur[v_fi], true,
                        case when r < 0.45 then 1 when r < 0.75 then 2 else 3 end, v_e + interval '3 minutes');
                if random() < 0.75 then
                  insert into public.sales_followups (organization_id, patient_id, patient_name, rule, sent_at, seller_id)
                  values (v_org, v_pid, v_pname, 'ret', v_s + make_interval(days => j - 2), v_sid[3]);
                end if;
              end if;

            elsif v_kind = 'exec' then
              -- pós-procedimento (quase sempre a IA)
              insert into public.sales_followups (organization_id, patient_id, patient_name, rule, sent_at, seller_id)
              values (v_org, v_pid, v_pname, 'posfu', v_e + make_interval(days => 2, hours => floor(random() * 4)::int),
                      v_sid[case when random() < 0.85 then 3 when random() < 0.6 then 1 else 2 end]);
              -- sessões do pacote e retornos pós-operatórios
              for kk in 1..s_sn[v_fi][v_step] loop
                insert into _q (pro, due, kind, fi, step, pid, pname, proc, dur, isret, bk, bk_at)
                values (i, d + kk * s_sint[v_fi][v_step] + floor(random() * 3)::int, 'session', v_fi, v_step, v_pid, v_pname,
                        s_sproc[v_fi][v_step], s_sdur[v_fi][v_step], true, case when random() < 0.5 then 3 when random() < 0.6 then 1 else 2 end, v_e + interval '5 minutes');
              end loop;
              -- plano de acompanhamento mensal ao fim do tratamento
              if random() < (case when v_fi = 1 and v_step in (2, 3) then 0.40 when v_fi = 5 then 0.15 else 0.06 end)
                 and not exists (select 1 from _plan where pid = v_pid) then
                insert into _plan values (v_pid);
                j := case when v_fi = 1 and v_step = 2 then 150 when v_fi = 1 then 75 else 20 end + floor(random() * 30)::int;
                insert into public.sales_followups (organization_id, patient_id, patient_name, rule, sent_at, seller_id)
                values (v_org, v_pid, v_pname, 'plan', v_s + make_interval(days => j - 4), v_sid[case when random() < 0.6 then 3 when random() < 0.6 then 1 else 2 end]);
                insert into public.sales_plan_members (organization_id, patient_id, from_funnel_id, price, started_at, ended_at)
                values (v_org, v_pid, v_fid[v_fi], 349, d + j, case when random() < 0.06 then d + j + 60 + floor(random() * 90)::int end);
              end if;
            end if;
          end loop;
        end loop;
      end loop;
    end if;
    d := d + 1;
  end loop;

  -- Antes de julho foi só aquecimento (fila de sessões e retornos de uma clínica que já funcionava).
  delete from public.sales_offers where organization_id = v_org and funnel_id = any(v_fid)
    and offered_at < v_start::timestamp at time zone 'America/Sao_Paulo';
  delete from public.sales_followups where organization_id = v_org and sent_at < v_start::timestamp at time zone 'America/Sao_Paulo'
    and patient_id in (select id from public.schedule_patients where organization_id = v_org and notes = 'demo-endo');
  delete from public.schedule_appointments where organization_id = v_org and notes = 'demo-endo'
    and starts_at < v_start::timestamp at time zone 'America/Sao_Paulo';
  -- pacientes antigas: cadastro antes de julho
  update public.schedule_patients set created_at = least(created_at, timestamptz '2026-06-28 18:00-03')
  where organization_id = v_org and notes = 'demo-endo' and created_at < v_start::timestamp at time zone 'America/Sao_Paulo';

  raise notice 'Demonstração criada para %: % pacientes, % agendamentos.', v_email, n_pat, n_appt;
end $$;

-- Resumo
select 'médicos' as item, count(*)::text as total from public.schedule_professionals p
  where p.organization_id in (select m.organization_id from public.organization_members m join auth.users u on u.id = m.user_id where lower(u.email) = 'clivasuporte@gmail.com' and m.role = 'owner')
  and p.name in ('Dr. Rafael · Endócrino', 'Dra. Helena · Plástica', 'Dra. Camila · Dermato', 'Dr. André · Vascular')
union all
select 'pacientes de demonstração', count(*)::text from public.schedule_patients where notes = 'demo-endo'
  and organization_id in (select m.organization_id from public.organization_members m join auth.users u on u.id = m.user_id where lower(u.email) = 'clivasuporte@gmail.com' and m.role = 'owner')
union all
select 'agendamentos de demonstração', count(*)::text from public.schedule_appointments where notes = 'demo-endo'
  and organization_id in (select m.organization_id from public.organization_members m join auth.users u on u.id = m.user_id where lower(u.email) = 'clivasuporte@gmail.com' and m.role = 'owner');
