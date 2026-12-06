-- ============================================================================
-- Cliva — 0024: país da clínica (WhatsApp fora do Brasil)
-- Aditiva; não altera nem apaga dados existentes.
-- Rollback: supabase/rollback/0024_org_country.rollback.sql
-- ============================================================================
--
-- O link do WhatsApp (wa.me) precisa do código do país. Até aqui todo número
-- digitado sem código ganhava o 55 do Brasil, e um celular do México virava
-- número brasileiro. Agora cada clínica tem um país padrão (código ISO de duas
-- letras). As clínicas que já existem ficam com 'BR', como antes.
--
-- A página pública do funil (public_funnel) passa a mandar o país, para o
-- botão do WhatsApp do paciente montar o número da clínica com o código certo.

alter table public.organizations
  add column if not exists country text not null default 'BR';

do $$ begin
  alter table public.organizations
    add constraint organizations_country_format check (country ~ '^[A-Z]{2}$');
exception when duplicate_object then null; end $$;

-- Igual à 0020, com o país da clínica no objeto organization.
create or replace function public.public_funnel(p_handle text, p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'flow', jsonb_build_object(
      'id', f.id, 'organization_id', f.organization_id, 'name', f.name, 'slug', f.slug,
      'procedure', f.procedure, 'description', f.description, 'cover_image_url', f.cover_image_url,
      'status', f.status, 'whatsapp_number', f.whatsapp_number, 'final_message', f.final_message,
      'created_at', f.created_at, 'updated_at', f.updated_at),
    'settings', coalesce(f.settings, '{}'::jsonb),
    'organization', jsonb_build_object(
      'id', o.id, 'name', o.name, 'slug', o.slug, 'logo_url', o.logo_url, 'primary_color', o.primary_color,
      'whatsapp_number', o.whatsapp_number, 'default_message', o.default_message, 'instagram', o.instagram,
      'country', o.country),
    'steps', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'flow_id', s.flow_id, 'position', s.position, 'type', s.type, 'config', s.config) order by s.position)
      from public.flow_steps s where s.flow_id = f.id), '[]'::jsonb))
  from public.organizations o
  join public.flows f on f.organization_id = o.id
  where o.slug = p_handle and f.slug = p_slug and f.status = 'published'
  limit 1;
$$;

revoke all on function public.public_funnel(text, text) from public;
grant execute on function public.public_funnel(text, text) to anon, authenticated;
