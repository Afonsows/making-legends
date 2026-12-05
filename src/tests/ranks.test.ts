import { describe, it, expect } from 'vitest';
import { mergeAssessments, mergeQuestSpecs } from '../core/syncMerge';
import type { StoredAssessment } from '../core/assessment';
import {
  RANK_RULES,
  allRanks,
  hunterRankLetter,
  hunterRankId,
  isNationalHunter,
  questRankFor,
  questAccess,
  completionPr,
  effectiveQuestRank,
  currentRanks,
  deriveRankState,
  planCompletion,
  dayPenalty,
  constancyPct,
  rankUpKey,
  AttributeRanks,
  Placement,
} from '../core/ranks';
import {
  ASSESSMENT_QUESTIONS,
  scoreAssessment,
  isAssessmentComplete,
  bmiOf,
  starterQuests,
  canRetakeAssessment,
  AssessmentAnswers,
} from '../core/assessment';
import { compactLedger, deriveTotals, getLevelUpRyoTotal } from '../core/ledger';
import { getLevelFromTotalXp } from '../core/xpEngine';
import { addDaysToDateString } from '../core/dateUtils';
import { DayRecord, RewardGrant } from '../core/types';

const AT = '2026-12-01T12:00:00.000Z';

const grant = (key: string, at: string, extra: Partial<RewardGrant> = {}): RewardGrant => ({
  key,
  date: at.slice(0, 10),
  label: key,
  xp: 0,
  ryo: 0,
  createdAt: at,
  ...extra,
});

const placement = (ranks: Partial<AttributeRanks> = {}): Placement => ({ ranks: { ...allRanks('E'), ...ranks }, at: AT });

// ─────────────────────────────────────────────────────────────

describe('rank de caçador', () => {
  it('é o rank que pelo menos 3 dos 5 atributos alcançaram', () => {
    expect(hunterRankLetter(allRanks('E'))).toBe('E');
    expect(hunterRankLetter({ taijutsu: 'S', chakra: 'S', espirito: 'E', ninjutsu: 'E', genjutsu: 'E' })).toBe('E');
    expect(hunterRankLetter({ taijutsu: 'S', chakra: 'S', espirito: 'C', ninjutsu: 'E', genjutsu: 'E' })).toBe('C');
    expect(hunterRankLetter({ taijutsu: 'B', chakra: 'C', espirito: 'D', ninjutsu: 'A', genjutsu: 'C' })).toBe('C');
  });

  it('os 5 atributos em S fazem o Caçador Nacional', () => {
    expect(isNationalHunter(allRanks('S'))).toBe(true);
    expect(hunterRankId(allRanks('S'))).toBe('kage');
    expect(hunterRankId({ ...allRanks('S'), genjutsu: 'A' })).toBe('sannin');
    expect(hunterRankId(allRanks('D'))).toBe('genin');
  });

  it('missões que pagam e meta do dia crescem com o rank', () => {
    const letters = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
    letters.forEach((l, i) => {
      if (i === 0) return;
      expect(RANK_RULES.slots[l]).toBeGreaterThan(RANK_RULES.slots[letters[i - 1]]);
      expect(RANK_RULES.dayGoal[l]).toBeGreaterThan(RANK_RULES.dayGoal[letters[i - 1]]);
    });
  });
});

