-- ============================================================================
-- Cliva — 0027: segmento da clínica (saúde ou beleza)
-- ============================================================================
-- Beleza (salão, cílios, sobrancelha, unhas, barbearia): o sistema chama quem
-- é atendido de "cliente" e mostra modelos de funil de beleza. Escolhido no
-- cadastro (vai no metadata do usuário) e trocável em Configurações.
-- Seguro para rodar mais de uma vez.

alter table public.organizations
  add column if not exists segment text not null default 'saude';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'organizations_segment_check') then
    alter table public.organizations
      add constraint organizations_segment_check check (segment in ('saude', 'beleza'));
  end if;
end $$;

-- Cadastro: igual à 0009, agora gravando o segmento escolhido.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  new_org_id uuid;
  base_slug text;
  is_admin boolean;
  email_l text := lower(new.email);
begin
  is_admin := email_l in ('mmarquessbsb@gmail.com', 'clivasuporte@gmail.com');

  insert into public.profiles (id, full_name, is_super_admin)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), is_admin);

  -- identificador a partir do e-mail (ex.: marco@x.com -> "marco")
  base_slug := regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9]+', '-', 'g');
  base_slug := trim(both '-' from base_slug);
  if base_slug = '' then base_slug := 'clinica'; end if;

  -- nomes reservados viram nome + sufixo
  if (base_slug in ('cliva', 'clivame') and email_l <> 'clivasuporte@gmail.com')
     or base_slug in ('f', 'api', 'login', 'cadastro', 'dashboard', 'flows', 'leads', 'analytics',
                      'schedule', 'settings', 'admin', 'new', 'builder', 'assinar', 'bio', 'auth',
                      'redefinir-senha', 'templates', 'brand', 'www', 'app', 'suporte', 'ajuda',
                      'help', 'blog', 'planos') then
    base_slug := base_slug || '-' || substr(replace(new.id::text, '-', ''), 1, 4);
  end if;

  -- garante unicidade sem falhar o cadastro
  if exists (select 1 from public.organizations where slug = base_slug) then
    base_slug := base_slug || '-' || substr(replace(new.id::text, '-', ''), 1, 4);
  end if;

  insert into public.organizations (name, slug, default_message, segment)
  values (
    coalesce(new.raw_user_meta_data->>'full_name', 'Minha Clínica'),
    base_slug,
    'Olá! Vim pelo site e quero mais informações.',
    case when new.raw_user_meta_data->>'segment' = 'beleza' then 'beleza' else 'saude' end
  )
  returning id into new_org_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_org_id, new.id, 'owner');

  return new;
end;
$$;
