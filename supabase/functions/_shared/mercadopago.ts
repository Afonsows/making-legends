// Peças puras do Mercado Pago, usadas pelas Edge Functions (Deno) e pelos testes (Vitest).
// Nada aqui depende de Deno nem do Supabase.

export const MP_API = 'https://api.mercadopago.com';

/** Preço calculado pelo banco (public.quote_plan) */
export interface PlanQuote {
  ok: boolean;
  error?: string;
  plan: string;
  name: string;
  price_cents: number;
  list_cents: number;
  period_days: number | null;
  max_installments: number;
  campaign_id: string | null;
  campaign_title: string | null;
  percent_off: number;
  ends_at: string | null;
  coupon: 'ok' | 'invalido' | 'outro_plano' | null;
}

const PERIOD_TEXT = (days: number | null) =>
  days === null ? 'acesso completo para sempre' : days >= 365 ? '12 meses de acesso completo' : `${days} dias de acesso completo`;

/** Corpo da preferência do Checkout Pro: um item, Pix e cartão, sem boleto */
export function buildPreference(input: {
  quote: PlanQuote;
  checkoutId: string;
  email?: string | null;
  appUrl: string;
  webhookUrl: string;
  now?: Date;
}) {
  const { quote, checkoutId, email, appUrl, webhookUrl } = input;
  const now = input.now ?? new Date();
  const back = (status: string) => `${appUrl.replace(/\/+$/, '')}/?pagamento=${status}&checkout=${checkoutId}`;
  return {
    items: [
      {
        id: quote.plan,
        title: `Making Legends · Plano ${quote.name}`,
        description: PERIOD_TEXT(quote.period_days),
        category_id: 'services',
        quantity: 1,
        currency_id: 'BRL',
        unit_price: Math.round(quote.price_cents) / 100,
      },
    ],
    ...(email ? { payer: { email } } : {}),
    external_reference: checkoutId,
    notification_url: webhookUrl,
    back_urls: { success: back('ok'), pending: back('pendente'), failure: back('falhou') },
    auto_return: 'approved',
    statement_descriptor: 'MAKINGLEGENDS',
    payment_methods: {
      installments: Math.max(1, quote.max_installments || 1),
      excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }],
    },
    metadata: { checkout_id: checkoutId, plan: quote.plan },
    expires: true,
    expiration_date_from: now.toISOString(),
    expiration_date_to: new Date(now.getTime() + 24 * 3600 * 1000).toISOString(),
  };
}

/** Qual pagamento a notificação aponta (formato novo "webhook" e o antigo "IPN") */
export function parseNotification(url: URL, body: unknown): { type: string | null; id: string | null } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const data = (b.data && typeof b.data === 'object' ? b.data : {}) as Record<string, unknown>;
  const type = String(b.type ?? b.topic ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? '') || null;
  const raw = data.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? (typeof b.resource === 'string' ? b.resource.split('/').pop() : null);
  const id = raw === null || raw === undefined ? null : String(raw);
  return { type, id: id && /^\d{1,24}$/.test(id) ? id : null };
}

/** Texto que o Mercado Pago assina no cabeçalho x-signature (só as partes presentes) */
export function signatureManifest(dataId: string | null, requestId: string | null, ts: string | null): string {
  let m = '';
  if (dataId) m += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  if (requestId) m += `request-id:${requestId};`;
  if (ts) m += `ts:${ts};`;
  return m;
}

export function parseSignatureHeader(header: string | null): { ts: string | null; v1: string | null } {
  const out: { ts: string | null; v1: string | null } = { ts: null, v1: null };
  for (const part of (header || '').split(',')) {
    const [k, v] = part.split('=').map((s) => s.trim());
    if (k === 'ts') out.ts = v || null;
    if (k === 'v1') out.v1 = v || null;
  }
  return out;
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function hmacSha256Hex(secret: string, text: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}

/** Confere a assinatura. Sem cabeçalho: null (quem decide é o chamador). */
export async function verifySignature(input: {
  secret: string;
  header: string | null;
  requestId: string | null;
  dataId: string | null;
}): Promise<boolean | null> {
  const { ts, v1 } = parseSignatureHeader(input.header);
  if (!ts || !v1) return null;
  const expected = await hmacSha256Hex(input.secret, signatureManifest(input.dataId, input.requestId, ts));
  if (expected.length !== v1.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ v1.toLowerCase().charCodeAt(i);
  return diff === 0;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O que vai para public.register_payment, a partir do pagamento lido na API do Mercado Pago */
export function paymentToRegister(p: Record<string, unknown>) {
  const checkout = typeof p.external_reference === 'string' && UUID.test(p.external_reference) ? p.external_reference : null;
  const amount = Math.round(Number(p.transaction_amount ?? 0) * 100);
  return {
    checkout,
    args: {
      p_id: `mp:${p.id}`,
      p_checkout: checkout,
      p_status: String(p.status ?? 'unknown'),
      p_amount_cents: Number.isFinite(amount) ? amount : 0,
      p_approved_at: typeof p.date_approved === 'string' ? p.date_approved : null,
      // Só o necessário para conferência; nada de dados do pagador
      p_raw: {
        id: p.id,
        status: p.status,
        status_detail: p.status_detail,
        payment_method_id: p.payment_method_id,
        payment_type_id: p.payment_type_id,
        transaction_amount: p.transaction_amount,
        installments: p.installments,
        date_created: p.date_created,
        date_approved: p.date_approved,
        live_mode: p.live_mode,
      },
    },
  };
}