describe('catálogo', () => {
  it('o rank sai da medida', () => {
    expect(questRankFor('corrida', 0.5)).toBeNull();
    expect(questRankFor('corrida', 1)).toBe('E');
    expect(questRankFor('corrida', 5)).toBe('D');
    expect(questRankFor('corrida', 8)).toBe('C');
    expect(questRankFor('corrida', 15.9)).toBe('C');
    expect(questRankFor('corrida', 16)).toBe('B');
    expect(questRankFor('corrida', 40)).toBe('S');
    expect(questRankFor('leitura', 30)).toBe('C');
    expect(questRankFor('sono-fixo')).toBe('C');
  });

  it('pula os ranks que a atividade não tem', () => {
    // Água só existe em E e D
    expect(questRankFor('agua', 10)).toBe('D');
    // Treino de força não tem A nem S
    expect(questRankFor('treino', 200)).toBe('B');
    // Livro: o C começa em 1 página (terminar qualquer livro)
    expect(questRankFor('livro', 150)).toBe('C');
    expect(questRankFor('livro', 450)).toBe('A');
  });

  it('missão livre nunca passa do rank do atributo', () => {
    expect(effectiveQuestRank({ rank: 'S', pillarId: 'taijutsu' }, undefined, 'D')).toEqual({ rank: 'D', isCatalog: false });
    expect(effectiveQuestRank({ rank: 'E', pillarId: 'taijutsu' }, undefined, 'D')).toEqual({ rank: 'E', isCatalog: false });
    expect(
      effectiveQuestRank({ rank: 'E', pillarId: 'taijutsu' }, { activityId: 'corrida', amount: 10, at: AT }, 'D')
    ).toEqual({ rank: 'C', isCatalog: true });
  });
});

describe('acesso e Pontos de Rank', () => {
  it('libera o próprio rank e abaixo, desafio um acima, bloqueia dois acima', () => {
    expect(questAccess('D', 'D', true).access).toBe('open');
    expect(questAccess('D', 'E', true).access).toBe('open');
    expect(questAccess('D', 'C', true).access).toBe('challenge');
    expect(questAccess('D', 'C', false).access).toBe('locked');
    expect(questAccess('D', 'B', true).access).toBe('locked');
    expect(questAccess('E', 'S', true).access).toBe('locked');
  });

  it('PR: 10 no rank, 2 abaixo, 40 no desafio, 2 em missão livre', () => {
    expect(completionPr('D', 'D', true)).toBe(10);
    expect(completionPr('D', 'E', true)).toBe(2);
    expect(completionPr('D', 'C', true)).toBe(40);
    expect(completionPr('D', 'B', true)).toBe(0);
    expect(completionPr('D', 'D', false)).toBe(2);
    expect(completionPr('D', 'C', false)).toBe(0);
  });
});

