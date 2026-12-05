-- ─────────────────────────────────────────────────────────────
-- BASE DO BANCO (Portão E) — rascunho, ainda NÃO aplicado
-- ─────────────────────────────────────────────────────────────
-- Descreve as duas tabelas que o app usa hoje (ver syncService.ts).
-- No projeto atual (fqpgfnowhpgninqlnsgv) elas já existem: os
-- "create table if not exists" não mudam nada lá. Antes de aplicar,
-- rodar `supabase db pull` e comparar os tipos com este arquivo.
-- Num projeto novo (o de testes), este arquivo cria tudo do zero.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  email text,
  whatsapp text,
  gender text,
  ryo integer not null default 0,
  avatar_config jsonb not null default '{}'::jsonb,
  level integer not null default 1,
  total_xp integer not null default 0,
  current_rank_id text not null default 'aspirante',
  pillar_xp jsonb not null default '{}'::jsonb,
  current_protocol_day integer not null default 1,
  current_streak integer not null default 0,
  best_streak integer not null default 0,
  weekly_shields_remaining integer not null default 1,
  is_hard_mode_enabled boolean not null default false,
  notification_settings jsonb not null default '{}'::jsonb,
  subscription_status text not null default 'trial',
  has_completed_onboarding boolean not null default false,
  unlocked_cards jsonb not null default '[]'::jsonb,
  equipped_items jsonb not null default '[]'::jsonb,
  inventory jsonb not null default '[]'::jsonb,
  last_active_date text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.missions (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text,
  pillar_id text not null,
  rank text not null,
  xp_reward integer not null default 0,
  ryo_reward integer not null default 0,
  time_of_day text,
  is_completed_today boolean not null default false,
  completed_dates jsonb not null default '[]'::jsonb,
  is_custom boolean not null default false,
  mission_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists missions_user_id_idx on public.missions (user_id);

-- ── RLS: cada pessoa só vê e mexe no que é dela ──────────────
alter table public.profiles enable row level security;
alter table public.missions enable row level security;

drop policy if exists "profiles: ler o próprio" on public.profiles;
drop policy if exists "profiles: criar o próprio" on public.profiles;
drop policy if exists "profiles: editar o próprio" on public.profiles;
drop policy if exists "profiles: apagar o próprio" on public.profiles;
create policy "profiles: ler o próprio" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: criar o próprio" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles: editar o próprio" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles: apagar o próprio" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

drop policy if exists "missions: ler as próprias" on public.missions;
drop policy if exists "missions: criar as próprias" on public.missions;
drop policy if exists "missions: editar as próprias" on public.missions;
drop policy if exists "missions: apagar as próprias" on public.missions;
create policy "missions: ler as próprias" on public.missions for select to authenticated using ((select auth.uid()) = user_id);
create policy "missions: criar as próprias" on public.missions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "missions: editar as próprias" on public.missions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "missions: apagar as próprias" on public.missions for delete to authenticated using ((select auth.uid()) = user_id);
