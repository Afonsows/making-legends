import { MissionRank, PillarId, UserRankId } from '../theme/types';
import { DayRecord, RewardGrant } from './types';
import { addDaysToDateString, getWeekKey } from './dateUtils';
import { RANK_MIN_LEVELS } from './xpEngine';

/**
 * SISTEMA DE RANKS 2.0
 * ─────────────────────────────────────────────────────────────
 * Cada atributo (FOR, AGI, VIT, INT, PER) tem o seu rank, do E ao S.
 * A avaliação de despertar define o ponto de partida (no máximo C).
 * Dali para cima o rank sobe com Pontos de Rank (PR), desafios de rank,
 * constância e uma Missão de Prova. O XP continua existindo (nível,
 * Ouro, chefes), mas não decide mais o rank.
 *
 * Tudo é derivado do livro-razão: cada missão concluída é um lançamento
 * com os PR que deu; cada promoção é um lançamento `rankup:`. Desmarcar
 * devolve exatamente o que foi dado, inclusive a promoção.
 *
 * TODOS os números ficam em `RANK_RULES`. A simulação
 * (`scripts/simular-ranks.cjs`) usa os mesmos valores.
 */

export const RANK_LETTERS: MissionRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
export const ATTRIBUTES: PillarId[] = ['taijutsu', 'chakra', 'espirito', 'ninjutsu', 'genjutsu'];

/** Nome de cada atributo na tela (os ids internos não mudam, para não quebrar a sincronização). */
export const ATTRIBUTE_LABEL: Record<PillarId, string> = {
  taijutsu: 'Força',
  chakra: 'Agilidade',
  espirito: 'Vitalidade',
  ninjutsu: 'Inteligência',
  genjutsu: 'Percepção',
};

export const rankIdx = (rank: MissionRank | undefined): number => Math.max(0, RANK_LETTERS.indexOf(rank || 'E'));
export const rankAt = (idx: number): MissionRank => RANK_LETTERS[Math.max(0, Math.min(RANK_LETTERS.length - 1, idx))];
export const nextRank = (rank: MissionRank): MissionRank | null => (rank === 'S' ? null : rankAt(rankIdx(rank) + 1));

export interface PromotionRule {
  /** Pontos de Rank acumulados no rank atual. */
  pr: number;
  /** Desafios de rank concluídos (semanas diferentes) no rank atual. */
  challenges: number;
  /** Parte dos dias cumpridos na janela (dias encerrados, antes de hoje). */
  constancy: { pct: number; days: number } | null;
  /** Ouro pago na promoção. */
  ryo: number;
}

export const RANK_RULES = {
  /** PR por missão concluída, comparando o rank da missão com o do atributo. */
  prOwn: 10,
  prBelow: 2,
  prChallenge: 40,
  /** Missão livre (fora do catálogo) dá pouco PR: o caminho para subir é o catálogo. */
  prFree: 2,
  /** Dia cumprido num quadro de operação. */
  prBoardDay: 10,
  /** Dia não cumprido: cada missão prevista que faltou tira 1/5 do XP base e do PR que daria. */
  penaltyFraction: 0.2,
  /** Até quantos dias depois uma correção ainda desfaz a perda (1 = até o fim do dia seguinte). */
  correctionWindowDays: 1,
  /** Desafio de rank: missão do catálogo um rank acima, 1 por semana em cada atributo. */
  challengesPerWeek: 1,
  challengeXpBonusPct: 25,
  challengeRyoBonusPct: 50,
  /** Missões que pagam XP e PR por dia, pelo rank de caçador. */
  slots: { E: 5, D: 6, C: 7, B: 8, A: 9, S: 10 } as Record<MissionRank, number>,
  /** Meta do dia (parte do XP previsto) pelo rank de caçador. */
  dayGoal: { E: 0.5, D: 0.6, C: 0.7, B: 0.75, A: 0.8, S: 0.85 } as Record<MissionRank, number>,
  /** Requisitos para sair de cada rank. */
  promotion: {
    E: { pr: 200, challenges: 2, constancy: null, ryo: 300 },
    D: { pr: 700, challenges: 3, constancy: { pct: 0.6, days: 28 }, ryo: 600 },
    C: { pr: 1800, challenges: 4, constancy: { pct: 0.7, days: 28 }, ryo: 1200 },
    B: { pr: 4500, challenges: 5, constancy: { pct: 0.8, days: 56 }, ryo: 2500 },
    A: { pr: 10000, challenges: 6, constancy: { pct: 0.85, days: 84 }, ryo: 5000 },
  } as Record<Exclude<MissionRank, 'S'>, PromotionRule>,
  /** Rank máximo que a avaliação de despertar pode dar. */
  assessmentMax: 'C' as MissionRank,
  /** Dias, depois da primeira avaliação, em que ela ainda pode ser refeita. */
  reassessDays: 7,
};