describe('estado dos atributos', () => {
  it('soma só os PR conquistados depois da avaliação', () => {
    const grants = {
      a: grant('a', '2026-11-30T10:00:00.000Z', { pr: { taijutsu: 50 } }),
      b: grant('b', '2026-12-02T10:00:00.000Z', { pr: { taijutsu: 10, chakra: 10 } }),
      c: grant('c', '2026-12-03T10:00:00.000Z', { pr: { taijutsu: 10 } }),
    };
    const state = deriveRankState(placement(), grants, {}, '2026-12-04');
    expect(state.taijutsu.pr).toBe(20);
    expect(state.chakra.pr).toBe(10);
    expect(state.genjutsu.pr).toBe(0);
  });

  it('perdas descontam PR, mas o saldo nunca fica negativo', () => {
    const grants = {
      a: grant('a', '2026-12-02T10:00:00.000Z', { pr: { taijutsu: 10 } }),
      p: grant('penalty:day:2026-12-03', '2026-12-04T08:00:00.000Z', { pr: { taijutsu: -30 } }),
    };
    expect(deriveRankState(placement(), grants, {}, '2026-12-05').taijutsu.pr).toBe(0);
  });

  it('desafios contam semanas diferentes', () => {
    // 2026-12-02 (qua) e 2026-12-03 (qui) são da mesma semana; 2026-12-09 é da seguinte
    const grants = {
      a: grant('a', '2026-12-02T10:00:00.000Z', { challenge: ['taijutsu'] }),
      b: grant('b', '2026-12-03T10:00:00.000Z', { challenge: ['taijutsu'] }),
      c: grant('c', '2026-12-09T10:00:00.000Z', { challenge: ['taijutsu'] }),
    };
    const state = deriveRankState(placement(), grants, {}, '2026-12-10');
    expect(state.taijutsu.challengeWeeks).toHaveLength(2);
    expect(state.taijutsu.challengeUsedThisWeek).toBe(true);
    expect(deriveRankState(placement(), grants, {}, '2026-12-16').taijutsu.challengeUsedThisWeek).toBe(false);
  });

  it('libera a prova do E com 200 PR e 2 desafios (sem constância)', () => {
    const grants: Record<string, RewardGrant> = {};
    for (let i = 0; i < 20; i++) {
      const at = new Date(Date.parse('2026-12-02T10:00:00.000Z') + i * 3_600_000).toISOString();
      grants[`m${i}`] = grant(`m${i}`, at, { pr: { chakra: 10 } });
    }
    let state = deriveRankState(placement(), grants, {}, '2026-12-20');
    expect(state.chakra.requirements?.pr.met).toBe(true);
    expect(state.chakra.trialReady).toBe(false);
    grants.c1 = grant('c1', '2026-12-03T10:00:00.000Z', { challenge: ['chakra'] });
    grants.c2 = grant('c2', '2026-12-10T10:00:00.000Z', { challenge: ['chakra'] });
    state = deriveRankState(placement(), grants, {}, '2026-12-20');
    expect(state.chakra.requirements?.constancy).toBeNull();
    expect(state.chakra.trialReady).toBe(true);
  });

  it('exige constância a partir do D', () => {
    const dayLog: Record<string, DayRecord> = {};
    for (let i = 1; i <= 28; i++) {
      const date = addDaysToDateString('2027-01-30', -i);
      dayLog[date] = { date, xpEarned: 10, xpTarget: 10, completed: i <= 16, closed: true };
    }
    // 16 de 28 = 57% < 60%
    expect(constancyPct(dayLog, '2027-01-30', 28)).toBe(57);
    const grants: Record<string, RewardGrant> = {
      pr: grant('pr', '2026-12-10T10:00:00.000Z', { pr: { taijutsu: 700 } }),
      c1: grant('c1', '2026-12-03T10:00:00.000Z', { challenge: ['taijutsu'] }),
      c2: grant('c2', '2026-12-10T10:00:00.000Z', { challenge: ['taijutsu'] }),
      c3: grant('c3', '2026-12-17T10:00:00.000Z', { challenge: ['taijutsu'] }),
    };
    const state = deriveRankState(placement({ taijutsu: 'D' }), grants, dayLog, '2027-01-30');
    expect(state.taijutsu.requirements?.constancy).toMatchObject({ have: 57, need: 60, met: false, days: 28 });
    expect(state.taijutsu.trialReady).toBe(false);
    dayLog[addDaysToDateString('2027-01-30', -20)].completed = true;
    expect(deriveRankState(placement({ taijutsu: 'D' }), grants, dayLog, '2027-01-30').taijutsu.trialReady).toBe(true);
  });

  it('a promoção zera os PR e os desafios do novo rank', () => {
    const grants = {
      a: grant('a', '2026-12-02T10:00:00.000Z', { pr: { taijutsu: 250 }, challenge: ['taijutsu'] }),
      up: grant(rankUpKey('taijutsu', 'D'), '2026-12-05T10:00:00.000Z', { rankUp: { pillarId: 'taijutsu', to: 'D' } }),
      b: grant('b', '2026-12-06T10:00:00.000Z', { pr: { taijutsu: 10 } }),
    };
    const state = deriveRankState(placement(), grants, {}, '2026-12-07');
    expect(state.taijutsu.rank).toBe('D');
    expect(state.taijutsu.pr).toBe(10);
    expect(state.taijutsu.challengeWeeks).toHaveLength(0);
    expect(state.taijutsu.requirements?.pr.need).toBe(700);
  });

  it('só aceita promoções em sequência', () => {
    const grants = {
      skip: grant(rankUpKey('taijutsu', 'C'), '2026-12-05T10:00:00.000Z', { rankUp: { pillarId: 'taijutsu', to: 'C' } }),
    };
    expect(currentRanks(placement(), grants).ranks.taijutsu).toBe('E');
    const both = {
      ...grants,
      d: grant(rankUpKey('taijutsu', 'D'), '2026-12-04T10:00:00.000Z', { rankUp: { pillarId: 'taijutsu', to: 'D' } }),
    };
    expect(currentRanks(placement(), both).ranks.taijutsu).toBe('C');
  });
});

