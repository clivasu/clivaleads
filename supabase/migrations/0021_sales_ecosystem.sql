-- ============================================================================
-- Cliva — 0021: ecossistema de funis comerciais (funil de dentro da clínica)
-- Aditiva; não altera nem apaga dados existentes.
-- Rollback: supabase/rollback/0021_sales_ecosystem.rollback.sql
-- ============================================================================
--
-- Cada funil é uma escada de procedimentos: entrada → upsell → downsell 1 →
-- downsell 2. A equipe marca na Agenda se a paciente aceitou cada oferta e,
-- se recusou tudo, o motivo. Funis se ligam por uma ponte (funil vizinho) e
-- desembocam no Plano Manutenção (assinatura mensal). As regras de follow-up
-- montam a fila de mensagens do dia; cada envio fica registrado.
--
-- Leitura: todos os membros da clínica. Configuração (funis, etapas, regras,
-- plano): dono e admin. Marcações, assinantes e envios: todos os membros
-- (a secretária também vende).

-- Para ligar a oferta ao atendimento da MESMA clínica.
create unique index if not exists schedule_appointments_id_org_key
  on public.schedule_appointments (id, organization_id);

-- Funis -------------------------------------------------------------------------
create table if not exists public.sales_funnels (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 80),
  code            text not null check (code ~ '^[A-Z]{2,4}$'),
  color           text not null default '#0d9488' check (color ~ '^#[0-9a-fA-F]{6}$'),
  return_days     integer not null default 30 check (return_days between 7 and 730),
  bridge_to       uuid,
  position        integer not null default 0 check (position between 0 and 1000),
  active          boolean not null default true, -- arquivado some do quadro, histórico fica
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (id, organization_id),
  check (bridge_to is null or bridge_to <> id),
  foreign key (bridge_to, organization_id)
    references public.sales_funnels (id, organization_id) on delete set null (bridge_to)
);
create index if not exists sales_funnels_org_idx on public.sales_funnels (organization_id, position);

drop trigger if exists sales_funnels_updated_at on public.sales_funnels;
create trigger sales_funnels_updated_at before update on public.sales_funnels
  for each row execute function public.set_updated_at();

-- Etapas (uma por tipo em cada funil) ---------------------------------------------
create table if not exists public.sales_funnel_steps (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  funnel_id       uuid not null,
  kind            text not null check (kind in ('entry', 'up', 'ds1', 'ds2')),
  procedure_name  text not null check (char_length(procedure_name) between 1 and 120),
  price           numeric(10, 2) not null default 0 check (price between 0 and 1000000),
  cost            numeric(10, 2) not null default 0 check (cost between 0 and 1000000),
  minutes         integer not null default 60 check (minutes between 0 and 6000), -- pacote: soma das sessões
  unique (funnel_id, kind),
  foreign key (funnel_id, organization_id)
    references public.sales_funnels (id, organization_id) on delete cascade
);

-- Ofertas marcadas na Agenda --------------------------------------------------------
create table if not exists public.sales_offers (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  funnel_id       uuid not null,
  step_kind       text not null check (step_kind in ('up', 'ds1', 'ds2')),
  appointment_id  uuid,
  patient_id      uuid,
  patient_name    text not null check (char_length(patient_name) between 1 and 160),
  accepted        boolean not null,
  -- valores do dia da oferta (mudar o preço depois não reescreve o passado)
  price           numeric(10, 2) not null default 0 check (price between 0 and 1000000),
  cost            numeric(10, 2) not null default 0 check (cost between 0 and 1000000),
  minutes         integer not null default 0 check (minutes between 0 and 6000),
  reason          text check (reason is null or (not accepted and char_length(reason) between 1 and 80)),
  via             text not null default 'agenda' check (via in ('agenda', 'followup', 'return')),
  offered_at      timestamptz not null default now(),
  created_by      uuid default auth.uid() references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  -- funil com ofertas não pode ser apagado (arquiva-se); some junto com a clínica
  foreign key (funnel_id, organization_id)
    references public.sales_funnels (id, organization_id),
  foreign key (appointment_id, organization_id)
    references public.schedule_appointments (id, organization_id) on delete set null (appointment_id),
  foreign key (patient_id, organization_id)
    references public.schedule_patients (id, organization_id) on delete set null (patient_id)
);
-- Uma resposta por etapa em cada atendimento (clique duplo não duplica).
create unique index if not exists sales_offers_appt_step_key
  on public.sales_offers (appointment_id, funnel_id, step_kind) where appointment_id is not null;