// ─────────────────────────────────────────────────────────────
// Rank de caçador
// ─────────────────────────────────────────────────────────────

export type AttributeRanks = Record<PillarId, MissionRank>;

export const allRanks = (rank: MissionRank): AttributeRanks => ({
  taijutsu: rank,
  chakra: rank,
  espirito: rank,
  ninjutsu: rank,
  genjutsu: rank,
});

/** Id interno do rank de caçador por letra (os ids antigos continuam, para não quebrar a sincronização). */
export const HUNTER_ID_BY_LETTER: Record<MissionRank, UserRankId> = {
  E: 'aspirante',
  D: 'genin',
  C: 'chunin',
  B: 'jonin',
  A: 'anbu',
  S: 'sannin',
};

/** Rank de caçador = o rank que pelo menos 3 dos 5 atributos alcançaram. */
export function hunterRankLetter(ranks: AttributeRanks): MissionRank {
  const sorted = ATTRIBUTES.map((p) => rankIdx(ranks[p])).sort((a, b) => b - a);
  return rankAt(sorted[2]);
}

/** Caçador Nacional: os 5 atributos em S. */
export const isNationalHunter = (ranks: AttributeRanks): boolean => ATTRIBUTES.every((p) => ranks[p] === 'S');

export function hunterRankId(ranks: AttributeRanks): UserRankId {
  return isNationalHunter(ranks) ? 'kage' : HUNTER_ID_BY_LETTER[hunterRankLetter(ranks)];
}

/** Letra do rank de caçador a partir do id interno (Nacional conta como S). */
export const letterOfRankId = (rankId: UserRankId | undefined): MissionRank =>
  rankId === 'kage' ? 'S' : ((Object.keys(HUNTER_ID_BY_LETTER) as MissionRank[]).find((l) => HUNTER_ID_BY_LETTER[l] === rankId) || 'E');

/**
 * Nível equivalente ao rank de caçador. Classes, habilidades, aura, bônus de Ouro e o
 * chefe do portão eram liberados pelo nível; agora seguem o rank (que não vem mais do XP).
 */
export const rankLevelOf = (rankId: UserRankId | undefined): number => RANK_MIN_LEVELS[rankId || 'aspirante'] || 1;

/** Meta do dia (fração do XP previsto) pelo rank de caçador. */
export const dayGoalOfRankId = (rankId: UserRankId | undefined): number => RANK_RULES.dayGoal[letterOfRankId(rankId)];

export const slotsFor = (hunter: MissionRank): number => RANK_RULES.slots[hunter];
export const dayGoalFor = (hunter: MissionRank): number => RANK_RULES.dayGoal[hunter];

// ─────────────────────────────────────────────────────────────
// Catálogo: o rank vem da medida
// ─────────────────────────────────────────────────────────────

export interface QuestActivity {
  id: string;
  pillarId: PillarId;
  label: string;
  /** Unidade da quantidade (vazio = missão sem medida, de rank fixo). */
  unit?: string;
  /** Quantidade mínima para cada rank, de E a S (null = não existe nesse rank). */
  tiers?: (number | null)[];
  /** Rank de uma missão sem medida. */
  fixedRank?: MissionRank;
  /** Passo do campo de quantidade. */
  step?: number;
  /** Texto curto para o título gerado (ex.: "Correr {n} km"). */
  titleTemplate: string;
}

