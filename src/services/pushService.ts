import { supabase } from './supabase';

/**
 * Web Push: lembretes com o app fechado.
 * Cada aparelho que liga os lembretes se inscreve e grava a inscrição em
 * push_subscriptions (com o fuso). A Edge Function push-reminders, chamada pelo
 * pg_cron, manda os lembretes nos horários do perfil (migração 20261208000000).
 * A chave pública não é segredo: vai para todo navegador que se inscreve.
 */
const VAPID_PUBLIC_KEY =
  (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ||
  'BAKJtBRZcHmTA8bn5KpkRGaNADU-DrXRcLUIKYwqe_e93G1WmoHIu63ftYblWgF10Kip1DXqPhvapqjIGi9oAYU';

/** Guarda neste aparelho que o push está ativo (os lembretes locais ficam quietos) */
const KEY = 'ml-push';
interface PushLocal {
  endpoint: string;
  /** Dia da última conferência com o servidor (YYYY-MM-DD) */
  checkedOn?: string;
}
const readLocal = (): PushLocal | null => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null') as PushLocal | null;
    return v && typeof v.endpoint === 'string' ? v : null;
  } catch {
    return null;
  }
};
const writeLocal = (v: PushLocal | null) => {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v));
    else localStorage.removeItem(KEY);
  } catch {
    /* modo privado */
  }
};
const today = () => new Date().toLocaleDateString('en-CA');

export const pushConfigured = (): boolean =>
  Boolean(VAPID_PUBLIC_KEY) && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** Este aparelho recebe os lembretes pelo servidor (então o lembrete local não precisa sair) */
export const isPushActiveHere = (): boolean =>
  pushConfigured() && Notification.permission === 'granted' && readLocal() !== null;

function base64UrlToBytes(base64: string): Uint8Array {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Espera o service worker por até 5 s (sem ele, como no modo de desenvolvimento, não trava a tela) */
const swReady = (): Promise<ServiceWorkerRegistration | null> =>
  Promise.race([navigator.serviceWorker.ready, new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000))]);

const sameKey = (a: ArrayBuffer | null | undefined, b: Uint8Array): boolean => {
  if (!a || a.byteLength !== b.length) return false;
  const x = new Uint8Array(a);
  return x.every((v, i) => v === b[i]);
};

export type PushSubscribeResult = { ok: true; endpoint: string } | { ok: false; reason: 'sem_suporte' | 'sem_login' | 'sem_permissao' | 'erro' };

/** Inscreve este aparelho e guarda a inscrição (os horários seguem os do perfil; aqui vai o fuso). */
export async function subscribeToPush(reminderTimes: { morning: string; evening: string }): Promise<PushSubscribeResult> {
  if (!pushConfigured()) return { ok: false, reason: 'sem_suporte' };
  if (Notification.permission !== 'granted') return { ok: false, reason: 'sem_permissao' };
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return { ok: false, reason: 'sem_login' };
    const key = base64UrlToBytes(VAPID_PUBLIC_KEY);
    const reg = await swReady();
    if (!reg) return { ok: false, reason: 'sem_suporte' };
    let sub = await reg.pushManager.getSubscription();
    // Inscrição feita com outra chave (chaves trocadas no servidor): refaz
    if (sub && !sameKey(sub.options?.applicationServerKey, key)) {
      await sub.unsubscribe().catch(() => undefined);
      sub = null;
    }
    sub = sub || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource }));
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return { ok: false, reason: 'erro' };
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        endpoint: json.endpoint,
        user_id: userId,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
        user_agent: navigator.userAgent.slice(0, 200),
        reminder_times: { ...reminderTimes, tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
        failures: 0,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    );
    if (error) return { ok: false, reason: 'erro' };
    writeLocal({ endpoint: json.endpoint, checkedOn: today() });
    return { ok: true, endpoint: json.endpoint };
  } catch {
    return { ok: false, reason: 'erro' };
  }
}

/** Pede ao servidor um push de confirmação ("Lembretes ativados") para este aparelho */
export async function sendTestPush(endpoint: string, times: { morning: string; evening: string }): Promise<boolean> {
  try {
    const { data, error } = await supabase.functions.invoke('push-reminders', { body: { mode: 'test', endpoint, ...times } });
    return !error && (data as { ok?: boolean } | null)?.ok === true;
  } catch {
    return false;
  }
}

/**
 * Na abertura do app (uma vez por dia): com os lembretes ligados e a permissão dada,
 * confere a inscrição no servidor. Assim quem ligou os lembretes antes do push
 * existir passa a receber, e uma inscrição trocada pelo navegador é atualizada.
 */
export async function ensurePushSubscription(settings: { enabled: boolean; morningTime: string; eveningTime: string }): Promise<void> {
  if (!pushConfigured()) return;
  if (!settings.enabled || Notification.permission !== 'granted') {
    if (Notification.permission !== 'granted') writeLocal(null);
    return;
  }
  if (readLocal()?.checkedOn === today()) return;
  await subscribeToPush({ morning: settings.morningTime, evening: settings.eveningTime });
}

/** Cancela a inscrição deste aparelho (lembretes desligados ou saída da conta). */
export async function unsubscribeFromPush(): Promise<void> {
  writeLocal(null);
  if (!pushConfigured()) return;
  try {
    const reg = await swReady();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (!sub) return;
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  } catch {
    /* sem rede: a inscrição expira sozinha no servidor de push */
  }
}
