import { describe, expect, it } from 'vitest';
import { REGUA, evaluateRegua, exitReasonLabel, parseMetrics, pct, pctLabel, shortDay } from '../core/metrics';
import { detectPlatform, isInAppBrowser, shouldShowInstallCard } from '../utils/install';

// Formato devolvido por public.admin_metrics (conferido no banco em 05/12/2026)
const raw = {
  ok: true,
  generated_at: '2026-12-05T18:20:21Z',
  billing_enabled: true,
  billing_started_at: '2026-10-01T00:00:00Z',
  accounts: 400,
  onboarded: 380,
  with_active_day: 300,
  with_done_day: 250,
  with_7_done_days: 120,
  active_today: 90,
  active_7d: 160,
  active_30d: 220,
  avg_streak_active: 4.5,
  best_streak: 41,
  retention: { d1: { kept: 200, eligible: 390 }, d7: { kept: 120, eligible: 360 }, d30: { kept: 40, eligible: 300 } },
  signups_by_week: [
    { week: '2026-10-12', n: 30 },
    { week: '2026-10-19', n: 55 },
  ],
  in_trial: 20,
  trial_ended: 300,
  trial_ended_paid: 15,
  paying_now: 14,
  paying_by_plan: { mensal: 9, anual: 5 },
  revenue_cents: 300000,
  revenue_30d_cents: 90000,
  payments_approved: 20,
  refunds: 1,
  waitlist: 50,
  waitlist_7d: 4,
  waitlist_sources: { planos: 30, direto: 20 },
  exit_reasons: { preco: 3 },
  exit_comments: [{ reason: 'preco', comment: 'caro', at: '2026-12-01T00:00:00Z' }],
};

describe('painel de métricas', () => {
  it('lê o JSON do servidor e recusa sem permissão', () => {
    const m = parseMetrics(raw)!;
    expect(m.accounts).toBe(400);
    expect(m.retention.d30).toEqual({ kept: 40, eligible: 300 });
    expect(m.payingByPlan).toEqual({ mensal: 9, anual: 5 });
    expect(m.signupsByWeek[1]).toEqual({ week: '2026-10-19', n: 55 });
    expect(parseMetrics({ ok: false, error: 'sem_permissao' })).toBeNull();
    expect(parseMetrics(null)).toBeNull();
  });

  it('porcentagem sem base vira traço', () => {
    expect(pct(1, 3)).toBe(33);
    expect(pct(0, 0)).toBeNull();
    expect(pctLabel(null)).toBe('—');
    expect(shortDay('2026-10-12')).toBe('12/10');
    expect(exitReasonLabel('preco')).toBe('O preço não cabe agora');
  });

  it('régua: cedo antes de 60 dias ou 300 cadastros', () => {
    const m = parseMetrics(raw)!;
    const early = evaluateRegua(m, new Date('2026-11-15T00:00:00Z'));
    expect(early.daysOpen).toBe(45);
    expect(early.verdict).toBe('cedo');
    expect(evaluateRegua({ ...m, billingEnabled: false }, new Date('2026-12-30T00:00:00Z')).daysOpen).toBeNull();
  });

  it('régua: passa com 10% no dia 30 e 3% pagando, e fica abaixo se faltar um', () => {
    const m = parseMetrics(raw)!;
    const now = new Date('2026-12-05T00:00:00Z');
    const r = evaluateRegua(m, now);
    expect(r.d30).toEqual({ pct: 13, state: 'na_meta' });
    expect(r.paying.pct).toBe(4); // 14 de 400 = 3,5% → 4
    expect(r.verdict).toBe('passou');
    const low = evaluateRegua({ ...m, payingNow: 8 }, now);
    expect(low.paying.state).toBe('abaixo');
    expect(low.verdict).toBe('abaixo');
    expect(REGUA.d30Pct).toBe(10);
    // 2,8% aparece como 3%, mas não bate a meta de 3%
    const almost = evaluateRegua({ ...m, payingNow: 11 }, now);
    expect(almost.paying).toEqual({ pct: 3, state: 'abaixo' });
  });
});

describe('instalar na tela de início', () => {
  it('reconhece iPhone, iPad, Android e computador', () => {
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe('ios');
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 5)).toBe('ios');
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 0)).toBe('desktop');
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131', 5)).toBe('android');
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131', 0)).toBe('desktop');
  });

  it('percebe o navegador de dentro do Instagram', () => {
    expect(isInAppBrowser('Mozilla/5.0 (iPhone) Instagram 300.0')).toBe(true);
    expect(isInAppBrowser('Mozilla/5.0 (iPhone) Version/18.0 Safari/604.1')).toBe(false);
  });

  it('convite: some instalado, com "Já instalei" e por 7 dias com "Agora não"', () => {
    const now = new Date('2026-12-05T12:00:00Z');
    expect(shouldShowInstallCard(now, {}, false)).toBe(true);
    expect(shouldShowInstallCard(now, {}, true)).toBe(false);
    expect(shouldShowInstallCard(now, { installed: true }, false)).toBe(false);
    expect(shouldShowInstallCard(now, { snoozedUntil: '2026-12-10T00:00:00Z' }, false)).toBe(false);
    expect(shouldShowInstallCard(now, { snoozedUntil: '2026-12-01T00:00:00Z' }, false)).toBe(true);
  });
});