export const QUEST_CATALOG: QuestActivity[] = [
  // Força
  { id: 'corrida', pillarId: 'taijutsu', label: 'Corrida', unit: 'km', step: 0.5, tiers: [1, 3, 8, 16, 25, 38], titleTemplate: 'Correr {n} km' },
  { id: 'caminhada', pillarId: 'taijutsu', label: 'Caminhada', unit: 'km', step: 0.5, tiers: [2, 5, 10, 20, 30, 50], titleTemplate: 'Caminhar {n} km' },
  { id: 'ciclismo', pillarId: 'taijutsu', label: 'Ciclismo', unit: 'km', step: 1, tiers: [5, 15, 30, 60, 100, 160], titleTemplate: 'Pedalar {n} km' },
  { id: 'natacao', pillarId: 'taijutsu', label: 'Natação', unit: 'm', step: 50, tiers: [200, 500, 1000, 2000, 3500, 5000], titleTemplate: 'Nadar {n} m' },
  { id: 'flexoes', pillarId: 'taijutsu', label: 'Flexões no dia', unit: 'flexões', step: 5, tiers: [10, 30, 60, 100, 200, 400], titleTemplate: '{n} flexões' },
  { id: 'treino', pillarId: 'taijutsu', label: 'Treino de força ou funcional', unit: 'min', step: 5, tiers: [15, 30, 45, 75, null, null], titleTemplate: 'Treino de {n} min' },
  // Inteligência
  { id: 'leitura', pillarId: 'ninjutsu', label: 'Leitura', unit: 'páginas', step: 5, tiers: [5, 15, 30, 50, 80, 120], titleTemplate: 'Ler {n} páginas' },
  { id: 'estudo', pillarId: 'ninjutsu', label: 'Estudo focado', unit: 'min', step: 15, tiers: [15, 30, 60, 120, 180, 240], titleTemplate: 'Estudar {n} min' },
  { id: 'livro', pillarId: 'ninjutsu', label: 'Livro terminado', unit: 'páginas do livro', step: 10, tiers: [null, null, 1, 200, 400, null], titleTemplate: 'Terminar um livro de {n} páginas' },
  // Percepção
  { id: 'meditacao', pillarId: 'genjutsu', label: 'Meditação', unit: 'min', step: 1, tiers: [3, 10, 20, 30, 45, 60], titleTemplate: 'Meditar {n} min' },
  { id: 'foco', pillarId: 'genjutsu', label: 'Foco profundo sem celular', unit: 'min seguidos', step: 5, tiers: [15, 25, 50, 90, 150, 240], titleTemplate: 'Foco profundo de {n} min' },
  // Vitalidade
  { id: 'passos', pillarId: 'espirito', label: 'Passos no dia', unit: 'passos', step: 500, tiers: [5000, 8000, 12000, 18000, 25000, 35000], titleTemplate: '{n} passos' },
  { id: 'agua', pillarId: 'espirito', label: 'Água', unit: 'litros', step: 0.5, tiers: [2, 3, null, null, null, null], titleTemplate: 'Beber {n} L de água' },
  { id: 'sono-7h', pillarId: 'espirito', label: 'Dormir 7 h ou mais', fixedRank: 'D', titleTemplate: 'Dormir 7 h ou mais' },
  { id: 'sono-fixo', pillarId: 'espirito', label: 'Dormir 7 h ou mais em horário fixo (±30 min)', fixedRank: 'C', titleTemplate: 'Dormir 7 h em horário fixo' },
  { id: 'refeicao', pillarId: 'espirito', label: 'Refeição saudável', fixedRank: 'E', titleTemplate: 'Refeição saudável' },
  { id: 'sem-ultra', pillarId: 'espirito', label: 'Dia sem ultraprocessados', fixedRank: 'D', titleTemplate: 'Dia sem ultraprocessados' },
  { id: 'sem-ultra-acucar', pillarId: 'espirito', label: 'Dia sem ultraprocessados e sem açúcar', fixedRank: 'C', titleTemplate: 'Dia sem ultraprocessados e sem açúcar' },
  // Agilidade
  { id: 'acordar', pillarId: 'chakra', label: 'Acordar no horário, sem soneca', fixedRank: 'E', titleTemplate: 'Acordar no horário, sem soneca' },
  { id: 'planejar', pillarId: 'chakra', label: 'Planejar o dia seguinte', fixedRank: 'E', titleTemplate: 'Planejar o dia seguinte' },
  { id: 'mais-dificil', pillarId: 'chakra', label: 'Começar pelo mais difícil antes das 10h', fixedRank: 'D', titleTemplate: 'Começar pelo mais difícil antes das 10h' },
  { id: 'prioridades', pillarId: 'chakra', label: 'Concluir as 3 tarefas prioritárias do dia', fixedRank: 'C', titleTemplate: 'Concluir as 3 prioridades do dia' },
  { id: 'sem-redes', pillarId: 'chakra', label: 'Sem redes sociais (horas acordado)', unit: 'horas', step: 1, tiers: [2, 4, 8, null, null, null], titleTemplate: '{n} h sem redes sociais' },
  { id: 'sem-redes-dia', pillarId: 'chakra', label: 'O dia inteiro sem redes sociais', fixedRank: 'B', titleTemplate: 'O dia inteiro sem redes sociais' },
];

