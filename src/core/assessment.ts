import { MissionRank, PillarId } from '../theme/types';
import { TimeOfDay } from './types';
import { ATTRIBUTE_LABEL, AttributeRanks, RANK_RULES, rankIdx, rankAt, questTitle } from './ranks';

/**
 * AVALIAÇÃO DE DESPERTAR (versão 2)
 * ─────────────────────────────────────────────────────────────
 * 19 perguntas. Cada atributo soma de 0 a 100 pontos:
 *   < 35 → E · 35 a 64 → D · 65 ou mais → C, se cumprir a TRAVA do atributo.
 * A trava exige um fato concreto (ex.: correr 6 km), para que respostas
 * medianas não somem um C. A avaliação nunca dá mais que C: B, A e S
 * só se conquistam jogando.
 */

export type Gender = 'male' | 'female';

export interface AssessmentOption {
  id: string;
  label: string;
  points: number;
}

export interface AssessmentQuestion {
  id: string;
  /** Atributo que a pergunta mede ('body' = dados do corpo). */
  group: PillarId | 'body';
  text: string;
  kind: 'choice' | 'body';
  options?: AssessmentOption[];
  /** Opções que dependem do sexo (flexões). */
  optionsByGender?: Record<Gender, AssessmentOption[]>;
  hint?: string;
}

export const ASSESSMENT_VERSION = 2;

