// POST /functions/v1/mp-webhook  (chamado pelo Mercado Pago; publicado sem exigir JWT)
// A notificação só diz o número do pagamento: os dados vêm sempre da API do Mercado Pago,
// com a nossa credencial, então uma notificação falsa não libera nada.
// Com MP_WEBHOOK_SECRET definido, a assinatura x-signature também é conferida.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { MP_API, parseNotification, paymentToRegister, verifySignature } from '../_shared/mercadopago.ts';

const text = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST' && req.method !== 'GET') return text('metodo', 405);
  const url = new URL(req.url);
  const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const { type, id } = parseNotification(url, body);
  if (type !== 'payment' || !id) return text('ignorado');

  const secret = Deno.env.get('MP_WEBHOOK_SECRET');
  if (secret) {
    const ok = await verifySignature({
      secret,
      header: req.headers.get('x-signature'),
      requestId: req.headers.get('x-request-id'),
      dataId: url.searchParams.get('data.id'),
    });
    if (ok === false) return text('assinatura', 401);
  }

  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!token) return text('nao_configurado', 503);

  const res = await fetch(`${MP_API}/v1/payments/${id}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) return text('pagamento_desconhecido');
  if (!res.ok) return text('mercadopago', 502); // o Mercado Pago tenta de novo
  const payment = (await res.json()) as Record<string, unknown>;

  const { checkout, args } = paymentToRegister(payment);
  if (!checkout) return text('sem_referencia');

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data, error } = await admin.rpc('register_payment', args);
  if (error) {
    console.error('register_payment', error.message);
    return text('erro', 500);
  }
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
});
