-- ─────────────────────────────────────────────────────────────
-- LEMBRETES COM O APP FECHADO (Web Push, Portão B)
-- ─────────────────────────────────────────────────────────────
-- A cada 5 minutos o pg_cron chama a Edge Function push-reminders, mas só
-- quando alguém está no horário. A função pede a lista a claim_push_reminders,
-- que já marca o lembrete como enviado (nunca sai duas vezes no mesmo dia),
-- e manda a mensagem criptografada para o aparelho.
-- Os horários são os do perfil (os mesmos em todos os aparelhos da pessoa); o
-- fuso é o do aparelho que se inscreveu.

alter table public.push_subscriptions
  add column if not exists last_morning_on date,
  add column if not exists last_evening_on date,
  add column if not exists last_sent_at timestamptz,
  add column if not exists last_status integer,
  add column if not exists failures integer not null default 0;

-- Quem está no horário agora: até p_window_min minutos depois do horário marcado,
-- e só se o lembrete daquele dia ainda não saiu. "Dia" = a data do horário marcado
-- (um lembrete às 23h50 que sai 00h05 ainda conta para a véspera).
create or replace function public.push_due(p_window_min integer default 60)
returns table (endpoint text, slot text, slot_date date)
language sql
stable
security definer
set search_path = ''
as $$
  with base as (
    select s.endpoint, s.last_morning_on, s.last_evening_on,
      p.notification_settings ->> 'morningTime' as mt,
      p.notification_settings ->> 'eveningTime' as et,
      (now() at time zone coalesce(z.name, 'America/Sao_Paulo')) as lt
    from public.push_subscriptions s
    join public.profiles p on p.id = s.user_id
    left join pg_catalog.pg_timezone_names z on z.name = s.reminder_times ->> 'tz'
    where p.has_completed_onboarding
      and coalesce((p.notification_settings ->> 'enabled')::boolean, false)
      and s.failures < 10
  ),
  slots as (
    select b.endpoint, x.slot, b.lt,
      case when x.slot = 'morning' then b.last_morning_on else b.last_evening_on end as last_on,
      mod(mod(floor(extract(epoch from (b.lt::time - x.t::time)) / 60)::integer, 1440) + 1440, 1440) as late_min
    from base b
    cross join lateral (values ('morning', b.mt), ('evening', b.et)) as x(slot, t)
    where x.t ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]$'
  )
  select s.endpoint, s.slot, (s.lt - make_interval(mins => s.late_min))::date
  from slots s
  where s.late_min < p_window_min
    and (s.last_on is null or s.last_on < (s.lt - make_interval(mins => s.late_min))::date);
$$;

-- Pega os lembretes devidos e marca como enviados (duas chamadas ao mesmo tempo
-- não pegam o mesmo lembrete: o update confere a data de novo com a linha travada)
create or replace function public.claim_push_reminders(p_window_min integer default 60)
returns table (
  endpoint text, p256dh text, auth text, user_id uuid, slot text, local_date date,
  streak integer, day jsonb, pending integer, total integer, failures integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  return query
  with due as (select d.endpoint, d.slot_date from public.push_due(p_window_min) d where d.slot = 'morning'),
  claimed as (
    update public.push_subscriptions s set last_morning_on = d.slot_date
    from due d
    where s.endpoint = d.endpoint and (s.last_morning_on is null or s.last_morning_on < d.slot_date)
    returning s.endpoint, s.p256dh, s.auth, s.user_id, d.slot_date, s.failures
  )
  select c.endpoint, c.p256dh, c.auth, c.user_id, 'morning'::text, c.slot_date,
    p.current_streak, p.avatar_config -> '_dayLog' -> (c.slot_date::text),
    (select count(*) from public.missions m where m.user_id = c.user_id and not (m.completed_dates ? c.slot_date::text))::integer,
    (select count(*) from public.missions m where m.user_id = c.user_id)::integer,
    c.failures
  from claimed c join public.profiles p on p.id = c.user_id;

  return query
  with due as (select d.endpoint, d.slot_date from public.push_due(p_window_min) d where d.slot = 'evening'),
  claimed as (
    update public.push_subscriptions s set last_evening_on = d.slot_date
    from due d
    where s.endpoint = d.endpoint and (s.last_evening_on is null or s.last_evening_on < d.slot_date)
    returning s.endpoint, s.p256dh, s.auth, s.user_id, d.slot_date, s.failures
  )
  select c.endpoint, c.p256dh, c.auth, c.user_id, 'evening'::text, c.slot_date,
    p.current_streak, p.avatar_config -> '_dayLog' -> (c.slot_date::text),
    (select count(*) from public.missions m where m.user_id = c.user_id and not (m.completed_dates ? c.slot_date::text))::integer,
    (select count(*) from public.missions m where m.user_id = c.user_id)::integer,
    c.failures
  from claimed c join public.profiles p on p.id = c.user_id;
end;
$$;

-- Só o servidor (service_role e o próprio banco) chama
revoke all on function public.push_due(integer) from public, anon, authenticated;
revoke all on function public.claim_push_reminders(integer) from public, anon, authenticated;
grant execute on function public.claim_push_reminders(integer) to service_role;

-- Agendamento. O segredo que a função confere fica no Vault (push_cron_secret),
-- criado à parte para não ficar escrito aqui.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'push-reminders',
  '*/5 * * * *',
  $job$
  select net.http_post(
    url := 'https://fqpgfnowhpgninqlnsgv.supabase.co/functions/v1/push-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')
    ),
    body := '{"mode":"cron"}'::jsonb,
    timeout_milliseconds := 25000
  )
  where exists (select 1 from vault.decrypted_secrets where name = 'push_cron_secret')
    and exists (select 1 from public.push_due(60));
  $job$
);

-- O histórico do agendador cresce 288 linhas por dia: guarda só a última semana
select cron.schedule(
  'limpa-historico-cron',
  '17 4 * * *',
  $job$ delete from cron.job_run_details where end_time < now() - interval '7 days' $job$
);