describe('missão concluída', () => {
  const attr = (extra = {}) => ({
    ...deriveRankState(placement({ taijutsu: 'D' }), {}, {}, '2026-12-05').taijutsu,
    ...extra,
  });

  it('missão do rank paga 10 PR e XP normal', () => {
    const plan = planCompletion(attr(), 'D', true, 'D', 0);
    expect(plan).toMatchObject({ allowed: true, isChallenge: false, paid: true, xpMultiplier: 1, pr: 10 });
  });

  it('desafio paga +25% XP, +50% Ouro e 40 PR, uma vez por semana', () => {
    const plan = planCompletion(attr(), 'C', true, 'D', 0);
    expect(plan).toMatchObject({ allowed: true, isChallenge: true, isTrial: false, xpMultiplier: 1.25, ryoMultiplier: 1.5, pr: 40 });
    expect(planCompletion(attr({ challengeUsedThisWeek: true }), 'C', true, 'D', 0).allowed).toBe(false);
  });

  it('a Missão de Prova passa do limite semanal', () => {
    const plan = planCompletion(attr({ challengeUsedThisWeek: true, trialReady: true }), 'C', true, 'D', 0);
    expect(plan).toMatchObject({ allowed: true, isTrial: true });
  });

  it('bloqueia dois ranks acima e missão livre acima do rank', () => {
    expect(planCompletion(attr(), 'B', true, 'D', 0).allowed).toBe(false);
    expect(planCompletion(attr(), 'C', false, 'D', 0).allowed).toBe(false);
  });

  it('acima do limite do dia não paga PR', () => {
    const plan = planCompletion(attr(), 'D', true, 'D', RANK_RULES.slots.D);
    expect(plan).toMatchObject({ allowed: true, paid: false, pr: 0 });
  });
});

describe('dia não cumprido', () => {
  it('tira 1/5 do XP base e do PR de cada missão que faltou', () => {
    const ranks = { ...allRanks('E'), taijutsu: 'D' as const };
    const loss = dayPenalty(
      [
        { baseXp: 50, pillarId: 'taijutsu', questRank: 'D', isCatalog: true },
        { baseXp: 30, pillarId: 'chakra', questRank: 'E', isCatalog: false },
      ],
      ranks
    );
    expect(loss.xp).toBe(16);
    expect(loss.pr.taijutsu).toBeCloseTo(2);
    expect(loss.pr.chakra).toBeCloseTo(0.4);
  });

  it('a perda tira XP e pode baixar o nível, mas nunca o Ouro', () => {
    const base = { 'mission:a': grant('mission:a', AT, { xp: 600, ryo: 0, pillarId: 'chakra' }) };
    const before = deriveTotals(base);
    const after = deriveTotals({ ...base, 'penalty:day:x': grant('penalty:day:x', AT, { xp: -400, pillarId: 'chakra' }) });
    expect(after.totalXp).toBe(200);
    expect(after.level).toBe(getLevelFromTotalXp(200));
    expect(after.ryo).toBe(before.ryo);
    expect(before.ryo).toBe(getLevelUpRyoTotal(getLevelFromTotalXp(600)));
    // XP nunca fica negativo
    expect(deriveTotals({ 'penalty:day:y': grant('penalty:day:y', AT, { xp: -50 }) }).totalXp).toBe(0);
  });
});

describe('resumo de dias antigos', () => {
  it('mantém PR e desafios no resumo do dia', () => {
    const grants = {
      'mission:a:2026-01-02': grant('mission:a:2026-01-02', '2026-01-02T10:00:00.000Z', { xp: 10, pillarId: 'chakra', pr: { chakra: 10 } }),
      'mission:b:2026-01-02': grant('mission:b:2026-01-02', '2026-01-02T11:00:00.000Z', { xp: 20, pillarId: 'taijutsu', pr: { taijutsu: 40 }, challenge: ['taijutsu'] }),
      'penalty:day:2026-01-01': grant('penalty:day:2026-01-01', '2026-01-02T08:00:00.000Z', { date: '2026-01-01', xp: -4, pillarId: 'chakra', pr: { chakra: -2 } }),
    };
    const compact = compactLedger(grants, '2026-06-01');
    expect(Object.keys(compact).sort()).toEqual(['day:2026-01-01', 'day:2026-01-02']);
    expect(compact['day:2026-01-02'].pr).toEqual({ chakra: 10, taijutsu: 40 });
    expect(compact['day:2026-01-02'].challenge).toEqual(['taijutsu']);
    expect(compact['day:2026-01-01'].pr).toEqual({ chakra: -2 });
    expect(deriveTotals(compact).totalXp).toBe(deriveTotals(grants).totalXp);
  });

  it('não resume dias com subida de rank', () => {
    const grants = {
      'mission:a:2026-01-02': grant('mission:a:2026-01-02', '2026-01-02T10:00:00.000Z', { xp: 10, pr: { chakra: 40 } }),
      [rankUpKey('chakra', 'D')]: grant(rankUpKey('chakra', 'D'), '2026-01-02T10:00:01.000Z', { rankUp: { pillarId: 'chakra', to: 'D' } }),
    };
    expect(compactLedger(grants, '2026-06-01')).toBe(grants);
  });
});