create index if not exists sales_offers_org_time_idx on public.sales_offers (organization_id, offered_at);

-- Regras de follow-up (linha ausente = padrão do sistema) ----------------------------
create table if not exists public.sales_rules (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  rule            text not null check (rule in ('posfu', 'reheat', 'ret', 'bridge', 'plan', 'indic', 'resgate', 'falta')),
  enabled         boolean not null default true,
  wait_days       integer not null default 0 check (wait_days between 0 and 730),
  message         text not null default '' check (char_length(message) <= 1000),
  updated_at      timestamptz not null default now(),
  primary key (organization_id, rule)
);

-- Plano Manutenção (um por clínica) e assinantes -------------------------------------
create table if not exists public.sales_plan (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  name            text not null default 'Plano Manutenção' check (char_length(name) between 1 and 80),
  price           numeric(10, 2) not null default 189 check (price between 0 and 100000),
  cost            numeric(10, 2) not null default 40 check (cost between 0 and 100000),
  minutes         integer not null default 40 check (minutes between 0 and 600),
  enabled         boolean not null default true,
  updated_at      timestamptz not null default now()
);

create table if not exists public.sales_plan_members (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  patient_id      uuid not null,
  from_funnel_id  uuid,
  price           numeric(10, 2) not null check (price between 0 and 100000),
  started_at      date not null default current_date,
  ended_at        date,
  created_at      timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at),
  foreign key (patient_id, organization_id)
    references public.schedule_patients (id, organization_id) on delete cascade,
  foreign key (from_funnel_id, organization_id)
    references public.sales_funnels (id, organization_id) on delete set null (from_funnel_id)
);
-- Uma assinatura ativa por paciente.
create unique index if not exists sales_plan_members_active_key
  on public.sales_plan_members (patient_id) where ended_at is null;
create index if not exists sales_plan_members_org_idx on public.sales_plan_members (organization_id, started_at);

-- Mensagens de follow-up enviadas ----------------------------------------------------
create table if not exists public.sales_followups (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  patient_id      uuid,
  patient_name    text not null check (char_length(patient_name) between 1 and 160),
  rule            text not null check (rule in ('posfu', 'reheat', 'ret', 'bridge', 'plan', 'indic', 'resgate', 'falta')),
  sent_at         timestamptz not null default now(),
  created_by      uuid default auth.uid() references auth.users(id) on delete set null,
  foreign key (patient_id, organization_id)
    references public.schedule_patients (id, organization_id) on delete set null (patient_id)
);
create index if not exists sales_followups_org_time_idx on public.sales_followups (organization_id, sent_at);

-- RLS ----------------------------------------------------------------------------------
alter table public.sales_funnels      enable row level security;
alter table public.sales_funnel_steps enable row level security;
alter table public.sales_offers       enable row level security;
alter table public.sales_rules        enable row level security;
alter table public.sales_plan         enable row level security;
alter table public.sales_plan_members enable row level security;
alter table public.sales_followups    enable row level security;

do $$
declare t text;
begin
  -- Configuração: membros leem, dono/admin alteram.
  foreach t in array array['sales_funnels', 'sales_funnel_steps', 'sales_rules', 'sales_plan'] loop
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists "sales - member read" on public.%I', t);
    execute format('create policy "sales - member read" on public.%I for select to authenticated
                      using (organization_id in (select public.user_org_ids()))', t);
    execute format('drop policy if exists "sales - admin write" on public.%I', t);
    execute format('create policy "sales - admin write" on public.%I for all to authenticated
                      using (organization_id in (select public.user_admin_org_ids()))
                      with check (organization_id in (select public.user_admin_org_ids()))', t);
  end loop;
  -- Dia a dia: todos os membros.
  foreach t in array array['sales_offers', 'sales_plan_members', 'sales_followups'] loop
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists "sales - member all" on public.%I', t);
    execute format('create policy "sales - member all" on public.%I for all to authenticated
                      using (organization_id in (select public.user_org_ids()))
                      with check (organization_id in (select public.user_org_ids()))', t);
  end loop;
end $$;
