// POST /functions/v1/push-reminders  (publicado sem exigir JWT: cada modo confere a própria autorização)
//  - {"mode":"cron"} com o cabeçalho x-cron-secret: o pg_cron chama a cada 5 minutos quando alguém
//    está no horário. claim_push_reminders devolve os lembretes e já os marca como enviados.
//  - {"mode":"test","endpoint":"..."} com o JWT da pessoa: manda "Lembretes ativados" para o aparelho
//    dela (é a confirmação de que o push funciona de ponta a ponta).
// Segredos: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_CRON_SECRET (o mesmo do Vault) e, opcional, VAPID_SUBJECT.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendPush, type PushResult, type VapidKeys } from '../_shared/webpush.ts';
import { reminderMessage, type ReminderRow } from '../_shared/reminders.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Comparação que não vaza o segredo pelo tempo de resposta */
function sameSecret(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;
const ok = (r: PushResult) => r.status >= 200 && r.status < 300;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'metodo' }, 405);

  const vapid: VapidKeys = { publicKey: Deno.env.get('VAPID_PUBLIC_KEY') || '', privateKey: Deno.env.get('VAPID_PRIVATE_KEY') || '' };
  if (!vapid.publicKey || !vapid.privateKey) return json({ error: 'nao_configurado' }, 503);
  const subject = Deno.env.get('VAPID_SUBJECT') || 'https://making-legends.vercel.app';
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const body = (await req.json().catch(() => ({}))) as { mode?: unknown; endpoint?: unknown; morning?: unknown; evening?: unknown };

  // ── Teste: a pessoa acabou de ligar os lembretes neste aparelho ──
  if (body.mode === 'test') {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: auth } = await admin.auth.getUser(jwt);
    const user = auth?.user;
    if (!user) return json({ error: 'sem_login' }, 401);
    const endpoint = String(body.endpoint || '').slice(0, 1000);
    const { data: sub } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('endpoint', endpoint).eq('user_id', user.id).maybeSingle();
    if (!sub) return json({ error: 'inscricao' }, 404);

    const m = String(body.morning || '');
    const e = String(body.evening || '');
    const when = TIME.test(m) && TIME.test(e) ? `às ${m} e às ${e}` : 'nos horários que você escolheu';
    const res = await sendPush(
      sub,
      JSON.stringify({ title: 'Lembretes ativados', body: `O Sistema vai te chamar ${when}, mesmo com o app fechado.`, tag: 'ml-teste', url: '/' }),
      vapid,
      subject,
      { ttl: 600, urgency: 'high' }
    );
    if (res.gone) await admin.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    else await admin.from('push_subscriptions').update({ last_status: res.status, last_sent_at: new Date().toISOString() }).eq('endpoint', sub.endpoint);
    return json({ ok: ok(res), status: res.status, detail: ok(res) ? undefined : res.detail });
  }

  // ── Agendamento: lembretes de quem está no horário ──
  if (!sameSecret(req.headers.get('x-cron-secret') || '', Deno.env.get('PUSH_CRON_SECRET') || '')) return json({ error: 'nao_autorizado' }, 401);

  const { data, error } = await admin.rpc('claim_push_reminders', { p_window_min: 60 });
  if (error) return json({ error: 'banco', detail: error.message }, 500);
  const rows = (data || []) as (ReminderRow & { failures: number })[];

  const tally = { claimed: rows.length, sent: 0, skipped: 0, gone: 0, failed: 0 };
  const queue = [...rows];
  const worker = async () => {
    for (let row = queue.shift(); row; row = queue.shift()) {
      const msg = reminderMessage(row);
      if (!msg) {
        tally.skipped++;
        continue;
      }
      const res = await sendPush(row, JSON.stringify(msg), vapid, subject, { ttl: 2 * 3600, topic: row.slot === 'morning' ? 'manha' : 'noite' });
      if (res.gone) {
        tally.gone++;
        await admin.from('push_subscriptions').delete().eq('endpoint', row.endpoint);
        continue;
      }
      if (ok(res)) tally.sent++;
      else {
        tally.failed++;
        console.warn('push falhou', res.status, res.detail);
      }
      await admin
        .from('push_subscriptions')
        .update({ last_status: res.status, last_sent_at: new Date().toISOString(), failures: ok(res) ? 0 : (row.failures || 0) + 1 })
        .eq('endpoint', row.endpoint);
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, rows.length) }, worker));
  return json({ ok: true, ...tally });
});
