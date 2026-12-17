-- ============================================================================
-- Cliva — 0029: bloqueios de horário e lembretes na Agenda
-- ============================================================================
-- Bloqueio: tira um horário da agenda (reunião, folga, curso). Vale para um
-- profissional ou para a clínica toda (professional_id vazio) e o agendamento
-- online deixa de oferecer esse horário.
-- Lembrete: aviso interno num horário (ligar para fornecedor, conferir
-- estoque). Não bloqueia nada.
-- Só texto e horário: poucos bytes por linha, sem arquivos.
-- Seguro para rodar mais de uma vez. Rollback: supabase/rollback/0029_schedule_blocks.rollback.sql

create table if not exists public.schedule_blocks (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind            text not null default 'block' check (kind in ('block', 'reminder')),
  title           text not null check (char_length(title) between 1 and 120),
  professional_id uuid,                        -- vazio = clínica toda
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  all_day         boolean not null default false,
  notes           text check (notes is null or char_length(notes) <= 1000),
  created_by      uuid default auth.uid() references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  check (ends_at > starts_at and ends_at - starts_at <= interval '31 days'),
  foreign key (professional_id, organization_id)
    references public.schedule_professionals (id, organization_id) on delete cascade
);
create index if not exists schedule_blocks_org_time_idx on public.schedule_blocks (organization_id, starts_at);

alter table public.schedule_blocks enable row level security;
drop policy if exists "schedule - member all" on public.schedule_blocks;
create policy "schedule - member all" on public.schedule_blocks for all to authenticated
  using (organization_id in (select public.user_org_ids()))
  with check (organization_id in (select public.user_org_ids()));
revoke all on public.schedule_blocks from anon;
grant select, insert, update, delete on public.schedule_blocks to authenticated;
