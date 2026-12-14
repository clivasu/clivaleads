-- ============================================================================
-- Cliva — 0028: conversas da IA do WhatsApp no Ecossistema
-- ============================================================================
-- Cada atendimento da IA vira uma linha: com quem falou, de onde a pessoa veio,
-- o que a IA ofereceu, como terminou (fechou, perdeu, chamou a equipe ou ainda
-- está conversando) e as mensagens. O Ecossistema mostra o horário de cada
-- fechamento, quem está conversando agora e a conversa inteira.
-- Só o dono e os administradores leem (dado de venda). Quem grava é o servidor
-- (chave de serviço): a clínica não edita a conversa.
-- Seguro para rodar mais de uma vez.

create table if not exists public.ai_conversations (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  patient_id      uuid,                       -- sem chave: a paciente pode ainda não estar na Agenda
  patient_name    text not null check (char_length(patient_name) between 1 and 160),
  channel         text check (channel is null or char_length(channel) <= 40), -- de onde veio (Instagram, indicação...)
  funnel_id       uuid,
  appointment_id  uuid,                       -- horário que a IA marcou (sem chave, como em sales_offers)
  kind            text check (kind is null or kind in ('full', 'single', 'bridge')), -- funil completo, só a entrada, ponte
  outcome         text not null default 'open' check (outcome in ('open', 'closed', 'lost', 'team')),
  deal            text check (deal is null or char_length(deal) <= 300),          -- o que fechou, em poucas palavras
  value           numeric(10, 2) not null default 0 check (value between 0 and 1000000),
  started_at      timestamptz not null,
  ended_at        timestamptz,                -- null ou no futuro = ainda conversando
  messages        jsonb not null default '[]'::jsonb check (jsonb_typeof(messages) = 'array'),
  created_at      timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at),
  foreign key (funnel_id, organization_id) references public.sales_funnels (id, organization_id) on delete set null (funnel_id)
);
create index if not exists ai_conversations_org_time_idx on public.ai_conversations (organization_id, started_at);

alter table public.ai_conversations enable row level security;
revoke all on public.ai_conversations from anon;
drop policy if exists "ai conversations - admin read" on public.ai_conversations;
create policy "ai conversations - admin read" on public.ai_conversations for select to authenticated
  using (organization_id in (select public.user_admin_org_ids()));
