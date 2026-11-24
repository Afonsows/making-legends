import { describe, it, expect } from 'vitest';
import { COSMETICS, cosmeticById, isCosmeticOwned, purchasedCosmetics, resolveAura, resolveFrame, RANK_AURAS } from '../core/cosmetics';
import { computeWeeklyGate, GATE_DAYS } from '../core/weeklyGate';
import { originalAdversaries } from '../core/adversariesData';
import { RewardGrant } from '../core/types';

const grant = (key: string): RewardGrant => ({ key, date: '2026-11-20', label: 'x', xp: 0, ryo: -100, createdAt: '2026-11-20T10:00:00Z' });

describe('aparência', () => {
  it('a aura cresce com o rank', () => {
    const none = () => false;
    expect(resolveAura(1, undefined, none).color).toBe(RANK_AURAS.aspirante.color);
    expect(resolveAura(50, undefined, none).strength).toBeGreaterThan(resolveAura(1, undefined, none).strength);
  });

  it('aura comprada troca só a cor; sem compra, vale a do rank', () => {
    const purchased = purchasedCosmetics({ 'shop:cosmetic:aura_carmesim': grant('shop:cosmetic:aura_carmesim') });
    const owned = (c: (typeof COSMETICS)[number]) => isCosmeticOwned(c, 0, purchased);
    const aura = resolveAura(12, 'aura_carmesim', owned);
    expect(aura.color).toBe(cosmeticById('aura_carmesim')!.color);
    expect(aura.strength).toBe(RANK_AURAS.chunin.strength);
    expect(resolveAura(12, 'aura_solar', owned).color).toBe(RANK_AURAS.chunin.color);
  });

  it('molduras liberam pela melhor sequência', () => {
    const owned = (best: number) => (c: (typeof COSMETICS)[number]) => isCosmeticOwned(c, best, new Set());
    expect(resolveFrame(undefined, 3, owned(3))).toBeNull();
    expect(resolveFrame(undefined, 8, owned(8))?.id).toBe('frame_7');
    expect(resolveFrame(undefined, 70, owned(70))?.id).toBe('frame_66');
    expect(resolveFrame('frame_100', 70, owned(70))?.id).toBe('frame_66'); // ainda não liberada
    expect(resolveFrame('none', 70, owned(70))).toBeNull();
  });
});

describe('portão da semana', () => {
  // 2026-11-23 é segunda-feira
  const base = { level: 1, adversaries: originalAdversaries };

  it('vida = 5 dias de meta; dano = XP da semana (inclusive hoje)', () => {
    const gate = computeWeeklyGate({
      ...base,
      today: '2026-11-25',
      todayXp: 60,
      todayTarget50: 100,
      dayLog: {
        '2026-11-23': { date: '2026-11-23', xpEarned: 150, xpTarget: 200, completed: true, closed: true },
        '2026-11-24': { date: '2026-11-24', xpEarned: 120, xpTarget: 200, completed: true, closed: true },
        '2026-11-21': { date: '2026-11-21', xpEarned: 999, xpTarget: 200, completed: true, closed: true }, // semana passada
      },
    });
    expect(gate.weekKey).toBe('2026-11-23');
    expect(gate.maxHp).toBe(100 * GATE_DAYS);
    expect(gate.damage).toBe(330);
    expect(gate.cleared).toBe(false);
    expect(gate.daysLeft).toBe(4);
    expect(gate.boss.title.startsWith('Portão Rank E')).toBe(true);
  });

  it('é limpo quando o XP da semana alcança a vida', () => {
    const gate = computeWeeklyGate({ ...base, today: '2026-11-23', todayXp: 600, todayTarget50: 100, dayLog: {} });
    expect(gate.cleared).toBe(true);
    expect(gate.remainingHp).toBe(0);
  });

  it('o chefe acompanha o rank do caçador', () => {
    const gate = computeWeeklyGate({ ...base, level: 40, today: '2026-11-23', todayXp: 0, todayTarget50: 100, dayLog: {} });
    expect(gate.boss.title.startsWith('Portão Rank A')).toBe(true);
    expect(gate.reward).toBe(500);
  });
});
