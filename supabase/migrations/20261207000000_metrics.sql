-- ─────────────────────────────────────────────────────────────
-- PORTÃO B — painel de métricas (só o dono) e a pergunta de quem
-- termina o teste sem assinar
-- ─────────────────────────────────────────────────────────────
-- Nada de rastreador de terceiros: as métricas saem do que o app já
-- sincroniza. "Usou o app num dia" = ganhou XP naquele dia (o _dayLog do
-- perfil). Quem usa sem conta não aparece, porque nada dele vai para a nuvem.

-- Quem vê o painel. Sem políticas: só as funções abaixo leem.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

-- O dono é a conta com o vitalício de cortesia (migração 20261206000000)
insert into public.admins (user_id)
select user_id from public.subscriptions where provider = 'cortesia'
on conflict do nothing;

create or replace function public.am_i_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.am_i_admin() from public, anon;
grant execute on function public.am_i_admin() to authenticated;

-- Resposta de quem termina o teste sem assinar (uma por pessoa)
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('fim_do_teste')),
  reason text not null check (reason in ('preco', 'pouco_uso', 'faltou_recurso', 'dificil', 'outro_app', 'so_testando', 'outro')),
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (user_id, kind)
);
alter table public.feedback enable row level security;

drop policy if exists "feedback: insere a própria" on public.feedback;
create policy "feedback: insere a própria" on public.feedback
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "feedback: lê a própria" on public.feedback;
create policy "feedback: lê a própria" on public.feedback
  for select to authenticated using (user_id = auth.uid());