// ─────────────────────────────────────────────────────────────
// Avaliação
// ─────────────────────────────────────────────────────────────

const lowest: AssessmentAnswers = Object.fromEntries(
  ASSESSMENT_QUESTIONS.filter((q) => q.kind === 'choice').map((q) => [q.id, (q.options || q.optionsByGender!.male)[0].id])
);
const highest: AssessmentAnswers = {
  for_freq: '5+',
  for_run: '10+',
  for_push: 'l3',
  body_restriction: 'no',
  int_books: '7+',
  int_study: '6+',
  int_course: 'yes',
  per_screen: '<1',
  per_meditate: 'daily',
  per_focus: 'mostly',
  vit_sleep: '7-9',
  vit_bedtime: 'fixed',
  vit_food: 'rarely',
  vit_water: '2+',
  agi_last: 'most',
  agi_this: 'tracked',
  agi_procr: 'rarely',
  agi_wake: 'always',
};
const fit = { heightCm: 175, weightKg: 70 };

describe('avaliação de despertar', () => {
  it('tem 19 perguntas e cada atributo vai até 100 pontos', () => {
    expect(ASSESSMENT_QUESTIONS).toHaveLength(19);
    const max = scoreAssessment(highest, fit, 'male').scores;
    expect(max).toEqual({ taijutsu: 100, ninjutsu: 100, genjutsu: 100, espirito: 100, chakra: 100 });
  });

  it('só termina com todas as respostas e altura e peso válidos', () => {
    expect(isAssessmentComplete(highest, fit)).toBe(true);
    expect(isAssessmentComplete(highest, { heightCm: 175 })).toBe(false);
    const missing = { ...highest };
    delete missing.per_focus;
    expect(isAssessmentComplete(missing, fit)).toBe(false);
  });

  it('nunca dá mais que C', () => {
    expect(scoreAssessment(highest, fit, 'male').ranks).toEqual(allRanks('C'));
    expect(scoreAssessment(lowest, fit, 'male').ranks).toEqual(allRanks('E'));
  });

  it('pontos de C sem a trava ficam em D', () => {
    // Inteligência: estuda 6h+ e fez curso (50) + 2 ou 3 livros (25) = 75, mas a trava pede estudo 3h+ com 2 ou 3 livros: cumpre
    const withLock = scoreAssessment({ ...lowest, int_books: '2-3', int_study: '6+', int_course: 'yes' }, fit, 'male');
    expect(withLock.scores.ninjutsu).toBe(75);
    expect(withLock.ranks.ninjutsu).toBe('C');
    // Percepção 75 pontos (meditação diária + foco quase sempre + 3 a 5 h de tela), mas a trava pede tela até 3h
    const noLock = scoreAssessment({ ...lowest, per_meditate: 'daily', per_focus: 'mostly', per_screen: '3-5' }, fit, 'male');
    expect(noLock.scores.genjutsu).toBe(75);
    expect(noLock.ranks.genjutsu).toBe('D');
    expect(noLock.notes.some((n) => n.startsWith('Percepção'))).toBe(true);
  });

  it('IMC ajusta Força e Vitalidade', () => {
    expect(bmiOf({ heightCm: 175, weightKg: 70 })).toBe(22.9);
    const normal = scoreAssessment(lowest, fit, 'male').scores;
    const obese = scoreAssessment(lowest, { heightCm: 170, weightKg: 105 }, 'male').scores;
    expect(normal.espirito).toBe(10);
    expect(obese.espirito).toBe(0);
    const strong = { ...lowest, for_freq: '5+', for_run: '10+', for_push: 'l3' };
    expect(scoreAssessment(strong, { heightCm: 170, weightKg: 105 }, 'male').scores.taijutsu).toBe(80);
  });

  it('IMC de 35 ou mais limita Força ao D; restrição médica põe em E', () => {
    const strong = { ...highest };
    expect(scoreAssessment(strong, { heightCm: 170, weightKg: 105 }, 'male').ranks.taijutsu).toBe('D');
    expect(scoreAssessment({ ...strong, body_restriction: 'yes' }, fit, 'male').ranks.taijutsu).toBe('E');
  });

  it('flexões têm escala própria para mulheres (mesmos ids, mesmos pontos)', () => {
    const female = scoreAssessment({ ...lowest, for_push: 'l3' }, fit, 'female');
    const male = scoreAssessment({ ...lowest, for_push: 'l3' }, fit, 'male');
    expect(female.scores.taijutsu).toBe(male.scores.taijutsu);
  });

  it('missões iniciais: uma por atributo, no rank dele', () => {
    const quests = starterQuests({ taijutsu: 'C', chakra: 'E', espirito: 'D', ninjutsu: 'E', genjutsu: 'D' });
    expect(quests).toHaveLength(5);
    quests.forEach((q) => expect(questRankFor(q.activityId, q.amount)).toBe(q.rank));
    expect(quests.find((q) => q.pillarId === 'taijutsu')?.rank).toBe('C');
    expect(quests.find((q) => q.pillarId === 'chakra')?.rank).toBe('E');
  });

  it('pode ser refeita só nos primeiros dias', () => {
    const stored = {
      v: 2,
      answers: {},
      body: {},
      scores: { taijutsu: 0, ninjutsu: 0, genjutsu: 0, espirito: 0, chakra: 0 },
      ranks: allRanks('E'),
      at: AT,
      firstAt: AT,
    };
    expect(canRetakeAssessment(undefined)).toBe(true);
    expect(canRetakeAssessment(stored, new Date('2026-12-05T12:00:00.000Z'))).toBe(true);
    expect(canRetakeAssessment(stored, new Date('2026-12-09T12:00:00.000Z'))).toBe(false);
  });
});

