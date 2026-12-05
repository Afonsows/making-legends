import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  buildPreference,
  parseNotification,
  paymentToRegister,
  signatureManifest,
  verifySignature,
  type PlanQuote,
} from '../../supabase/functions/_shared/mercadopago.ts';

const quote: PlanQuote = {
  ok: true,
  plan: 'anual',
  name: 'Anual',
  price_cents: 6293,
  list_cents: 8990,
  period_days: 365,
  max_installments: 6,
  campaign_id: null,
  campaign_title: null,
  percent_off: 30,
  ends_at: null,
  coupon: null,
};
const CK = '3f2b8c1e-1d2a-4b5c-9d8e-7f6a5b4c3d2e';

describe('preferência do Checkout Pro', () => {
  it('usa o preço do banco, o checkout como referência e volta para o app', () => {
    const p = buildPreference({ quote, checkoutId: CK, email: 'a@b.co', appUrl: 'https://app.test/', webhookUrl: 'https://x/functions/v1/mp-webhook', now: new Date('2026-12-05T12:00:00Z') });
    expect(p.items[0].unit_price).toBe(62.93);
    expect(p.items[0].title).toBe('Making Legends · Plano Anual');
    expect(p.external_reference).toBe(CK);
    expect(p.back_urls.success).toBe(`https://app.test/?pagamento=ok&checkout=${CK}`);
    expect(p.payment_methods.installments).toBe(6);
    expect(p.payment_methods.excluded_payment_types.map((t) => t.id)).toContain('ticket');
    expect(p.statement_descriptor.length).toBeLessThanOrEqual(13);
    expect(p.expiration_date_to).toBe('2026-12-06T12:00:00.000Z');
  });

  it('vitalício diz "para sempre" e sem e-mail não manda pagador', () => {
    const p = buildPreference({ quote: { ...quote, plan: 'vitalicio', name: 'Vitalício', period_days: null }, checkoutId: CK, appUrl: 'https://a', webhookUrl: 'https://w' });
    expect(p.items[0].description).toBe('acesso completo para sempre');
    expect('payer' in p).toBe(false);
  });
});

describe('notificação do Mercado Pago', () => {
  it('lê o formato novo (corpo) e o antigo (consulta)', () => {
    expect(parseNotification(new URL('https://x/?data.id=123&type=payment'), { type: 'payment', data: { id: '123' } })).toEqual({ type: 'payment', id: '123' });
    expect(parseNotification(new URL('https://x/?topic=payment&id=456'), {})).toEqual({ type: 'payment', id: '456' });
    expect(parseNotification(new URL('https://x/'), { topic: 'merchant_order', resource: 'https://api/merchant_orders/9' })).toEqual({ type: 'merchant_order', id: '9' });
  });

  it('recusa número de pagamento estranho', () => {
    expect(parseNotification(new URL('https://x/'), { type: 'payment', data: { id: '1;drop' } }).id).toBeNull();
  });

  it('confere a assinatura x-signature', async () => {
    const secret = 'segredo-de-teste';
    const manifest = signatureManifest('123', 'req-1', '1704908010');
    expect(manifest).toBe('id:123;request-id:req-1;ts:1704908010;');
    const v1 = createHmac('sha256', secret).update(manifest).digest('hex');
    expect(await verifySignature({ secret, header: `ts=1704908010,v1=${v1}`, requestId: 'req-1', dataId: '123' })).toBe(true);
    expect(await verifySignature({ secret, header: `ts=1704908010,v1=${v1}`, requestId: 'req-2', dataId: '123' })).toBe(false);
    expect(await verifySignature({ secret, header: null, requestId: 'req-1', dataId: '123' })).toBeNull();
  });
});

describe('pagamento para o banco', () => {
  it('converte o valor em centavos e guarda só o necessário', () => {
    const { checkout, args } = paymentToRegister({
      id: 987,
      status: 'approved',
      transaction_amount: 62.93,
      external_reference: CK,
      date_approved: '2026-12-05T12:01:00.000-03:00',
      payer: { email: 'segredo@ex.com', identification: { number: '123' } },
    });
    expect(checkout).toBe(CK);
    expect(args.p_id).toBe('mp:987');
    expect(args.p_amount_cents).toBe(6293);
    expect(args.p_status).toBe('approved');
    expect(JSON.stringify(args.p_raw)).not.toContain('segredo');
  });

  it('sem referência de checkout válida não registra', () => {
    expect(paymentToRegister({ id: 1, external_reference: 'qualquer' }).checkout).toBeNull();
  });
});
