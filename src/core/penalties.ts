import { PillarId } from '../theme/types';
import { DayRecord, Mission, RewardGrant, UserChallenge } from './types';
import { addDaysToDateString, dateRange } from './dateUtils';
import { MissionFilter } from './dayLog';
import { LEDGER_COMPACT_AFTER_DAYS } from './ledger';
import { BOARD_DAY_XP, boardDayProgress, isBoard } from './board';
import { lastCountedDate } from './challenges';
import { stableStringify } from './syncMerge';
import {
  AttributeRanks,
  QuestSpec,
  RANK_RULES,
  boardPenaltyKey,
  dayPenalty,
  dayPenaltyKey,
  effectiveQuestRank,
} from './ranks';

/**
 * PERDA DE DIAS NÃO CUMPRIDOS (Ranks 2.0)
 * ─────────────────────────────────────────────────────────────
 * Cada dia encerrado sem bater a meta custa 1/5 do XP base e do PR de
 * cada missão prevista que faltou. Num quadro de operação, o dia não
 * cumprido custa 1/5 do bônus do dia (12 XP e 2 PR de Agilidade).
 *
 *  - O escudo protege só a sequência, não a perda.
 *  - Corrigir o dia desfaz a perda só até o fim do dia seguinte.
 *    Depois disso, a perda fica.
 *  - Missões um rank acima do atributo (desafios) são opcionais: não
 *    entram na meta e não dão perda.
 *  - O Ouro nunca é tocado; o XP total nunca fica negativo; o rank
 *    nunca cai (os PR param em zero).
 *
 * Função pura: diz quais lançamentos de perda adicionar e quais estornar.
 */

export interface PenaltyInputs {
  today: string;
  /** Primeiro dia que pode ter perda (o dia seguinte à avaliação). */
  startDate: string;
  dayLog: Record<string, DayRecord>;
  missions: Mission[];
  /** Missões que valem no dia (já sem as opcionais). */
  isActive: MissionFilter;
  questSpecs: Record<string, QuestSpec>;
  ranks: AttributeRanks;
  challenges: UserChallenge[];
  grants: Record<string, RewardGrant>;
  now: string;
}

export interface PenaltyPlan {
  add: RewardGrant[];
  remove: string[];
}

const samePenalty = (a: RewardGrant, b: RewardGrant) =>
  a.xp === b.xp && stableStringify(a.pillarXp || {}) === stableStringify(b.pillarXp || {}) && stableStringify(a.pr || {}) === stableStringify(b.pr || {});

const negate = (values: Partial<Record<PillarId, number>>): Partial<Record<PillarId, number>> =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, -(v || 0)])) as Partial<Record<PillarId, number>>;

function missionPenaltyFor(inputs: PenaltyInputs, date: string): RewardGrant | null {
  const record = inputs.dayLog[date];
  if (!record || !record.closed || record.completed || record.xpTarget <= 0) return null;
  const missed = inputs.missions
    .filter((m) => inputs.isActive(m, date) && !(m.completedDates || []).includes(date))
    .map((m) => {
      const { rank, isCatalog } = effectiveQuestRank(m, inputs.questSpecs[m.id], inputs.ranks[m.pillarId] || 'E');
      return { baseXp: Math.max(0, m.xpReward || 0), pillarId: m.pillarId, questRank: rank, isCatalog };
    });
  if (missed.length === 0) return null;
  const loss = dayPenalty(missed, inputs.ranks);
  if (loss.xp <= 0 && Object.keys(loss.pr).length === 0) return null;
  return {
    key: dayPenaltyKey(date),
    date,
    label: `Dia não cumprido: ${missed.length} ${missed.length === 1 ? 'missão faltou' : 'missões faltaram'}`,
    xp: -loss.xp,
    ryo: 0,
    pillarXp: negate(loss.pillarXp),
    pr: negate(loss.pr),
    createdAt: inputs.now,
  };
}

function boardPenaltyFor(c: UserChallenge, date: string, now: string): RewardGrant | null {
  const progress = boardDayProgress(c, date);
  if (progress.total <= 0 || progress.completed) return null;
  const xp = Math.round(BOARD_DAY_XP * RANK_RULES.penaltyFraction);
  const pr = Math.round(RANK_RULES.prBoardDay * RANK_RULES.penaltyFraction * 100) / 100;
  return {
    key: boardPenaltyKey(c.id, date),
    date,
    label: `Dia não cumprido no quadro: ${c.title}`,
    xp: -xp,
    ryo: 0,
    pillarXp: { chakra: -xp },
    pr: { chakra: -pr },
    createdAt: now,
  };
}

export function planPenalties(inputs: PenaltyInputs): PenaltyPlan {
  const plan: PenaltyPlan = { add: [], remove: [] };
  const yesterday = addDaysToDateString(inputs.today, -1);
  // Lançamentos mais antigos que isso já foram resumidos: não se recalcula
  const floor = addDaysToDateString(inputs.today, -(LEDGER_COMPACT_AFTER_DAYS - 1));
  const from = inputs.startDate > floor ? inputs.startDate : floor;
  if (from > yesterday) return plan;

  const reconcile = (key: string, date: string, desired: RewardGrant | null) => {
    const existing = inputs.grants[key];
    const windowOpen = inputs.today <= addDaysToDateString(date, RANK_RULES.correctionWindowDays);
    if (existing) {
      if (!windowOpen) return;
      if (desired && samePenalty(existing, desired)) return;
      plan.remove.push(key);
      if (desired) plan.add.push(desired);
      return;
    }
    if (desired) plan.add.push(desired);
  };

  dateRange(from, yesterday).forEach((date) => reconcile(dayPenaltyKey(date), date, missionPenaltyFor(inputs, date)));

  inputs.challenges
    .filter((c) => isBoard(c))
    .forEach((c) => {
      const start = c.startDate > from ? c.startDate : from;
      const lastCounted = lastCountedDate(c);
      const end = lastCounted < yesterday ? lastCounted : yesterday;
      if (start > end) return;
      dateRange(start, end).forEach((date) => reconcile(boardPenaltyKey(c.id, date), date, boardPenaltyFor(c, date, inputs.now)));
    });

  return plan;
}