export const questActivity = (id: string | undefined): QuestActivity | undefined =>
  id ? QUEST_CATALOG.find((a) => a.id === id) : undefined;

/** Rank de uma missão do catálogo pela quantidade (null = abaixo do mínimo do E). */
export function questRankFor(activityId: string, amount?: number): MissionRank | null {
  const activity = questActivity(activityId);
  if (!activity) return null;
  if (activity.fixedRank) return activity.fixedRank;
  const value = Number(amount);
  if (!Number.isFinite(value) || !activity.tiers) return null;
  let found: MissionRank | null = null;
  activity.tiers.forEach((min, i) => {
    if (min !== null && value >= min) found = RANK_LETTERS[i];
  });
  return found;
}

/** Menor quantidade que dá cada rank (para mostrar a régua da atividade). */
export function tierLabel(activity: QuestActivity, rank: MissionRank): string | null {
  if (activity.fixedRank) return activity.fixedRank === rank ? '✓' : null;
  const min = activity.tiers?.[rankIdx(rank)];
  return min === null || min === undefined ? null : `${min.toLocaleString('pt-BR')}+`;
}

export function questTitle(activityId: string, amount?: number): string {
  const activity = questActivity(activityId);
  if (!activity) return '';
  const n = amount === undefined ? '' : Number(amount).toLocaleString('pt-BR');
  return activity.titleTemplate.replace('{n}', n);
}

/** Especificação de uma missão do catálogo (guardada no perfil, por missão). */
export interface QuestSpec {
  activityId: string;
  amount?: number;
  /** Instante da última edição (vale a mais recente entre aparelhos). */
  at: string;
}

// ─────────────────────────────────────────────────────────────
// Acesso e Pontos de Rank
// ─────────────────────────────────────────────────────────────

export type QuestAccess = 'open' | 'challenge' | 'locked';

export interface QuestAccessInfo {
  access: QuestAccess;
  reason: string;
}

/**
 * O que o atributo pode pegar:
 *  - missão do seu rank ou abaixo: liberada;
 *  - um rank acima, do catálogo: desafio de rank (1 por semana);
 *  - um rank acima, livre: bloqueada (missão livre vale até o seu rank);
 *  - dois ou mais acima: bloqueada.
 */
