import { describe, it, expect } from 'vitest';
import {
  getMissionAccess,
  canAcceptMission,
  highestAllowedMissionRank,
  clampMissionRank,
  riskUnlockLevel,
  getHunterClass,
  classXpBonusPct,
  skillEffectItems,
  unlockedSkills,
  skillsUnlockedBetween,
  statPoints,
} from '../core/hunter';
import { getWeeklyShieldCapacity } from '../core/streak';
import { calculateDuelDamage } from '../core/duelEngine';
import { originalAdversaries } from '../core/adversariesData';

const xp = (taijutsu: number, chakra: number, espirito: number, ninjutsu: number, genjutsu: number) => ({
  taijutsu,
  chakra,
  espirito,
  ninjutsu,
  genjutsu,
});

describe('acesso às missões por rank', () => {
  it('Rank E aceita E e D; C só a partir da metade do rank (nível 3)', () => {
    expect(canAcceptMission(1, 'E')).toBe(true);
    expect(canAcceptMission(1, 'D')).toBe(true);
    expect(canAcceptMission(1, 'C')).toBe(false);
    expect(getMissionAccess(1, 'C').reason).toContain('nível 3');
    expect(riskUnlockLevel(1)).toBe(3);
    expect(getMissionAccess(3, 'C').access).toBe('risk');
    expect(canAcceptMission(4, 'B')).toBe(false);
    expect(canAcceptMission(4, 'S')).toBe(false);
    expect(getMissionAccess(4, 'S').reason).toContain('Rank A');
  });

  it('o limite sobe junto com o rank', () => {
    expect(highestAllowedMissionRank(1)).toBe('D');
    expect(highestAllowedMissionRank(3)).toBe('C');
    expect(highestAllowedMissionRank(5)).toBe('C'); // Rank D
    expect(highestAllowedMissionRank(9)).toBe('B'); // metade do Rank D
    expect(highestAllowedMissionRank(22)).toBe('A'); // Rank B
    expect(highestAllowedMissionRank(35)).toBe('S'); // Rank A
    expect(highestAllowedMissionRank(66)).toBe('S'); // Nacional
  });

  it('rebaixa missões acima do permitido', () => {
    expect(clampMissionRank(1, 'B')).toBe('D');
    expect(clampMissionRank(1, 'E')).toBe('E');
    expect(clampMissionRank(40, 'S')).toBe('S');
  });
});

describe('classes', () => {
  it('desperta só no Rank D', () => {
    expect(getHunterClass(4, xp(900, 0, 0, 0, 0)).id).toBe('none');
    expect(getHunterClass(5, xp(900, 100, 100, 100, 100)).id).toBe('lutador');
  });

  it('segue o atributo mais treinado', () => {
    expect(getHunterClass(10, xp(100, 100, 100, 900, 100)).id).toBe('mago');
    expect(getHunterClass(10, xp(100, 100, 100, 100, 900)).id).toBe('arqueiro');
    expect(getHunterClass(10, xp(100, 900, 100, 100, 100)).id).toBe('assassino');
    expect(getHunterClass(10, xp(100, 100, 900, 100, 100)).id).toBe('tanque');
  });

  it('equilibrado vira Curandeiro; no Rank S, Soberano', () => {
    expect(getHunterClass(10, xp(500, 400, 450, 480, 320)).id).toBe('curandeiro');
    expect(getHunterClass(50, xp(500, 400, 450, 480, 320)).id).toBe('soberano');
  });

  it('o bônus vale só para o atributo da classe (ou todos, nas equilibradas)', () => {
    const lutador = getHunterClass(10, xp(900, 0, 0, 0, 0));
    expect(classXpBonusPct(lutador, 'taijutsu')).toBe(10);
    expect(classXpBonusPct(lutador, 'ninjutsu')).toBe(0);
    const curandeiro = getHunterClass(10, xp(500, 400, 450, 480, 320));
    expect(classXpBonusPct(curandeiro, 'ninjutsu')).toBe(5);
  });
});

describe('habilidades', () => {
  it('liberam pelo rank', () => {
    expect(unlockedSkills(1).map((s) => s.id)).toEqual(['corpo_em_movimento', 'tenacidade', 'ritmo_de_cacada']);
    expect(skillsUnlockedBetween(11, 12).map((s) => s.id)).toEqual(['investida']);
    expect(skillEffectItems(11)).toHaveLength(0);
  });

  it('Investida aumenta o dano nos chefes', () => {
    const boss = { ...originalAdversaries[0], pillarWeakness: 'genjutsu' as const };
    const noSkill = calculateDuelDamage(100, 'ninjutsu', boss, skillEffectItems(1), () => 0.99);
    const withSkill = calculateDuelDamage(100, 'ninjutsu', boss, skillEffectItems(12), () => 0.99);
    expect(noSkill.totalDamage).toBe(100);
    expect(withSkill.totalDamage).toBe(110);
  });

  it('Vontade Inabalável dá +1 escudo por semana (nunca no Modo Elite)', () => {
    const ctx = (level: number, isEliteMode = false) => ({ isEliteMode, equippedItems: skillEffectItems(level), extraShieldWeeks: [] });
    expect(getWeeklyShieldCapacity(ctx(10), '2026-W48')).toBe(1);
    expect(getWeeklyShieldCapacity(ctx(22), '2026-W48')).toBe(2);
    expect(getWeeklyShieldCapacity(ctx(22, true), '2026-W48')).toBe(0);
  });
});

describe('atributos', () => {
  it('começam em 10 e sobem 1 ponto a cada 100 XP', () => {
    expect(statPoints(0)).toBe(10);
    expect(statPoints(99)).toBe(10);
    expect(statPoints(250)).toBe(12);
  });
});

import { classChangeStatus, resolveHunterClass, selectableClasses } from '../core/hunter';

describe('escolha de classe', () => {
  it('a escolha vale a partir do Rank D; sem escolha, vale a sugerida', () => {
    const pillars = xp(100, 100, 100, 100, 900);
    expect(resolveHunterClass(4, pillars, 'mago').id).toBe('none');
    expect(resolveHunterClass(10, pillars).id).toBe('arqueiro');
    expect(resolveHunterClass(10, pillars, 'mago').id).toBe('mago');
  });

  it('Soberano só pode ser escolhido no Rank S', () => {
    expect(selectableClasses(10).map((c) => c.id)).not.toContain('soberano');
    expect(selectableClasses(50).map((c) => c.id)).toContain('soberano');
    expect(resolveHunterClass(10, xp(100, 100, 100, 100, 900), 'soberano').id).toBe('arqueiro');
  });

  it('permite 2 trocas a cada 14 dias (janela móvel)', () => {
    const now = new Date('2026-11-24T12:00:00Z');
    expect(classChangeStatus([], now).remaining).toBe(2);
    expect(classChangeStatus(['2026-11-20T12:00:00Z'], now).remaining).toBe(1);
    const full = classChangeStatus(['2026-11-12T12:00:00Z', '2026-11-20T12:00:00Z'], now);
    expect(full.remaining).toBe(0);
    expect(full.nextAvailableAt).toBe('2026-11-26T12:00:00.000Z');
    // troca de mais de 14 dias atrás não conta
    expect(classChangeStatus(['2026-11-01T12:00:00Z', '2026-11-20T12:00:00Z'], now).remaining).toBe(1);
  });
});