export const ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [
  // ── Corpo e Força ──
  {
    id: 'for_freq',
    group: 'taijutsu',
    kind: 'choice',
    text: 'Nas últimas 8 semanas, quantos dias por semana você treinou 30 minutos ou mais?',
    options: [
      { id: '0', label: 'Nenhum', points: 0 },
      { id: '1-2', label: '1 ou 2 dias', points: 15 },
      { id: '3-4', label: '3 ou 4 dias', points: 30 },
      { id: '5+', label: '5 dias ou mais', points: 40 },
    ],
  },
  {
    id: 'for_run',
    group: 'taijutsu',
    kind: 'choice',
    text: 'Quanto você corre hoje sem parar?',
    options: [
      { id: '0', label: 'Não corro', points: 0 },
      { id: '2', label: 'Até 2 km', points: 8 },
      { id: '5', label: 'De 3 a 5 km', points: 18 },
      { id: '10', label: 'De 6 a 10 km', points: 28 },
      { id: '10+', label: 'Mais de 10 km', points: 35 },
    ],
  },
  {
    id: 'for_push',
    group: 'taijutsu',
    kind: 'choice',
    text: 'Quantas flexões seguidas você faz com boa forma (corpo reto, peito perto do chão)?',
    optionsByGender: {
      male: [
        { id: 'l0', label: 'De 0 a 4', points: 0 },
        { id: 'l1', label: 'De 5 a 14', points: 8 },
        { id: 'l2', label: 'De 15 a 29', points: 16 },
        { id: 'l3', label: '30 ou mais', points: 25 },
      ],
      female: [
        { id: 'l0', label: 'De 0 a 1', points: 0 },
        { id: 'l1', label: 'De 2 a 7', points: 8 },
        { id: 'l2', label: 'De 8 a 15', points: 16 },
        { id: 'l3', label: '16 ou mais', points: 25 },
      ],
    },
  },
  {
    id: 'body',
    group: 'body',
    kind: 'body',
    text: 'Qual a sua altura e o seu peso?',
    hint: 'Usados só para calcular o IMC, que ajusta Força e Vitalidade. Ficam guardados na sua conta.',
  },
  {
    id: 'body_restriction',
    group: 'body',
    kind: 'choice',
    text: 'Algum médico já restringiu atividade física para você?',
    options: [
      { id: 'no', label: 'Não', points: 0 },
      { id: 'yes', label: 'Sim', points: 0 },
    ],
  },
  // ── Inteligência ──
  {
    id: 'int_books',
    group: 'ninjutsu',
    kind: 'choice',
    text: 'Quantos livros você terminou nos últimos 6 meses?',
    options: [
      { id: '0', label: 'Nenhum', points: 0 },
      { id: '1', label: '1', points: 12 },
      { id: '2-3', label: '2 ou 3', points: 25 },
      { id: '4-6', label: 'De 4 a 6', points: 38 },
      { id: '7+', label: '7 ou mais', points: 50 },
    ],
  },
  {
    id: 'int_study',
    group: 'ninjutsu',
    kind: 'choice',
    text: 'Quantas horas por semana você estuda (curso, faculdade, idioma)?',
    options: [
      { id: '0', label: 'Nenhuma', points: 0 },
      { id: '1-2', label: '1 ou 2 horas', points: 10 },
      { id: '3-5', label: 'De 3 a 5 horas', points: 20 },
      { id: '6+', label: '6 horas ou mais', points: 30 },
    ],
  },
  {
    id: 'int_course',
    group: 'ninjutsu',
    kind: 'choice',
    text: 'Concluiu algum curso ou certificação no último ano?',
    options: [
      { id: 'no', label: 'Não', points: 0 },
      { id: 'yes', label: 'Sim', points: 20 },
    ],
  },
  // ── Percepção ──
  {
    id: 'per_screen',
    group: 'genjutsu',
    kind: 'choice',
    text: 'Quanto tempo de tela por diversão você tem por dia (redes, vídeos, jogos)?',
    options: [
      { id: '5+', label: '5 horas ou mais', points: 0 },
      { id: '3-5', label: 'De 3 a 5 horas', points: 10 },
      { id: '1-3', label: 'De 1 a 3 horas', points: 25 },
      { id: '<1', label: 'Menos de 1 hora', points: 35 },
    ],
  },
  {
    id: 'per_meditate',
    group: 'genjutsu',
    kind: 'choice',
    text: 'Você medita?',
    options: [
      { id: 'never', label: 'Nunca', points: 0 },
      { id: 'sometimes', label: 'Às vezes', points: 10 },
      { id: '3x', label: '3 vezes por semana ou mais', points: 20 },
      { id: 'daily', label: 'Todo dia', points: 30 },
    ],
  },
  {
    id: 'per_focus',
    group: 'genjutsu',
    kind: 'choice',
    text: 'Você consegue 45 minutos de foco sem olhar o celular?',
    options: [
      { id: 'rarely', label: 'Quase nunca', points: 0 },
      { id: 'sometimes', label: 'Às vezes', points: 15 },
      { id: 'mostly', label: 'Quase sempre', points: 35 },
    ],
  },
  // ── Vitalidade ──
  {
    id: 'vit_sleep',
    group: 'espirito',
    kind: 'choice',
    text: 'Quantas horas você dorme por noite?',
    options: [
      { id: '<6', label: 'Menos de 6', points: 0 },
      { id: '6-7', label: 'De 6 a 7', points: 15 },
      { id: '7-9', label: 'De 7 a 9', points: 35 },
      { id: '9+', label: 'Mais de 9', points: 15 },
    ],
  },
  {
    id: 'vit_bedtime',
    group: 'espirito',
    kind: 'choice',
    text: 'Seu horário de dormir é…',
    options: [
      { id: 'irregular', label: 'Irregular', points: 0 },
      { id: 'mostly', label: 'Mais ou menos fixo', points: 10 },
      { id: 'fixed', label: 'Fixo', points: 20 },
    ],
  },
  {
    id: 'vit_food',
    group: 'espirito',
    kind: 'choice',
    text: 'Com que frequência você come fast food ou ultraprocessados?',
    options: [
      { id: 'daily', label: 'Quase todo dia', points: 0 },
      { id: '2-4', label: 'De 2 a 4 vezes por semana', points: 10 },
      { id: 'rarely', label: 'Raramente', points: 25 },
    ],
  },
  {
    id: 'vit_water',
    group: 'espirito',
    kind: 'choice',
    text: 'Quanta água você bebe por dia?',
    options: [
      { id: '<1', label: 'Menos de 1 litro', points: 0 },
      { id: '1-2', label: 'De 1 a 2 litros', points: 5 },
      { id: '2+', label: '2 litros ou mais', points: 10 },
    ],
  },
  // ── Agilidade ──
  {
    id: 'agi_last',
    group: 'chakra',
    kind: 'choice',
    text: 'E as metas do ano passado?',
    options: [
      { id: 'none', label: 'Não defini metas', points: 0 },
      { id: 'little', label: 'Cumpri pouco', points: 8 },
      { id: 'half', label: 'Cumpri cerca de metade', points: 20 },
      { id: 'most', label: 'Cumpri quase todas', points: 35 },
    ],
  },
  {
    id: 'agi_this',
    group: 'chakra',
    kind: 'choice',
    text: 'E as metas deste ano?',
    options: [
      { id: 'none', label: 'Não tenho', points: 0 },
      { id: 'head', label: 'Só na cabeça', points: 5 },
      { id: 'written', label: 'Escritas', points: 12 },
      { id: 'tracked', label: 'Escritas e acompanho toda semana', points: 25 },
    ],
  },
  {
    id: 'agi_procr',
    group: 'chakra',
    kind: 'choice',
    text: 'Quanto você adia o que precisa fazer?',
    options: [
      { id: 'most', label: 'Adio quase tudo', points: 0 },
      { id: 'sometimes', label: 'Às vezes', points: 15 },
      { id: 'rarely', label: 'Raramente', points: 25 },
    ],
  },
  {
    id: 'agi_wake',
    group: 'chakra',
    kind: 'choice',
    text: 'Seu horário de acordar é…',
    options: [
      { id: 'irregular', label: 'Irregular', points: 0 },
      { id: 'weekdays', label: 'Fixo nos dias úteis', points: 8 },
      { id: 'always', label: 'Fixo todo dia', points: 15 },
    ],
  },
];

