-- ============================================================================
-- Cliva — 0022: equipe de vendas (secretárias e IA), meta de faturamento e
-- médico responsável por funil.
-- Aditiva; não altera nem apaga dados existentes.
-- Rollback: supabase/rollback/0022_sales_team.rollback.sql
-- ============================================================================
--
-- A equipe de vendas são as pessoas (e a IA do WhatsApp) que oferecem
-- procedimentos, fazem follow-up e marcam horários. Cada uma tem comissão
-- e custo mensal, para o painel mostrar quem vende mais, quanto de comissão
-- vai para cada uma e quanto a IA economiza.
--
-- Leitura: todos os membros da clínica. Configuração (equipe, meta): dono e
-- admin. Quem ofereceu, quem enviou e quem agendou: todos os membros.

-- Equipe de vendas --------------------------------------------------------------
create table if not exists public.sales_team (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 60),
  kind            text not null default 'human' check (kind in ('human', 'ai')),
  role            text not null default '' check (char_length(role) <= 60),
  commission_pct  numeric(5, 2) not null default 0 check (commission_pct between 0 and 100),
  monthly_cost    numeric(10, 2) not null default 0 check (monthly_cost between 0 and 1000000),
  color           text not null default '#0d9488' check (color ~ '^#[0-9a-fA-F]{6}$'),
  position        integer not null default 0 check (position between 0 and 1000),
  active          boolean not null default true, -- saiu da equipe: histórico fica
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (id, organization_id)
);
create index if not exists sales_team_org_idx on public.sales_team (organization_id, position);

drop trigger if exists sales_team_updated_at on public.sales_team;
create trigger sales_team_updated_at before update on public.sales_team
  for each row execute function public.set_updated_at();

-- Quem ofereceu, quem enviou o follow-up e quem marcou o horário ---------------
alter table public.sales_offers add column if not exists seller_id uuid;
alter table public.sales_followups add column if not exists seller_id uuid;
alter table public.schedule_appointments add column if not exists booked_by uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'sales_offers_seller_fk') then
    alter table public.sales_offers add constraint sales_offers_seller_fk
      foreign key (seller_id, organization_id) references public.sales_team (id, organization_id) on delete set null (seller_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'sales_followups_seller_fk') then
    alter table public.sales_followups add constraint sales_followups_seller_fk
      foreign key (seller_id, organization_id) references public.sales_team (id, organization_id) on delete set null (seller_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'schedule_appointments_booked_by_fk') then
    alter table public.schedule_appointments add constraint schedule_appointments_booked_by_fk
      foreign key (booked_by, organization_id) references public.sales_team (id, organization_id) on delete set null (booked_by);
  end if;
end $$;

-- Médico responsável pelo funil (opcional) -------------------------------------
alter table public.sales_funnels add column if not exists professional_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'sales_funnels_professional_fk') then
    alter table public.sales_funnels add constraint sales_funnels_professional_fk
      foreign key (professional_id, organization_id) references public.schedule_professionals (id, organization_id) on delete set null (professional_id);
  end if;
end $$;

-- Meta de faturamento mensal (uma por clínica) -----------------------------------
create table if not exists public.sales_goals (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  monthly_target  numeric(12, 2) not null check (monthly_target between 1 and 100000000),
  target_month    date not null check (extract(day from target_month) = 1), -- 1º dia do mês da meta
  updated_at      timestamptz not null default now()
);

-- RLS ----------------------------------------------------------------------------
alter table public.sales_team  enable row level security;
alter table public.sales_goals enable row level security;

do $$
declare t text;
begin
  foreach t in array array['sales_team', 'sales_goals'] loop
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists "sales - member read" on public.%I', t);
    execute format('create policy "sales - member read" on public.%I for select to authenticated
                      using (organization_id in (select public.user_org_ids()))', t);
    execute format('drop policy if exists "sales - admin write" on public.%I', t);
    execute format('create policy "sales - admin write" on public.%I for all to authenticated
                      using (organization_id in (select public.user_admin_org_ids()))
                      with check (organization_id in (select public.user_admin_org_ids()))', t);
  end loop;
end $$;
