-- ─────────────────────────────────────────────────────────────
-- LISTA DE ESPERA E WEB PUSH (Portão D) — rascunho, ainda NÃO aplicado
-- ─────────────────────────────────────────────────────────────

-- Lista de espera: a página pública só insere; ninguém lê pela API.
create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  email text not null,
  name text,
  source text,
  consent boolean not null default false,
  created_at timestamptz not null default now(),
  constraint waitlist_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint waitlist_consent_given check (consent)
);
create unique index if not exists waitlist_email_unique on public.waitlist (lower(email));

alter table public.waitlist enable row level security;
drop policy if exists "waitlist: qualquer um entra" on public.waitlist;
create policy "waitlist: qualquer um entra" on public.waitlist for insert to anon, authenticated with check (consent);
-- Sem select/update/delete pela API: a lista só é lida no painel.

-- Web Push: uma inscrição por aparelho de cada pessoa.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  user_agent text,
  reminder_times jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
drop policy if exists "push: ler as próprias" on public.push_subscriptions;
drop policy if exists "push: criar as próprias" on public.push_subscriptions;
drop policy if exists "push: editar as próprias" on public.push_subscriptions;
drop policy if exists "push: apagar as próprias" on public.push_subscriptions;
create policy "push: ler as próprias" on public.push_subscriptions for select to authenticated using ((select auth.uid()) = user_id);
create policy "push: criar as próprias" on public.push_subscriptions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "push: editar as próprias" on public.push_subscriptions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "push: apagar as próprias" on public.push_subscriptions for delete to authenticated using ((select auth.uid()) = user_id);