export function questAccess(attrRank: MissionRank, questRank: MissionRank, isCatalog: boolean): QuestAccessInfo {
  const diff = rankIdx(questRank) - rankIdx(attrRank);
  if (diff <= 0) return { access: 'open', reason: diff === 0 ? 'Do seu rank' : 'Abaixo do seu rank' };
  if (diff === 1) {
    return isCatalog
      ? { access: 'challenge', reason: 'Desafio de rank: 1 por semana neste atributo' }
      : { access: 'locked', reason: `Missão livre vale até o seu rank (${attrRank})` };
  }
  return { access: 'locked', reason: `Dois ranks acima do seu. Libera quando este atributo chegar ao ${rankAt(rankIdx(questRank) - 1)}` };
}

/** PR que uma missão concluída dá ao atributo. */
export function completionPr(attrRank: MissionRank, questRank: MissionRank, isCatalog: boolean): number {
  const diff = rankIdx(questRank) - rankIdx(attrRank);
  if (diff > 1) return 0;
  if (!isCatalog) return diff > 0 ? 0 : RANK_RULES.prFree;
  if (diff < 0) return RANK_RULES.prBelow;
  if (diff === 0) return RANK_RULES.prOwn;
  return RANK_RULES.prChallenge;
}

/** Rank que vale numa missão: catálogo pela medida; livre, o escolhido (até o rank do atributo). */
export function effectiveQuestRank(
  mission: { rank: MissionRank; pillarId: PillarId },
  spec: QuestSpec | undefined,
  attrRank: MissionRank
): { rank: MissionRank; isCatalog: boolean } {
  if (spec) {
    const activity = questActivity(spec.activityId);
    const rank = activity ? questRankFor(spec.activityId, spec.amount) : null;
    if (activity && rank) return { rank, isCatalog: true };
  }
  const rank = rankIdx(mission.rank) > rankIdx(attrRank) ? attrRank : mission.rank;
  return { rank, isCatalog: false };
}

// ─────────────────────────────────────────────────────────────
// Estado de cada atributo (derivado do livro-razão)
// ─────────────────────────────────────────────────────────────

export const RANKUP_PREFIX = 'rankup:';
export const rankUpKey = (pillarId: PillarId, to: MissionRank) => `${RANKUP_PREFIX}${pillarId}:${to}`;
export const PENALTY_PREFIX = 'penalty:';
export const dayPenaltyKey = (date: string) => `${PENALTY_PREFIX}day:${date}`;
export const boardPenaltyKey = (challengeId: string, date: string) => `${PENALTY_PREFIX}board:${challengeId}:${date}`;

export interface Placement {
  ranks: AttributeRanks;
  /** Instante em que o rank de partida passou a valer. */
  at: string;
}

/** Sem avaliação, todos os atributos ficam em E a partir do lançamento dos Ranks 2.0. */
export const RANKS_V2_EPOCH = '2026-12-05T00:00:00.000Z';

export function placementOf(assessment?: { ranks?: Partial<AttributeRanks>; at?: string } | null): Placement {
  const ranks = allRanks('E');
  if (assessment?.ranks) {
    ATTRIBUTES.forEach((p) => {
      const r = assessment.ranks![p];
      if (r && RANK_LETTERS.includes(r)) ranks[p] = rankIdx(r) > rankIdx(RANK_RULES.assessmentMax) ? RANK_RULES.assessmentMax : r;
    });
  }
  return { ranks, at: assessment?.at || RANKS_V2_EPOCH };
}

export interface RequirementStatus {
  have: number;
  need: number;
  met: boolean;
}

export interface AttributeState {
  pillarId: PillarId;
  rank: MissionRank;
  /** Desde quando está neste rank (ISO). */
  since: string;
  pr: number;
  challengeWeeks: string[];
  next: MissionRank | null;
  requirements: {
    pr: RequirementStatus;
    challenges: RequirementStatus;
    /** Constância em % (0 a 100); null quando o rank não exige. */
    constancy: (RequirementStatus & { days: number }) | null;
  } | null;
  /** Tudo cumprido: a próxima missão do catálogo do rank de cima é a Missão de Prova. */
  trialReady: boolean;
  /** Desafio de rank já usado nesta semana. */
  challengeUsedThisWeek: boolean;
}

