-- ─────────────────────────────────────────────────────────────
-- PORTÃO C — COBRANÇA PELO SITE (Mercado Pago)
-- ─────────────────────────────────────────────────────────────
-- Preços, campanhas e a chave geral da cobrança ficam no banco:
-- mudam sem publicar o app. O acesso de cada pessoa é calculado
-- aqui (my_entitlement), a partir de `subscriptions`, que só o
-- servidor grava. Os pagamentos chegam pelo webhook do Mercado Pago
-- (Edge Function mp-webhook) e passam por register_payment.
--
-- Enquanto app_config.billing_enabled = false, todo mundo tem acesso
-- completo e o app não mostra planos. O teste grátis conta a partir
-- do cadastro ou do dia em que a cobrança for ligada, o que vier depois.

-- Chave geral, duração do teste e limites do plano grátis
create table if not exists public.app_config (
  id int primary key default 1 check (id = 1),
  billing_enabled boolean not null default false,
  billing_started_at timestamptz,
  trial_days int not null default 7 check (trial_days between 0 and 60),
  free_missions int not null default 5 check (free_missions >= 1),
  free_challenges int not null default 1 check (free_challenges >= 0),
  updated_at timestamptz not null default now()
);
insert into public.app_config (id) values (1) on conflict (id) do nothing;
alter table public.app_config enable row level security;
drop policy if exists "app_config: todos leem" on public.app_config;
create policy "app_config: todos leem" on public.app_config for select to anon, authenticated using (true);

-- Planos (period_days nulo = vitalício)
create table if not exists public.plans (
  id text primary key check (id ~ '^[a-z0-9_-]{2,30}$'),
  name text not null,
  description text,
  price_cents int not null check (price_cents >= 100),
  period_days int check (period_days is null or period_days between 1 and 3660),
  campaign_only boolean not null default false,
  max_installments int not null default 1 check (max_installments between 1 and 12),
  active boolean not null default true,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
insert into public.plans (id, name, description, price_cents, period_days, campaign_only, max_installments, sort) values
  ('mensal', 'Mensal', '30 dias de acesso completo', 1490, 30, false, 1, 1),
  ('anual', 'Anual', '12 meses de acesso completo', 8990, 365, false, 6, 2),
  ('vitalicio', 'Vitalício', 'Acesso completo para sempre', 19900, null, true, 6, 3)
on conflict (id) do nothing;
alter table public.plans enable row level security;
drop policy if exists "plans: todos leem os ativos" on public.plans;
create policy "plans: todos leem os ativos" on public.plans for select to anon, authenticated using (active);

-- Campanhas: sem código = vale para todos no período (ex.: Black Friday); com código = cupom
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  code text unique check (code is null or code ~ '^[A-Z0-9_-]{3,30}$'),
  title text not null,
  percent_off int not null default 0 check (percent_off between 0 and 90),
  plan_ids text[] not null default '{mensal,anual,vitalicio}',
  enables_lifetime boolean not null default false,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  max_uses int check (max_uses is null or max_uses > 0),
  uses int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
alter table public.campaigns enable row level security;
-- Só as campanhas abertas a todos aparecem; cupom é conferido por quote_plan
drop policy if exists "campaigns: todos leem as abertas" on public.campaigns;
create policy "campaigns: todos leem as abertas" on public.campaigns for select to anon, authenticated
  using (code is null and active and now() >= starts_at and now() < ends_at);

-- Cada ida ao checkout (o id vai como external_reference para o Mercado Pago)
create table if not exists public.checkouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id text not null references public.plans (id),
  campaign_id uuid references public.campaigns (id) on delete set null,
  amount_cents int not null check (amount_cents >= 100),
  provider text not null default 'mercadopago',
  provider_ref text,
  created_at timestamptz not null default now()
);
create index if not exists checkouts_user_idx on public.checkouts (user_id);
alter table public.checkouts enable row level security;
drop policy if exists "checkouts: ler os próprios" on public.checkouts;
create policy "checkouts: ler os próprios" on public.checkouts for select to authenticated using ((select auth.uid()) = user_id);

