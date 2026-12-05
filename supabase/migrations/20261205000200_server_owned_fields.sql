-- ─────────────────────────────────────────────────────────────
-- CAMPOS QUE SÓ O SERVIDOR GRAVA — rascunho, ainda NÃO aplicado
-- ─────────────────────────────────────────────────────────────
-- Problema: o app envia subscription_status no upsert, então qualquer
-- pessoa logada podia virar assinante pelo console do navegador.
-- Solução: a assinatura vive em `subscriptions`, que só o servidor
-- escreve (webhook do pagamento, com a service_role). O gatilho abaixo
-- ignora o que o aparelho mandar em profiles.subscription_status.

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null default 'trial' check (status in ('trial', 'active', 'free', 'canceled', 'past_due')),
  plan text,
  provider text,
  provider_ref text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;
drop policy if exists "subscriptions: ler a própria" on public.subscriptions;
create policy "subscriptions: ler a própria" on public.subscriptions for select to authenticated using ((select auth.uid()) = user_id);
-- Sem política de insert/update/delete: só a service_role escreve.

create or replace function public.protect_server_owned_profile_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Só o que chega pelo app (papéis anon/authenticated da API) é barrado;
  -- service_role (webhook) e o painel/SQL do dono gravam normalmente.
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.subscription_status := 'trial';
    else
      new.subscription_status := old.subscription_status;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_server_owned on public.profiles;
create trigger profiles_protect_server_owned
  before insert or update on public.profiles
  for each row execute function public.protect_server_owned_profile_fields();

-- XP, nível e Ouro: o app continua calculando (funciona offline). O que
-- for público (ranking de temporada) vai ler só colunas calculadas por
-- uma Edge Function a partir de avatar_config._grants, com teto diário.
-- Ver supabase/README.md, "Próximo passo: XP validado".
