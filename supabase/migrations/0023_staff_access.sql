-- ============================================================================
-- Cliva — 0023: acesso da equipe por link e código (plano Elite)
-- Aditiva; não altera nem apaga dados existentes.
-- Rollback: supabase/rollback/0023_staff_access.rollback.sql
-- ============================================================================
--
-- Cada secretária ou profissional recebe um link próprio. Para entrar, digita
-- um código de 6 números. A sessão é feita pelo servidor (service role): a
-- pessoa não ganha login no Supabase, então não chega ao painel do dono, ao
-- Ecossistema nem aos dados de vendas. O código fica guardado só como hash
-- (scrypt). Trocar o código encerra as sessões abertas (session_version).
--
-- Leitura e escrita da tabela: só dono e admin da clínica (Configurações).

create table if not exists public.staff_access (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations(id) on delete cascade,
  name             text not null check (char_length(btrim(name)) between 1 and 80),
  role             text not null check (role in ('secretary', 'professional')),
  professional_id  uuid,          -- profissional: só a agenda dele
  seller_id        uuid,          -- secretária: quem ela é na equipe de vendas (quem agendou)
  token            text not null unique check (token ~ '^[A-Za-z0-9_-]{24,64}$'),
  code_hash        text not null check (char_length(code_hash) between 20 and 300),
  active           boolean not null default true,
  failed_attempts  integer not null default 0 check (failed_attempts between 0 and 1000),
  locked_until     timestamptz,
  session_version  integer not null default 1 check (session_version >= 1),
  last_login_at    timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint staff_access_professional_required check (role <> 'professional' or professional_id is not null),
  constraint staff_access_professional_fk foreign key (professional_id, organization_id)
    references public.schedule_professionals (id, organization_id) on delete cascade,
  constraint staff_access_seller_fk foreign key (seller_id, organization_id)
    references public.sales_team (id, organization_id) on delete set null (seller_id)
);
create index if not exists staff_access_org_idx on public.staff_access (organization_id, created_at);

drop trigger if exists staff_access_updated_at on public.staff_access;
create trigger staff_access_updated_at before update on public.staff_access
  for each row execute function public.set_updated_at();

alter table public.staff_access enable row level security;
revoke all on public.staff_access from anon;
drop policy if exists "staff_access - admin all" on public.staff_access;
create policy "staff_access - admin all" on public.staff_access for all to authenticated
  using (organization_id in (select public.user_admin_org_ids()))
  with check (organization_id in (select public.user_admin_org_ids()));

-- Números dos funis para a área da secretária -----------------------------------
-- Visitas, etapas (onde entra menos gente e onde mais sai), leads e quem marcou
-- os horários (secretária, IA ou o próprio paciente pelo funil). Sem valores
-- de venda. Só o servidor chama (service role), depois de validar a sessão.
create or replace function public.staff_portal_funnels(p_org uuid, p_from timestamptz, p_to timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
with
fl as (
  select f.id, f.name, f.procedure, f.status from public.flows f where f.organization_id = p_org
),
ev as (
  select e.type, e.flow_id, e.step_index, e.step_id
  from public.events e
  where e.organization_id = p_org and e.created_at >= p_from and e.created_at < p_to and e.flow_id is not null
),
ld as (
  select l.flow_id, l.status, l.whatsapp_clicked
  from public.lead_sessions l
  where l.organization_id = p_org and l.created_at >= p_from and l.created_at < p_to
)
select jsonb_build_object(
  'flows', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'flow_id', fl.id, 'name', fl.name, 'procedure', fl.procedure, 'published', fl.status = 'published',
      'visits', coalesce(e.visits, 0), 'starts', coalesce(e.starts, 0), 'completions', coalesce(e.comps, 0),
      'exits', coalesce(e.exits, 0), 'whatsapp', coalesce(e.wa, 0),
      'leads', coalesce(l.n, 0), 'scheduled', coalesce(l.sched, 0)
    ) order by coalesce(e.visits, 0) desc, fl.name), '[]'::jsonb)
    from fl
    left join (
      select flow_id,
             count(*) filter (where type = 'page_view') as visits,
             count(*) filter (where type = 'flow_started') as starts,
             count(*) filter (where type = 'flow_completed') as comps,
             count(*) filter (where type = 'flow_exited') as exits,
             count(*) filter (where type = 'whatsapp_clicked') as wa
      from ev group by flow_id
    ) e on e.flow_id = fl.id
    left join (
      select flow_id, count(*) as n, count(*) filter (where status in ('scheduled', 'converted')) as sched
      from ld group by flow_id
    ) l on l.flow_id = fl.id
  ),
  'steps', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'flow_id', flow_id, 'step_index', step_index, 'step_id', step_id, 'views', views, 'completions', comps
    ) order by flow_id, step_index), '[]'::jsonb)
    from (
      select flow_id, step_index, max(step_id) as step_id,
             count(*) filter (where type = 'step_view') as views,
             count(*) filter (where type = 'step_completed') as comps
      from ev
      where step_index is not null and type in ('step_view', 'step_completed')
      group by flow_id, step_index
    ) s
  ),
  'booked', (
    select coalesce(jsonb_agg(jsonb_build_object('who', who, 'kind', kind, 'total', total) order by total desc), '[]'::jsonb)
    from (
      select case when t.id is not null then t.name
                  when a.source = 'funnel' then 'Paciente pelo funil'
                  else 'Sem registro' end as who,
             case when t.id is not null then t.kind when a.source = 'funnel' then 'funnel' else 'none' end as kind,
             count(*) as total
      from public.schedule_appointments a
      left join public.sales_team t on t.id = a.booked_by
      where a.organization_id = p_org and a.created_at >= p_from and a.created_at < p_to
        and a.status <> 'cancelled' and not a.is_return
      group by 1, 2
    ) b
  )
);
$$;
revoke all on function public.staff_portal_funnels(uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.staff_portal_funnels(uuid, timestamptz, timestamptz) to service_role;