export type RankState = Record<PillarId, AttributeState>;

const grantTime = (g: RewardGrant) => g.createdAt || `${g.date}T00:00:00.000Z`;

/** Ranks atuais: o de partida mais as promoções que ainda valem, em ordem. */
export function currentRanks(placement: Placement, grants: Record<string, RewardGrant>): { ranks: AttributeRanks; since: Record<PillarId, string> } {
  const ranks = { ...placement.ranks };
  const since = Object.fromEntries(ATTRIBUTES.map((p) => [p, placement.at])) as Record<PillarId, string>;
  // Promoções anteriores à avaliação (refeita) não valem
  const ups = Object.values(grants || {})
    .filter((g) => g?.rankUp && grantTime(g) > placement.at)
    .sort((a, b) => rankIdx(a.rankUp!.to) - rankIdx(b.rankUp!.to) || grantTime(a).localeCompare(grantTime(b)));
  ups.forEach((g) => {
    const { pillarId, to } = g.rankUp!;
    if (!ranks[pillarId]) return;
    if (rankIdx(to) === rankIdx(ranks[pillarId]) + 1) {
      ranks[pillarId] = to;
      since[pillarId] = grantTime(g);
    }
  });
  return { ranks, since };
}

/** Constância: dias cumpridos ÷ dias da janela (os `days` dias antes de hoje). */
export function constancyPct(dayLog: Record<string, DayRecord>, today: string, days: number): number {
  let done = 0;
  for (let i = 1; i <= days; i++) {
    if (dayLog?.[addDaysToDateString(today, -i)]?.completed) done++;
  }
  return days > 0 ? Math.round((done / days) * 100) : 0;
}

export function deriveRankState(
  placement: Placement,
  grants: Record<string, RewardGrant>,
  dayLog: Record<string, DayRecord>,
  today: string
): RankState {
  const { ranks, since } = currentRanks(placement, grants);
  const list = Object.values(grants || {}).filter(Boolean);
  const week = getWeekKey(today);

  return Object.fromEntries(
    ATTRIBUTES.map((pillarId) => {
      const rank = ranks[pillarId];
      const from = since[pillarId];
      const inRank = list.filter((g) => grantTime(g) > from);
      const pr = Math.max(0, inRank.reduce((acc, g) => acc + (g.pr?.[pillarId] || 0), 0));
      const challengeWeeks = Array.from(
        new Set(inRank.filter((g) => (g.challenge || []).includes(pillarId)).map((g) => getWeekKey(g.date)))
      ).sort();
      const challengeUsedThisWeek = list.some((g) => (g.challenge || []).includes(pillarId) && getWeekKey(g.date) === week);
      const next = nextRank(rank);
      let requirements: AttributeState['requirements'] = null;
      let trialReady = false;
      if (next) {
        const rule = RANK_RULES.promotion[rank as Exclude<MissionRank, 'S'>];
        const constancy = rule.constancy
          ? (() => {
              const have = constancyPct(dayLog, today, rule.constancy!.days);
              const need = Math.round(rule.constancy!.pct * 100);
              return { have, need, met: have >= need, days: rule.constancy!.days };
            })()
          : null;
        requirements = {
          pr: { have: Math.floor(pr), need: rule.pr, met: pr >= rule.pr },
          challenges: { have: challengeWeeks.length, need: rule.challenges, met: challengeWeeks.length >= rule.challenges },
          constancy,
        };
        trialReady = requirements.pr.met && requirements.challenges.met && (!constancy || constancy.met);
      }
      const state: AttributeState = { pillarId, rank, since: from, pr, challengeWeeks, next, requirements, trialReady, challengeUsedThisWeek };
      return [pillarId, state];
    })
  ) as RankState;
}

export const ranksOf = (state: RankState): AttributeRanks =>
  Object.fromEntries(ATTRIBUTES.map((p) => [p, state[p].rank])) as AttributeRanks;

// ─────────────────────────────────────────────────────────────
// Missão concluída: o que paga
// ─────────────────────────────────────────────────────────────