describe('Ranks 2.0 na sincronização', () => {
  const base = (at: string, firstAt?: string) =>
    ({ v: 1, answers: {}, body: {}, scores: {}, ranks: { taijutsu: 'E', chakra: 'E', espirito: 'E', ninjutsu: 'E', genjutsu: 'E' }, at, firstAt: firstAt || at }) as unknown as StoredAssessment;

  it('a avaliação mais recente vence, e a primeira data fica', () => {
    const a = base('2026-12-01T10:00:00.000Z');
    const b = { ...base('2026-12-08T10:00:00.000Z'), ranks: { ...a.ranks, taijutsu: 'D' } } as StoredAssessment;
    const merged = mergeAssessments(a, b)!;
    expect(merged.ranks.taijutsu).toBe('D');
    expect(merged.firstAt).toBe('2026-12-01T10:00:00.000Z');
    expect(mergeAssessments(undefined, b)).toBe(b);
    expect(mergeAssessments(a, undefined)).toBe(a);
  });

  it('a especificação de missão editada por último vence', () => {
    const merged = mergeQuestSpecs(
      { m1: { activityId: 'run', amount: 3, at: '2026-12-01T00:00:00.000Z' }, m2: { activityId: '', at: '2026-12-05T00:00:00.000Z' } } as never,
      { m1: { activityId: 'run', amount: 5, at: '2026-12-03T00:00:00.000Z' }, m2: { activityId: 'pushups', amount: 10, at: '2026-12-02T00:00:00.000Z' } } as never
    );
    expect((merged.m1 as { amount?: number }).amount).toBe(5);
    expect(merged.m2.activityId).toBe('');
  });
});
