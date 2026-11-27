-- =====================================================================
-- V.tal · Registro de Atividades (Melhorias de Campo) — schema do banco
-- Pode rodar em um projeto Supabase exclusivo ou compartilhado com outro sistema:
-- só quem tem perfil nesta ferramenta (tabela profiles) acessa os dados dela.
-- Rode este arquivo inteiro no Supabase: SQL Editor > New query > Run.
-- =====================================================================

-- ---------- Perfis (usuários desta ferramenta) ------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  nome       text not null default '',
  role       text not null default 'tecnico' check (role in ('admin','tecnico')),
  criado_em  timestamptz not null default now()
);

-- Cria o perfil automaticamente só para usuários criados por esta ferramenta
-- (metadado app = 'melhorias'). Usuários de outros sistemas no mesmo projeto não ganham acesso.
create or replace function public.mc_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data->>'app', '') = 'melhorias' then
    insert into public.profiles (id, email, nome, role)
    values (
      new.id, new.email,
      coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)),
      case when new.raw_user_meta_data->>'role' = 'admin' then 'admin' else 'tecnico' end
    )
    on conflict (id) do nothing;
  end if;
  return new;
end $$;

drop trigger if exists mc_on_auth_user_created on auth.users;
create trigger mc_on_auth_user_created
  after insert on auth.users
  for each row execute function public.mc_handle_new_user();

create or replace function public.mc_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.mc_tem_perfil()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

-- ---------- Atividades ------------------------------------------------
create table if not exists public.atividades (
  id                 uuid primary key default gen_random_uuid(),
  autor_id           uuid not null references public.profiles(id),
  titulo             text not null,
  tipo               text not null,
  estacao            text not null,
  local              text not null default '',
  data_execucao      date not null,
  descricao_original text not null default '',
  bullets            jsonb not null default '[]'::jsonb,
  legenda_antes      text not null default '',
  legenda_depois     text not null default '',
  destaques          jsonb not null default '[]'::jsonb,
  tema               text not null default 'escuro' check (tema in ('escuro','claro')),
  fotos_antes        text[] not null default '{}',
  fotos_depois       text[] not null default '{}',
  itens              jsonb not null default '[]'::jsonb,   -- equipamentos/segmentos do trabalho
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now()
);

alter table public.atividades add column if not exists itens jsonb not null default '[]'::jsonb;

create index if not exists atividades_data_idx on public.atividades (data_execucao desc);
create index if not exists atividades_autor_idx on public.atividades (autor_id);

create or replace function public.mc_touch_atualizado_em()
returns trigger language plpgsql set search_path = public as $$
begin new.atualizado_em = now(); return new; end $$;

drop trigger if exists atividades_touch on public.atividades;
create trigger atividades_touch before update on public.atividades
  for each row execute function public.mc_touch_atualizado_em();

-- ---------- Segurança (RLS) --------------------------------------------
alter table public.profiles   enable row level security;
alter table public.atividades enable row level security;

drop policy if exists "mc_perfis_select" on public.profiles;
create policy "mc_perfis_select" on public.profiles for select to authenticated using (public.mc_tem_perfil());
drop policy if exists "mc_perfis_admin_update" on public.profiles;
create policy "mc_perfis_admin_update" on public.profiles for update to authenticated using (public.mc_is_admin()) with check (public.mc_is_admin());

drop policy if exists "mc_ativ_select" on public.atividades;
create policy "mc_ativ_select" on public.atividades for select to authenticated using (public.mc_tem_perfil());
drop policy if exists "mc_ativ_insert" on public.atividades;
create policy "mc_ativ_insert" on public.atividades for insert to authenticated with check (autor_id = auth.uid() and public.mc_tem_perfil());
drop policy if exists "mc_ativ_admin_update" on public.atividades;
create policy "mc_ativ_admin_update" on public.atividades for update to authenticated using (public.mc_is_admin()) with check (public.mc_is_admin());
drop policy if exists "mc_ativ_admin_delete" on public.atividades;
create policy "mc_ativ_admin_delete" on public.atividades for delete to authenticated using (public.mc_is_admin());

-- ---------- Storage: bucket privado de fotos -----------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "mc_fotos_select" on storage.objects;
create policy "mc_fotos_select" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.mc_tem_perfil());

drop policy if exists "mc_fotos_insert" on storage.objects;
create policy "mc_fotos_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.mc_tem_perfil() and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "mc_fotos_delete" on storage.objects;
create policy "mc_fotos_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'fotos' and (
      public.mc_is_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and created_at > now() - interval '1 hour')
    )
  );

-- =====================================================================
-- PRIMEIRO ADMIN: com o usuário já existente em Authentication > Users, rode:
--   insert into public.profiles (id, email, nome, role)
--   select id, email, 'Seu Nome', 'admin' from auth.users where email = 'seu.email@vtal.com'
--   on conflict (id) do update set role = 'admin';
-- =====================================================================
