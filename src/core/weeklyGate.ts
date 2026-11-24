import { Adversary, DayRecord } from './types';
import { addDaysToDateString, getWeekKey } from './dateUtils';
import { HUNTER_RANK_LETTER } from './hunter';
import { getRankIdFromLevel } from './xpEngine';

/**
 * PORTÃO DA SEMANA
 * ─────────────────────────────────────────────────────────────
 * Um chefe por semana, do tamanho do rank do caçador. A vida dele é a meta
 * da semana (5 "dias cumpridos" de XP) e cada XP de missão da semana é um
 * golpe. Tudo é calculado do registro dos dias — desmarcar uma missão
 * devolve a vida ao chefe, e dois aparelhos sempre veem o mesmo portão.
 */

/** Quantos dias de meta cumprida derrubam o chefe. */
export const GATE_DAYS = 5;
export const GATE_MIN_HP = 100;

/** Ouro pago por limpar o portão, pelo rank do caçador. */
export const GATE_REWARD: Record<string, number> = { E: 150, D: 200, C: 300, B: 400, A: 500, S: 700 };

export const gateGrantKey = (weekKey: string) => `gate:${weekKey}`;

export interface WeeklyGate {
  weekKey: string;
  boss: Adversary;
  rankLetter: string;
  maxHp: number;
  damage: number;
  remainingHp: number;
  cleared: boolean;
  daysLeft: number;
  reward: number;
}

/** Chefes do portão do rank (pelo título "Portão Rank X"); Nacional usa os "Portão Nacional". */
function bossesForRank(adversaries: Adversary[], level: number): Adversary[] {
  const rankId = getRankIdFromLevel(level);
  const label = rankId === 'kage' ? 'Portão Nacional' : `Portão Rank ${HUNTER_RANK_LETTER[rankId]}`;
  const list = adversaries.filter((a) => a.title.startsWith(label));
  return list.length ? list : adversaries;
}

/**
 * Estado do portão da semana de `today`.
 * `todayXp`/`todayTarget50` vêm do progresso ao vivo de hoje (o dia ainda aberto).
 */
export function computeWeeklyGate(params: {
  dayLog: Record<string, DayRecord>;
  today: string;
  todayXp: number;
  todayTarget50: number;
  level: number;
  adversaries: Adversary[];
}): WeeklyGate {
  const { dayLog, today, todayXp, todayTarget50, level, adversaries } = params;
  const weekKey = getWeekKey(today);
  const days = Array.from({ length: 7 }, (_, i) => addDaysToDateString(weekKey, i));

  let damage = 0;
  let biggestTarget = Math.max(0, todayTarget50);
  days.forEach((date) => {
    if (date > today) return;
    if (date === today) {
      damage += Math.max(0, todayXp);
      return;
    }
    const rec = dayLog?.[date];
    if (!rec) return;
    damage += Math.max(0, rec.xpEarned || 0);
    biggestTarget = Math.max(biggestTarget, Math.round((rec.xpTarget || 0) / 2));
  });

  const maxHp = Math.max(GATE_MIN_HP, biggestTarget * GATE_DAYS);
  const pool = bossesForRank(adversaries, level);
  const weekNumber = Math.floor(Date.parse(`${weekKey}T00:00:00Z`) / (7 * 24 * 3600 * 1000));
  const boss = pool[Math.abs(weekNumber) % pool.length];
  const rankId = getRankIdFromLevel(level);
  const rankLetter = rankId === 'kage' ? 'N' : HUNTER_RANK_LETTER[rankId];
  const reward = GATE_REWARD[HUNTER_RANK_LETTER[rankId]] ?? 150;

  return {
    weekKey,
    boss,
    rankLetter,
    maxHp,
    damage,
    remainingHp: Math.max(0, maxHp - damage),
    cleared: damage >= maxHp,
    daysLeft: days.filter((d) => d > today).length,
    reward,
  };
}