export const ASSESSMENT_GROUP_LABEL: Record<PillarId | 'body', string> = { ...ATTRIBUTE_LABEL, body: 'Corpo' };

export interface AssessmentAnswers {
  [questionId: string]: string | undefined;
}

export interface BodyData {
  heightCm?: number;
  weightKg?: number;
}

export interface AssessmentResult {
  scores: Record<PillarId, number>;
  ranks: AttributeRanks;
  bmi: number | null;
  /** Observações para a tela de resultado (trava não cumprida, IMC, restrição...). */
  notes: string[];
}

export const optionsOf = (q: AssessmentQuestion, gender: Gender): AssessmentOption[] =>
  q.optionsByGender ? q.optionsByGender[gender] : q.options || [];

export function bmiOf(body: BodyData): number | null {
  const h = Number(body.heightCm) / 100;
  const w = Number(body.weightKg);
  if (!Number.isFinite(h) || !Number.isFinite(w) || h < 1 || h > 2.5 || w < 25 || w > 350) return null;
  return Math.round((w / (h * h)) * 10) / 10;
}

const pointsOf = (answers: AssessmentAnswers, id: string, gender: Gender): number => {
  const q = ASSESSMENT_QUESTIONS.find((x) => x.id === id);
  if (!q) return 0;
  return optionsOf(q, gender).find((o) => o.id === answers[id])?.points || 0;
};

const is = (answers: AssessmentAnswers, id: string, ...values: string[]) => values.includes(answers[id] || '');

/** Todas as perguntas de escolha respondidas e altura/peso válidos. */
export function isAssessmentComplete(answers: AssessmentAnswers, body: BodyData): boolean {
  return ASSESSMENT_QUESTIONS.every((q) => (q.kind === 'body' ? bmiOf(body) !== null : Boolean(answers[q.id])));
}

const placeRank = (score: number, lockMet: boolean): MissionRank => {
  if (score < 35) return 'E';
  if (score < 65 || !lockMet) return 'D';
  return rankIdx('C') > rankIdx(RANK_RULES.assessmentMax) ? RANK_RULES.assessmentMax : 'C';
};

export function scoreAssessment(answers: AssessmentAnswers, body: BodyData, gender: Gender): AssessmentResult {
  const p = (id: string) => pointsOf(answers, id, gender);
  const bmi = bmiOf(body);
  const notes: string[] = [];
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

  const forBmi = bmi === null || bmi < 25 ? 0 : bmi < 30 ? -5 : bmi < 35 ? -12 : -20;
  const vitBmi = bmi === null || bmi < 18.5 ? 0 : bmi < 25 ? 10 : bmi < 30 ? 0 : -10;

  const scores: Record<PillarId, number> = {
    taijutsu: clamp(p('for_freq') + p('for_run') + p('for_push') + forBmi),
    ninjutsu: clamp(p('int_books') + p('int_study') + p('int_course')),
    genjutsu: clamp(p('per_screen') + p('per_meditate') + p('per_focus')),
    espirito: clamp(p('vit_sleep') + p('vit_bedtime') + p('vit_food') + p('vit_water') + vitBmi),
    chakra: clamp(p('agi_last') + p('agi_this') + p('agi_procr') + p('agi_wake')),
  };

  const locks: Record<PillarId, boolean> = {
    taijutsu: is(answers, 'for_run', '10', '10+') || (is(answers, 'for_freq', '3-4', '5+') && is(answers, 'for_push', 'l2', 'l3')),
    ninjutsu: is(answers, 'int_books', '4-6', '7+') || (is(answers, 'int_books', '2-3') && is(answers, 'int_study', '3-5', '6+')),
    genjutsu: is(answers, 'per_focus', 'mostly') && is(answers, 'per_screen', '1-3', '<1'),
    espirito: is(answers, 'vit_sleep', '7-9') && is(answers, 'vit_food', 'rarely'),
    chakra: is(answers, 'agi_last', 'half', 'most') && is(answers, 'agi_this', 'written', 'tracked'),
  };

  const ranks = Object.fromEntries(
    (Object.keys(scores) as PillarId[]).map((pillar) => [pillar, placeRank(scores[pillar], locks[pillar])])
  ) as AttributeRanks;

  (Object.keys(scores) as PillarId[]).forEach((pillar) => {
    if (scores[pillar] >= 65 && !locks[pillar]) notes.push(`${ASSESSMENT_GROUP_LABEL[pillar]}: pontos de C, mas sem a trava do C. Começa em D.`);
  });

  if (bmi !== null && bmi >= 35 && rankIdx(ranks.taijutsu) > rankIdx('D')) {
    ranks.taijutsu = 'D';
    notes.push('Força começa no máximo em D com IMC de 35 ou mais, para proteger as articulações.');
  }
  if (is(answers, 'body_restriction', 'yes')) {
    ranks.taijutsu = 'E';
    notes.push('Força começa em E por causa da restrição médica. Converse com seu médico antes dos desafios de Força.');
  }

  return { scores, ranks, bmi, notes };
}

