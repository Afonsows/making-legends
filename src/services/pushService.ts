import { supabase } from './supabase';

/**
 * Web Push (lembretes com o app fechado) — BASE PRONTA, DESLIGADA.
 * Liga sozinho quando a Vercel tiver VITE_VAPID_PUBLIC_KEY e o banco tiver a
 * tabela push_subscriptions (migração 20261205000400). O envio em si é de uma
 * Edge Function agendada com a chave privada (ver supabase/README.md).
 */
const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) || '';

export const pushConfigured = (): boolean =>
  Boolean(VAPID_PUBLIC_KEY) && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

function base64UrlToBytes(base64: string): Uint8Array {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Inscreve este aparelho e guarda a inscrição (com os horários dos lembretes). */
export async function subscribeToPush(reminderTimes: { morning: string; evening: string }): Promise<boolean> {
  if (!pushConfigured()) return false;
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return false;
    const reg = await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ||
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(VAPID_PUBLIC_KEY) as BufferSource }));
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return false;
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        endpoint: json.endpoint,
        user_id: userId,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
        user_agent: navigator.userAgent.slice(0, 200),
        reminder_times: { ...reminderTimes, tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    );
    return !error;
  } catch {
    return false;
  }
}

/** Cancela a inscrição deste aparelho. */
export async function unsubscribeFromPush(): Promise<void> {
  if (!pushConfigured()) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  } catch {
    /* sem rede: a inscrição expira sozinha no servidor de push */
  }
}