export interface CompletionPlan {
  allowed: boolean;
  reason?: string;
  questRank: MissionRank;
  isCatalog: boolean;
  /** Esta conclusão é um desafio de rank (um acima). */
  isChallenge: boolean;
  /** Esta conclusão é a Missão de Prova: promove o atributo. */
  isTrial: boolean;
  /** Dentro do limite de missões que pagam hoje. */
  paid: boolean;
  /** Multiplicadores sobre o XP e o Ouro base da missão. */
  xpMultiplier: number;
  ryoMultiplier: number;
  pr: number;
}

/**
 * Decide o que uma missão concluída hoje paga. `paidToday` = quantas
 * missões já pagaram hoje (o limite vem do rank de caçador).
 */
export function planCompletion(
  attr: AttributeState,
  questRank: MissionRank,
  isCatalog: boolean,
  hunter: MissionRank,
  paidToday: number
): CompletionPlan {
  const access = questAccess(attr.rank, questRank, isCatalog);
  const base = { questRank, isCatalog, isChallenge: false, isTrial: false, paid: false, xpMultiplier: 1, ryoMultiplier: 1, pr: 0 };
  if (access.access === 'locked') return { ...base, allowed: false, reason: access.reason };

  const isChallenge = access.access === 'challenge';
  const isTrial = isChallenge && attr.trialReady;
  // A Missão de Prova não esbarra no limite semanal de desafios
  if (isChallenge && !isTrial && attr.challengeUsedThisWeek) {
    return { ...base, allowed: false, reason: 'O desafio de rank deste atributo já foi feito nesta semana' };
  }
  const paid = paidToday < slotsFor(hunter);
  return {
    ...base,
    allowed: true,
    isChallenge,
    isTrial,
    paid,
    xpMultiplier: isChallenge ? 1 + RANK_RULES.challengeXpBonusPct / 100 : 1,
    ryoMultiplier: isChallenge ? 1 + RANK_RULES.challengeRyoBonusPct / 100 : 1,
    pr: paid ? completionPr(attr.rank, questRank, isCatalog) : 0,
  };
}

// ─────────────────────────────────────────────────────────────
// Dia não cumprido
// ─────────────────────────────────────────────────────────────

export interface MissedQuest {
  baseXp: number;
  pillarId: PillarId;
  questRank: MissionRank;
  isCatalog: boolean;
}

export interface DayLoss {
  /** XP perdido (positivo), soma de `pillarXp`. */
  xp: number;
  pillarXp: Partial<Record<PillarId, number>>;
  pr: Partial<Record<PillarId, number>>;
}

/** Perda de um dia não cumprido: 1/5 do XP base e do PR de cada missão que faltou. */
export function dayPenalty(missed: MissedQuest[], ranks: AttributeRanks): DayLoss {
  const f = RANK_RULES.penaltyFraction;
  const rawXp: Partial<Record<PillarId, number>> = {};
  const pr: Partial<Record<PillarId, number>> = {};
  missed.forEach((m) => {
    rawXp[m.pillarId] = (rawXp[m.pillarId] || 0) + Math.max(0, m.baseXp) * f;
    const value = completionPr(ranks[m.pillarId] || 'E', m.questRank, m.isCatalog) * f;
    if (value > 0) pr[m.pillarId] = Math.round(((pr[m.pillarId] || 0) + value) * 100) / 100;
  });
  const pillarXp: Partial<Record<PillarId, number>> = {};
  let xp = 0;
  (Object.keys(rawXp) as PillarId[]).forEach((p) => {
    const value = Math.round(rawXp[p] || 0);
    if (value > 0) {
      pillarXp[p] = value;
      xp += value;
    }
  });
  return { xp, pillarXp, pr };
}

/** Missão um rank acima do atributo é desafio: opcional, fora da meta do dia e da perda. */
export const isOptionalQuest = (attrRank: MissionRank, questRank: MissionRank): boolean =>
  rankIdx(questRank) > rankIdx(attrRank);