// ─────────────────────────────────────────────────────────────
// Missões iniciais: uma por atributo, no rank dele
// ─────────────────────────────────────────────────────────────

export interface StarterQuest {
  activityId: string;
  amount?: number;
  pillarId: PillarId;
  rank: MissionRank;
  title: string;
  timeOfDay: TimeOfDay;
}

const STARTERS: Record<PillarId, Record<'E' | 'D' | 'C', { activityId: string; amount?: number; timeOfDay: TimeOfDay }>> = {
  taijutsu: {
    E: { activityId: 'caminhada', amount: 2, timeOfDay: 'morning' },
    D: { activityId: 'treino', amount: 30, timeOfDay: 'morning' },
    C: { activityId: 'treino', amount: 45, timeOfDay: 'morning' },
  },
  ninjutsu: {
    E: { activityId: 'leitura', amount: 5, timeOfDay: 'evening' },
    D: { activityId: 'leitura', amount: 15, timeOfDay: 'evening' },
    C: { activityId: 'leitura', amount: 30, timeOfDay: 'evening' },
  },
  genjutsu: {
    E: { activityId: 'foco', amount: 15, timeOfDay: 'afternoon' },
    D: { activityId: 'foco', amount: 25, timeOfDay: 'afternoon' },
    C: { activityId: 'foco', amount: 50, timeOfDay: 'afternoon' },
  },
  espirito: {
    E: { activityId: 'agua', amount: 2, timeOfDay: 'anytime' },
    D: { activityId: 'sono-7h', timeOfDay: 'evening' },
    C: { activityId: 'sono-fixo', timeOfDay: 'evening' },
  },
  chakra: {
    E: { activityId: 'planejar', timeOfDay: 'evening' },
    D: { activityId: 'mais-dificil', timeOfDay: 'morning' },
    C: { activityId: 'prioridades', timeOfDay: 'anytime' },
  },
};

export function starterQuests(ranks: AttributeRanks): StarterQuest[] {
  const order: PillarId[] = ['taijutsu', 'chakra', 'espirito', 'ninjutsu', 'genjutsu'];
  return order.map((pillarId) => {
    const r = rankIdx(ranks[pillarId]) > rankIdx('C') ? 'C' : (ranks[pillarId] as 'E' | 'D' | 'C');
    const s = STARTERS[pillarId][r];
    return { ...s, pillarId, rank: rankAt(rankIdx(r)), title: questTitle(s.activityId, s.amount) };
  });
}

/** Resultado gravado no perfil (vale o mais recente entre aparelhos). */
export interface StoredAssessment {
  v: number;
  answers: AssessmentAnswers;
  body: BodyData;
  scores: Record<PillarId, number>;
  ranks: AttributeRanks;
  /** Quando esta avaliação foi feita (ISO) — é quando o rank de partida passa a valer. */
  at: string;
  /** Primeira avaliação da conta (ISO), para a janela de refazer. */
  firstAt: string;
}

export function canRetakeAssessment(stored: StoredAssessment | undefined, now: Date = new Date()): boolean {
  if (!stored) return true;
  const first = Date.parse(stored.firstAt || stored.at);
  return Number.isFinite(first) && now.getTime() - first < RANK_RULES.reassessDays * 24 * 60 * 60 * 1000;
}
