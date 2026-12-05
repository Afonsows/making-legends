import { describe, expect, it } from 'vitest';
import {
  BillingConfig,
  Campaign,
  Entitlement,
  Plan,
  accessLabel,
  campaignPrice,
  effectiveAccess,
  formatBRL,
  isAllowed,
  monthlyEquivalent,
  reasonText,
  toolFeature,
  trialEnd,
  visiblePlans,
} from '../core/billing';

const NOW = new Date('2026-12-10T12:00:00Z');
const on: BillingConfig = { billingEnabled: true, billingStartedAt: '2026-12-06T00:00:00Z', trialDays: 7, freeMissions: 5, freeChallenges: 1 };
const off: BillingConfig = { ...on, billingEnabled: false };
const ent = (e: Partial<Entitlement>): Entitlement => ({
  access: 'free',
  plan: null,
  lifetime: false,
  courtesy: false,
  periodEnd: null,
  trialEndsAt: '2026-12-13T00:00:00Z',
  checkedAt: NOW.toISOString(),
  ...e,
});

const plans: Plan[] = [
  { id: 'vitalicio', name: 'Vitalício', description: '', priceCents: 19900, periodDays: null, campaignOnly: true, maxInstallments: 6, sort: 3 },
  { id: 'mensal', name: 'Mensal', description: '', priceCents: 1490, periodDays: 30, campaignOnly: false, maxInstallments: 1, sort: 1 },
  { id: 'anual', name: 'Anual', description: '', priceCents: 8990, periodDays: 365, campaignOnly: false, maxInstallments: 6, sort: 2 },
];
const bf: Campaign = { id: 'c1', title: 'Black Friday', percentOff: 30, planIds: ['mensal', 'anual', 'vitalicio'], enablesLifetime: true, endsAt: '2026-12-01T03:00:00Z' };

describe('acesso', () => {
  it('cobrança desligada ou sem configuração: tudo liberado', () => {
    expect(effectiveAccess({ config: off, entitlement: ent({}), loggedIn: true, now: NOW }).access).toBe('full');
    expect(effectiveAccess({ config: null, entitlement: null, loggedIn: false, now: NOW }).access).toBe('full');
  });

  it('logado: segue o servidor e confere a data do plano', () => {
    const paid = ent({ access: 'paid', plan: 'anual', periodEnd: '2027-12-10T00:00:00Z' });
    expect(effectiveAccess({ config: on, entitlement: paid, loggedIn: true, now: NOW }).access).toBe('paid');
    // Plano venceu com o app aberto: volta para o grátis
    const expired = ent({ access: 'paid', plan: 'mensal', periodEnd: '2026-12-09T00:00:00Z', trialEndsAt: '2026-12-01T00:00:00Z' });
    expect(effectiveAccess({ config: on, entitlement: expired, loggedIn: true, now: NOW }).access).toBe('free');
    // Vitalício não vence
    const life = ent({ access: 'paid', plan: 'vitalicio', lifetime: true });
    expect(effectiveAccess({ config: on, entitlement: life, loggedIn: true, now: NOW }).access).toBe('paid');
  });

  it('teste grátis: dias que faltam, arredondados para cima', () => {
    const s = effectiveAccess({ config: on, entitlement: ent({ access: 'trial' }), loggedIn: true, now: NOW });
    expect(s.access).toBe('trial');
    expect(s.trialDaysLeft).toBe(3);
    expect(accessLabel(s)).toBe('Teste grátis: faltam 3 dias');
  });

  it('sem conta: teste a partir do primeiro uso ou do dia em que a cobrança abriu', () => {
    // Usava o app antes da cobrança: o teste começa em 06/12
    const antigo = effectiveAccess({ config: on, entitlement: null, loggedIn: false, localStart: '2026-09-01T00:00:00Z', now: NOW });
    expect(antigo.access).toBe('trial');
    expect(antigo.trialEndsAt).toBe('2026-12-13T00:00:00.000Z');
    const depois = effectiveAccess({ config: on, entitlement: null, loggedIn: false, localStart: '2026-09-01T00:00:00Z', now: new Date('2026-12-14T00:00:00Z') });
    expect(depois.access).toBe('free');
    expect(trialEnd(null, { billingStartedAt: null, trialDays: 7 })).toBeNull();
  });
});

describe('limites do plano grátis', () => {
  const free = { access: 'free' as const, limits: { missions: 5, challenges: 1 } };
  it('missões e desafios até o limite; o resto só no plano completo', () => {
    expect(isAllowed('missions', free, { missions: 4, challenges: 0 })).toBe(true);
    expect(isAllowed('missions', free, { missions: 5, challenges: 0 })).toBe(false);
    expect(isAllowed('challenges', free, { missions: 0, challenges: 1 })).toBe(false);
    expect(isAllowed('challenges', free, { missions: 0, challenges: 0 })).toBe(true);
    expect(isAllowed('board', free, { missions: 0, challenges: 0 })).toBe(false);
    expect(isAllowed('board', { ...free, access: 'trial' }, { missions: 50, challenges: 9 })).toBe(true);
  });

  it('Arsenal: corpo e pomodoro ficam no grátis', () => {
    expect(toolFeature('body')).toBeNull();
    expect(toolFeature('pomodoro')).toBeNull();
    expect(toolFeature('journal')).toBe('journal');
    expect(toolFeature('books')).toBe('books');
  });

  it('motivo com o número do limite', () => {
    expect(reasonText('missions', { missions: 5, challenges: 1 })).toBe('O plano grátis tem até 5 missões ativas.');
  });
});

describe('preços', () => {
  it('formata em reais e calcula o mensal do anual', () => {
    expect(formatBRL(1490)).toBe('R$ 14,90');
    expect(monthlyEquivalent(8990, 365)).toBe(749);
    expect(monthlyEquivalent(1490, 30)).toBeNull();
    expect(monthlyEquivalent(19900, null)).toBeNull();
  });

  it('campanha dá o mesmo desconto que o servidor', () => {
    expect(campaignPrice(plans[1], bf).cents).toBe(1043);
    expect(campaignPrice(plans[2], bf).cents).toBe(6293);
    expect(campaignPrice(plans[2], null).cents).toBe(8990);
  });

  it('vitalício só aparece com campanha que o libera, na ordem dos planos', () => {
    expect(visiblePlans(plans, null).map((p) => p.id)).toEqual(['mensal', 'anual']);
    expect(visiblePlans(plans, bf).map((p) => p.id)).toEqual(['mensal', 'anual', 'vitalicio']);
    expect(visiblePlans(plans, { ...bf, enablesLifetime: false }).map((p) => p.id)).toEqual(['mensal', 'anual']);
  });
});