-- Painel: tudo num JSON só. Os donos (tabela admins) ficam fora das contas.
-- Retenção por janela, contando só quem já passou da janela inteira:
--   dia 1 = usou no dia seguinte ao cadastro
--   dia 7 = usou em algum dia entre o 7º e o 13º
--   dia 30 = usou em algum dia entre o 30º e o 36º
create or replace function public.admin_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tz constant text := 'America/Sao_Paulo';
  today date := (now() at time zone tz)::date;
  cfg public.app_config;
  out jsonb;
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'sem_permissao');
  end if;
  select * into cfg from public.app_config where id = 1;

  with people as (
    select
      u.id,
      u.created_at,
      (u.created_at at time zone tz)::date as signup,
      coalesce(p.has_completed_onboarding, false) as onboarded,
      coalesce(p.current_streak, 0) as streak,
      coalesce(p.best_streak, 0) as best,
      case when jsonb_typeof(p.avatar_config -> '_dayLog') = 'object' then p.avatar_config -> '_dayLog' else '{}'::jsonb end as daylog,
      greatest(u.created_at, coalesce(cfg.billing_started_at, now())) + make_interval(days => cfg.trial_days) as trial_end
    from auth.users u
    left join public.profiles p on p.id = u.id
    where not exists (select 1 from public.admins a where a.user_id = u.id)
  ),
  days as (
    select pe.id, pe.signup, e.key::date as day, coalesce((e.value ->> 'completed')::boolean, false) as done
    from people pe, jsonb_each(pe.daylog) e
    where e.key ~ '^\d{4}-\d{2}-\d{2}$' and coalesce((e.value ->> 'xpEarned')::numeric, 0) > 0
  ),
  paid as (
    select s.user_id
    from public.subscriptions s
    where s.status = 'active' and coalesce(s.provider, '') <> 'cortesia'
      and (s.current_period_end is null or s.current_period_end > now())
      and not exists (select 1 from public.admins a where a.user_id = s.user_id)
  ),
  ever_paid as (
    select distinct p.user_id from public.payments p
    where p.status = 'approved' and p.user_id is not null
      and not exists (select 1 from public.admins a where a.user_id = p.user_id)
  ),
  ret as (
    select
      w.label,
      count(*) filter (where pe.signup + w.b < today) as eligible,
      count(*) filter (
        where pe.signup + w.b < today
          and exists (select 1 from days d where d.id = pe.id and d.day - pe.signup between w.a and w.b)
      ) as kept
    from people pe
    cross join (values ('d1', 1, 1), ('d7', 7, 13), ('d30', 30, 36)) as w(label, a, b)
    group by w.label
  ),
  weeks as (
    select gs::date as week_start,
      (select count(*) from people pe where pe.signup >= gs::date and pe.signup < gs::date + 7) as signups
    from generate_series(date_trunc('week', today::timestamp) - interval '7 weeks', date_trunc('week', today::timestamp), interval '1 week') gs
  )
  select jsonb_build_object(
    'ok', true,
    'generated_at', now(),
    'today', today,
    'billing_enabled', cfg.billing_enabled,
    'billing_started_at', cfg.billing_started_at,
    'accounts', (select count(*) from people),
    'onboarded', (select count(*) from people where onboarded),
    'with_active_day', (select count(distinct id) from days),
    'with_done_day', (select count(distinct id) from days where done),
    'with_7_done_days', (select count(*) from (select id from days where done group by id having count(*) >= 7) x),
    'active_today', (select count(distinct id) from days where day = today),
    'active_7d', (select count(distinct id) from days where day > today - 7 and day <= today),
    'active_30d', (select count(distinct id) from days where day > today - 30 and day <= today),
    'avg_streak_active', (
      select coalesce(round(avg(pe.streak)::numeric, 1), 0) from people pe
      where exists (select 1 from days d where d.id = pe.id and d.day > today - 7)
    ),
    'best_streak', (select coalesce(max(best), 0) from people),
    'retention', (select coalesce(jsonb_object_agg(label, jsonb_build_object('eligible', eligible, 'kept', kept)), '{}'::jsonb) from ret),
    'signups_by_week', (select coalesce(jsonb_agg(jsonb_build_object('week', week_start, 'n', signups) order by week_start), '[]'::jsonb) from weeks),
    'in_trial', case when cfg.billing_enabled then (
      select count(*) from people pe where pe.trial_end > now() and pe.id not in (select user_id from paid)
    ) else 0 end,
    'trial_ended', case when cfg.billing_enabled then (select count(*) from people pe where pe.trial_end <= now()) else 0 end,
    'trial_ended_paid', case when cfg.billing_enabled then (
      select count(*) from people pe where pe.trial_end <= now() and pe.id in (select user_id from ever_paid)
    ) else 0 end,
    'paying_now', (select count(*) from paid),
    'paying_by_plan', (
      select coalesce(jsonb_object_agg(plan, n), '{}'::jsonb) from (
        select coalesce(s.plan, '?') as plan, count(*) as n from public.subscriptions s
        where s.user_id in (select user_id from paid) group by 1
      ) x
    ),
    'revenue_cents', (
      select coalesce(sum(amount_cents), 0) from public.payments
      where status = 'approved' and (user_id is null or user_id not in (select user_id from public.admins))
    ),
    'revenue_30d_cents', (
      select coalesce(sum(amount_cents), 0) from public.payments
      where status = 'approved' and approved_at > now() - interval '30 days'
        and (user_id is null or user_id not in (select user_id from public.admins))
    ),
    'payments_approved', (
      select count(*) from public.payments
      where status = 'approved' and (user_id is null or user_id not in (select user_id from public.admins))
    ),
    'refunds', (
      select count(*) from public.payments
      where status in ('refunded', 'charged_back') and (user_id is null or user_id not in (select user_id from public.admins))
    ),
    'waitlist', (select count(*) from public.waitlist),
    'waitlist_7d', (select count(*) from public.waitlist where created_at > now() - interval '7 days'),
    'waitlist_sources', (
      select coalesce(jsonb_object_agg(src, n), '{}'::jsonb) from (
        select coalesce(nullif(source, ''), 'direto') as src, count(*) as n from public.waitlist group by 1 order by 2 desc limit 6
      ) x
    ),
    'exit_reasons', (
      select coalesce(jsonb_object_agg(reason, n), '{}'::jsonb) from (
        select reason, count(*) as n from public.feedback where kind = 'fim_do_teste' group by 1
      ) x
    ),
    'exit_comments', (
      select coalesce(jsonb_agg(jsonb_build_object('reason', reason, 'comment', comment, 'at', created_at) order by created_at desc), '[]'::jsonb)
      from (
        select reason, comment, created_at from public.feedback
        where kind = 'fim_do_teste' and comment is not null and comment <> ''
        order by created_at desc limit 10
      ) x
    )
  ) into out;
  return out;
end;
$$;
revoke all on function public.admin_metrics() from public, anon;
grant execute on function public.admin_metrics() to authenticated;