-- Pagamentos confirmados pelo Mercado Pago. Ficam mesmo se a conta for apagada
-- (registro fiscal), sem o vínculo com a pessoa.
create table if not exists public.payments (
  id text primary key,
  user_id uuid references auth.users (id) on delete set null,
  checkout_id uuid references public.checkouts (id) on delete set null,
  plan_id text not null references public.plans (id),
  amount_cents int not null,
  status text not null,
  approved_at timestamptz,
  provider text not null default 'mercadopago',
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payments_user_idx on public.payments (user_id);
alter table public.payments enable row level security;
drop policy if exists "payments: ler os próprios" on public.payments;
create policy "payments: ler os próprios" on public.payments for select to authenticated using ((select auth.uid()) = user_id);

-- Preço de um plano agora, com a melhor campanha aberta ou com o cupom digitado
create or replace function public.quote_plan(p_plan text, p_coupon text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  pl public.plans;
  c public.campaigns;
  cc public.campaigns;
  v_code text := nullif(upper(trim(coalesce(p_coupon, ''))), '');
  v_coupon text := null;
  v_price int;
begin
  select * into pl from public.plans where id = p_plan and active;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'plano');
  end if;

  -- Campanha aberta a todos (a de maior desconto)
  select * into c from public.campaigns
    where code is null and active and now() >= starts_at and now() < ends_at
      and p_plan = any (plan_ids) and (max_uses is null or uses < max_uses)
    order by (enables_lifetime or not pl.campaign_only) desc, percent_off desc, ends_at
    limit 1;

  -- Cupom digitado: vale se for deste plano; fica o que der mais desconto
  if v_code is not null then
    select * into cc from public.campaigns
      where code = v_code and active and now() >= starts_at and now() < ends_at and (max_uses is null or uses < max_uses);
    if not found then
      v_coupon := 'invalido';
    elsif not (p_plan = any (cc.plan_ids)) then
      v_coupon := 'outro_plano';
    else
      v_coupon := 'ok';
      if c.id is null or cc.percent_off > c.percent_off or (cc.enables_lifetime and not c.enables_lifetime and pl.campaign_only) then
        c := cc;
      end if;
    end if;
  end if;

  -- O vitalício só existe dentro de uma campanha que o libera
  if pl.campaign_only and (c.id is null or not c.enables_lifetime) then
    return jsonb_build_object('ok', false, 'error', 'fora_de_campanha', 'coupon', v_coupon);
  end if;

  v_price := pl.price_cents;
  if c.id is not null then
    v_price := greatest(100, round(pl.price_cents * (100 - c.percent_off) / 100.0)::int);
  end if;

  return jsonb_build_object(
    'ok', true,
    'plan', pl.id,
    'name', pl.name,
    'price_cents', v_price,
    'list_cents', pl.price_cents,
    'period_days', pl.period_days,
    'max_installments', pl.max_installments,
    'campaign_id', c.id,
    'campaign_title', c.title,
    'percent_off', coalesce(c.percent_off, 0),
    'ends_at', c.ends_at,
    'coupon', v_coupon
  );
end;
$$;
revoke all on function public.quote_plan(text, text) from public;
grant execute on function public.quote_plan(text, text) to anon, authenticated, service_role;

-- Refaz a assinatura a partir dos pagamentos aprovados. Idempotente: reembolso e
-- estorno (status diferente de approved) saem da conta. Cortesia não é mexida.
create or replace function public.recompute_subscription(p_user uuid)
returns public.subscriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_end timestamptz := null;
  v_plan text := null;
  v_last text := null;
  v_life boolean := false;
  s public.subscriptions;
begin
  select * into s from public.subscriptions where user_id = p_user;
  if found and s.provider = 'cortesia' then
    return s;
  end if;

  for r in
    select p.id, p.plan_id, p.approved_at, pl.period_days
    from public.payments p
    join public.plans pl on pl.id = p.plan_id
    where p.user_id = p_user and p.status = 'approved' and p.approved_at is not null
    order by p.approved_at
  loop
    if r.period_days is null then
      v_life := true;
      v_plan := r.plan_id;
      v_last := r.id;
    elsif not v_life then
      v_end := greatest(coalesce(v_end, r.approved_at), r.approved_at) + make_interval(days => r.period_days);
      v_plan := r.plan_id;
      v_last := r.id;
    end if;
  end loop;

  insert into public.subscriptions as t (user_id, status, plan, provider, provider_ref, current_period_end, updated_at)
  values (
    p_user,
    case when v_life or v_end > now() then 'active' when v_plan is null then 'free' else 'canceled' end,
    v_plan,
    case when v_plan is null then null else 'mercadopago' end,
    v_last,
    case when v_life then null else v_end end,
    now()
  )
  on conflict (user_id) do update set
    status = excluded.status,
    plan = excluded.plan,
    provider = excluded.provider,
    provider_ref = excluded.provider_ref,
    current_period_end = excluded.current_period_end,
    updated_at = now()
  returning * into s;
  return s;
end;
$$;
revoke all on function public.recompute_subscription(uuid) from public, anon, authenticated;
grant execute on function public.recompute_subscription(uuid) to service_role;

-- Grava o que o Mercado Pago informou sobre um pagamento e refaz a assinatura.
-- Confere se o valor pago cobre o valor do checkout. Só o servidor chama.
create or replace function public.register_payment(
  p_id text,
  p_checkout uuid,
  p_status text,
  p_amount_cents int,
  p_approved_at timestamptz,
  p_raw jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ck public.checkouts;
  v_old text;
  v_status text := p_status;
  s public.subscriptions;
begin
  select * into ck from public.checkouts where id = p_checkout;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'checkout_desconhecido');
  end if;
  -- Valor menor que o combinado não libera nada
  if v_status = 'approved' and p_amount_cents < ck.amount_cents then
    v_status := 'valor_divergente';
  end if;

  select status into v_old from public.payments where id = p_id;

  insert into public.payments (id, user_id, checkout_id, plan_id, amount_cents, status, approved_at, provider, raw, updated_at)
  values (p_id, ck.user_id, ck.id, ck.plan_id, p_amount_cents, v_status, p_approved_at, ck.provider, p_raw, now())
  on conflict (id) do update set
    status = excluded.status,
    approved_at = coalesce(excluded.approved_at, public.payments.approved_at),
    amount_cents = excluded.amount_cents,
    raw = excluded.raw,
    updated_at = now();

  -- Uso da campanha conta uma vez, quando o pagamento é aprovado
  if ck.campaign_id is not null and v_status = 'approved' and v_old is distinct from 'approved' then
    update public.campaigns set uses = uses + 1 where id = ck.campaign_id;
  end if;

  s := public.recompute_subscription(ck.user_id);
  return jsonb_build_object('ok', true, 'status', v_status, 'user_id', ck.user_id, 'subscription_status', s.status, 'period_end', s.current_period_end);
end;
$$;
revoke all on function public.register_payment(text, uuid, text, int, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.register_payment(text, uuid, text, int, timestamptz, jsonb) to service_role;

-- O acesso da pessoa logada agora: full (cobrança desligada), paid, trial ou free
create or replace function public.my_entitlement()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cfg public.app_config;
  s public.subscriptions;
  v_created timestamptz;
  v_trial_end timestamptz;
  v_paid boolean;
begin
  select * into cfg from public.app_config where id = 1;
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'sem_login');
  end if;
  select * into s from public.subscriptions where user_id = uid;
  select created_at into v_created from auth.users where id = uid;
  v_trial_end := greatest(v_created, coalesce(cfg.billing_started_at, now())) + make_interval(days => cfg.trial_days);
  v_paid := s.status = 'active' and (s.current_period_end is null or s.current_period_end > now());

  return jsonb_build_object(
    'ok', true,
    'billing_enabled', cfg.billing_enabled,
    'access', case when not cfg.billing_enabled then 'full' when coalesce(v_paid, false) then 'paid' when now() < v_trial_end then 'trial' else 'free' end,
    'plan', case when coalesce(v_paid, false) then s.plan end,
    'lifetime', coalesce(v_paid, false) and s.current_period_end is null,
    'courtesy', coalesce(v_paid, false) and s.provider = 'cortesia',
    'period_end', case when coalesce(v_paid, false) then s.current_period_end end,
    'trial_ends_at', v_trial_end,
    'free_missions', cfg.free_missions,
    'free_challenges', cfg.free_challenges,
    'server_time', now()
  );
end;
$$;
revoke all on function public.my_entitlement() from public, anon;
grant execute on function public.my_entitlement() to authenticated;
