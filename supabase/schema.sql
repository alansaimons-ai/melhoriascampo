-- =====================================================================
-- V.tal · Registro de Atividades — schema do banco (Supabase / Postgres)
-- Rode este arquivo inteiro no Supabase: SQL Editor > New query > Run.
-- =====================================================================

-- ---------- Perfis (um por usuário do Auth) --------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  nome       text not null default '',
  role       text not null default 'tecnico' check (role in ('admin','tecnico')),
  criado_em  timestamptz not null default now()
);

-- Cria o perfil automaticamente quando um usuário é criado no Auth
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, nome, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'tecnico')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Função auxiliar: o usuário logado é admin?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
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
  bullets            jsonb not null default '[]'::jsonb,   -- ["frase 1", "frase 2", ...]
  legenda_antes      text not null default '',
  legenda_depois     text not null default '',
  destaques          jsonb not null default '[]'::jsonb,   -- [{"valor":"46","rotulo":"bastidores retirados"}]
  tema               text not null default 'escuro' check (tema in ('escuro','claro')),
  fotos_antes        text[] not null default '{}',         -- caminhos no Storage (bucket "fotos")
  fotos_depois       text[] not null default '{}',
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now()
);

create index if not exists atividades_data_idx on public.atividades (data_execucao desc);
create index if not exists atividades_autor_idx on public.atividades (autor_id);

create or replace function public.touch_atualizado_em()
returns trigger language plpgsql as $$
begin new.atualizado_em = now(); return new; end $$;

drop trigger if exists atividades_touch on public.atividades;
create trigger atividades_touch before update on public.atividades
  for each row execute function public.touch_atualizado_em();

-- ---------- Segurança (RLS) --------------------------------------------
alter table public.profiles   enable row level security;
alter table public.atividades enable row level security;

-- Perfis: todos logados veem; só admin altera
drop policy if exists "perfis_select" on public.profiles;
create policy "perfis_select" on public.profiles for select to authenticated using (true);
drop policy if exists "perfis_admin_update" on public.profiles;
create policy "perfis_admin_update" on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Atividades: todos logados veem; cada um cadastra em seu nome; só admin edita/exclui
drop policy if exists "ativ_select" on public.atividades;
create policy "ativ_select" on public.atividades for select to authenticated using (true);
drop policy if exists "ativ_insert" on public.atividades;
create policy "ativ_insert" on public.atividades for insert to authenticated with check (autor_id = auth.uid());
drop policy if exists "ativ_admin_update" on public.atividades;
create policy "ativ_admin_update" on public.atividades for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "ativ_admin_delete" on public.atividades;
create policy "ativ_admin_delete" on public.atividades for delete to authenticated using (public.is_admin());

-- ---------- Storage: bucket privado de fotos -----------------------------
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;

drop policy if exists "fotos_select" on storage.objects;
create policy "fotos_select" on storage.objects for select to authenticated
  using (bucket_id = 'fotos');

-- cada usuário envia fotos apenas para a própria pasta: fotos/<id-do-usuario>/...
drop policy if exists "fotos_insert" on storage.objects;
create policy "fotos_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

-- só admin apaga fotos; o técnico pode apagar o que acabou de enviar se o cadastro falhar
drop policy if exists "fotos_delete" on storage.objects;
create policy "fotos_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'fotos' and (
      public.is_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text and created_at > now() - interval '1 hour')
    )
  );

-- =====================================================================
-- PRIMEIRO ADMIN: depois de criar seu usuário em Authentication > Users,
-- rode a linha abaixo trocando o e-mail:
--   update public.profiles set role = 'admin' where email = 'seu.email@vtal.com';
-- =====================================================================
