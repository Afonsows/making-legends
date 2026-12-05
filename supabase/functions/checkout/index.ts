// POST /functions/v1/checkout  { plan: 'mensal' | 'anual' | 'vitalicio', coupon?: string }
// Pessoa logada (JWT do Supabase). Calcula o preço no banco, registra o checkout e
// cria a preferência do Checkout Pro do Mercado Pago. Devolve { url } para abrir o pagamento.
// Segredos: MP_ACCESS_TOKEN (Mercado Pago → Suas integrações → Credenciais) e APP_URL.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildPreference, MP_API, type PlanQuote } from '../_shared/mercadopago.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'metodo' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: auth, error: authError } = await admin.auth.getUser(jwt);
  const user = auth?.user;
  if (authError || !user) return json({ error: 'sem_login' }, 401);

  const body = (await req.json().catch(() => ({}))) as { plan?: unknown; coupon?: unknown };
  const plan = String(body.plan || '').slice(0, 30);
  const coupon = body.coupon ? String(body.coupon).slice(0, 40) : null;

  const { data: cfg } = await admin.from('app_config').select('billing_enabled').eq('id', 1).single();
  if (!cfg?.billing_enabled) return json({ error: 'cobranca_desligada' }, 409);
  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!token) return json({ error: 'nao_configurado' }, 503);

  const { data: quote, error: quoteError } = await admin.rpc('quote_plan', { p_plan: plan, p_coupon: coupon });
  const q = quote as PlanQuote | null;
  if (quoteError || !q?.ok) return json({ error: q?.error || 'plano', coupon: q?.coupon ?? null }, 400);

  const { data: ck, error: ckError } = await admin
    .from('checkouts')
    .insert({ user_id: user.id, plan_id: q.plan, campaign_id: q.campaign_id, amount_cents: q.price_cents })
    .select('id')
    .single();
  if (ckError || !ck) {
    console.error('checkout insert', ckError);
    return json({ error: 'checkout' }, 500);
  }

  const preference = buildPreference({
    quote: q,
    checkoutId: ck.id,
    email: user.email,
    appUrl: Deno.env.get('APP_URL') || 'https://making-legends.vercel.app',
    webhookUrl: `${supabaseUrl}/functions/v1/mp-webhook`,
  });
  const res = await fetch(`${MP_API}/checkout/preferences`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': ck.id },
    body: JSON.stringify(preference),
  });
  const pref = (await res.json().catch(() => ({}))) as { id?: string; init_point?: string; sandbox_init_point?: string; message?: string };
  if (!res.ok || !pref.init_point) {
    console.error('mercadopago preference', res.status, pref?.message);
    return json({ error: 'mercadopago' }, 502);
  }
  await admin.from('checkouts').update({ provider_ref: pref.id ?? null }).eq('id', ck.id);

  // Credencial de teste abre o checkout de teste
  const url = token.startsWith('TEST-') && pref.sandbox_init_point ? pref.sandbox_init_point : pref.init_point;
  return json({ url, checkout_id: ck.id, price_cents: q.price_cents });
});
