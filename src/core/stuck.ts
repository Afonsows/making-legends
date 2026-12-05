import { MissionRank } from '../theme/types';
import { Mission } from './types';
import { QuestSpec, RANK_LETTERS, questActivity, questRankFor } from './ranks';

/**
 * "Travei neste hábito": perguntas simples levam a ajustes prontos.
 * Tudo por regras (sem IA). Cada motivo indica os ajustes que mais ajudam,
 * na ordem em que costumam funcionar.
 */

export type StuckReason = 'tempo' | 'esquecimento' | 'vontade' | 'dificil' | 'cansaco';
export type StuckActionId = 'diminuir' | 'baixar-rank' | 'mini' | 'horario' | 'lembrete' | 'juntar' | 'dividir';

export interface StuckReasonInfo {
  id: StuckReason;
  label: string;
  /** O que o Sistema diz sobre esse obstáculo. */
  advice: string;
}

export const STUCK_REASONS: StuckReasonInfo[] = [
  {
    id: 'tempo',
    label: 'Não sobra tempo',
    advice: 'Falta de tempo quase sempre é missão grande demais para o dia que você tem. Uma versão menor feita todo dia vale mais que a completa feita às vezes.',
  },
  {
    id: 'esquecimento',
    label: 'Eu esqueço de fazer',
    advice: 'Hábito novo não tem lugar no dia ainda. Prenda ele a um horário fixo ou a algo que você já faz sem pensar.',
  },
  {
    id: 'vontade',
    label: 'Falta vontade',
    advice: 'Vontade aparece depois de começar, não antes. Deixe o começo tão pequeno que não dá para dizer não.',
  },
  {
    id: 'dificil',
    label: 'Está difícil demais',
    advice: 'Se a missão quebra a sequência, ela está acima do seu nível de hoje. Desça um degrau, firme a base e suba de novo pelo rank.',
  },
  {
    id: 'cansaco',
    label: 'Chego cansado',
    advice: 'Energia acaba ao longo do dia. Leve a missão para quando você ainda tem força, ou reduza a carga nos dias pesados.',
  },
];

const ACTIONS_BY_REASON: Record<StuckReason, StuckActionId[]> = {
  tempo: ['mini', 'diminuir', 'dividir', 'horario'],
  esquecimento: ['lembrete', 'juntar', 'horario'],
  vontade: ['mini', 'juntar', 'baixar-rank', 'diminuir'],
  dificil: ['diminuir', 'baixar-rank', 'dividir', 'mini'],
  cansaco: ['horario', 'mini', 'diminuir', 'baixar-rank'],
};

export const ACTION_LABEL: Record<StuckActionId, string> = {
  diminuir: 'Diminuir a quantidade',
  'baixar-rank': 'Descer um rank',
  mini: 'Criar a versão de 2 minutos',
  horario: 'Mudar o horário',
  lembrete: 'Ligar o lembrete',
  juntar: 'Juntar com um hábito que já existe',
  dividir: 'Dividir em duas partes',
};

const rankIdx = (r: MissionRank) => RANK_LETTERS.indexOf(r);

/** Rank um degrau abaixo (null se já é E). */
export function lowerRank(rank: MissionRank): MissionRank | null {
  const i = rankIdx(rank);
  return i > 0 ? RANK_LETTERS[i - 1] : null;
}

/** Quantidade mínima do rank anterior (missão do catálogo com medida). */
export function lowerAmount(spec: QuestSpec | undefined): { amount: number; rank: MissionRank } | null {
  const activity = questActivity(spec?.activityId);
  if (!spec || !activity?.tiers) return null;
  const current = questRankFor(spec.activityId, spec.amount);
  if (!current) return null;
  for (let i = rankIdx(current) - 1; i >= 0; i--) {
    const min = activity.tiers[i];
    if (min !== null && min !== undefined) return { amount: min, rank: RANK_LETTERS[i] };
  }
  return null;
}

/** Metade da quantidade, arredondada pelo passo da atividade (null se fica abaixo do Rank E). */
export function halfAmount(spec: QuestSpec | undefined): { amount: number; rank: MissionRank } | null {
  const activity = questActivity(spec?.activityId);
  if (!spec || !activity?.tiers || !Number.isFinite(Number(spec.amount))) return null;
  const step = activity.step || 1;
  const half = Math.max(step, Math.round(Number(spec.amount) / 2 / step) * step);
  const rank = questRankFor(spec.activityId, half);
  return rank ? { amount: half, rank } : null;
}

/** Título gerado pelo catálogo para uma quantidade. */
export function catalogTitle(spec: QuestSpec, amount: number): string | null {
  const activity = questActivity(spec.activityId);
  if (!activity) return null;
  const n = Number.isInteger(amount) ? String(amount) : String(amount).replace('.', ',');
  return activity.titleTemplate.replace('{n}', n);
}

/** Os ajustes que fazem sentido para esta missão e este motivo. */
export function actionsFor(reason: StuckReason, mission: Pick<Mission, 'rank'>, spec: QuestSpec | undefined): StuckActionId[] {
  const activity = questActivity(spec?.activityId);
  const isCatalog = Boolean(activity);
  return ACTIONS_BY_REASON[reason].filter((a) => {
    if (a === 'diminuir') return Boolean(lowerAmount(spec));
    if (a === 'baixar-rank') return !isCatalog && Boolean(lowerRank(mission.rank));
    if (a === 'dividir') return isCatalog ? Boolean(halfAmount(spec)) : true;
    return true;
  });
}

/** Título da versão mínima de um hábito. */
export const miniTitle = (title: string) => `Começar: ${title} (2 min)`;
