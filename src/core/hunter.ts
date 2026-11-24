import { MissionRank, PillarId, UserRankId } from '../theme/types';
import { Item } from './types';
import { RANK_MIN_LEVELS, getRankIdFromLevel, PHYSICAL_XP_BONUS_PCT } from './xpEngine';

/**
 * SISTEMA DE CAÇADOR
 * ─────────────────────────────────────────────────────────────
 * Ranks, acesso às missões, classes e habilidades. Regras puras:
 * tudo é calculado a partir do nível e do XP por atributo, então
 * funciona igual em qualquer aparelho e nunca "desanda".
 *
 * Diferente de um rank fixo, aqui o caçador sobe de rank com XP.
 */

/** Ordem dos ranks de missão, do mais fácil ao mais difícil. */
export const MISSION_RANK_ORDER: MissionRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];

/** Ordem dos ranks do caçador (os ids internos não mudam, para não quebrar a sincronização). */
export const HUNTER_RANK_ORDER: UserRankId[] = ['aspirante', 'genin', 'chunin', 'jonin', 'anbu', 'sannin', 'kage'];

/** Letra de rank do caçador. O topo (Nacional) tem o mesmo acesso de um Rank S. */
export const HUNTER_RANK_LETTER: Record<UserRankId, MissionRank> = {
  aspirante: 'E',
  genin: 'D',
  chunin: 'C',
  jonin: 'B',
  anbu: 'A',
  sannin: 'S',
  kage: 'S',
};

export const rankIndex = (rank: MissionRank): number => Math.max(0, MISSION_RANK_ORDER.indexOf(rank));

/** Próximo rank do caçador e o nível em que ele chega (null no topo). */
export function nextHunterRank(level: number): { id: UserRankId; minLevel: number } | null {
  const current = getRankIdFromLevel(level);
  const idx = HUNTER_RANK_ORDER.indexOf(current);
  const next = HUNTER_RANK_ORDER[idx + 1];
  return next ? { id: next, minLevel: RANK_MIN_LEVELS[next] } : null;
}

/**
 * Nível a partir do qual o caçador pode aceitar missões de "risco"
 * (dois ranks acima do seu): metade do caminho até o próximo rank.
 * Rank E → nível 3 · D → 9 · C → 17 · B → 29.
 */
export function riskUnlockLevel(level: number): number | null {
  const current = getRankIdFromLevel(level);
  const next = nextHunterRank(level);
  if (!next) return null;
  return Math.ceil((RANK_MIN_LEVELS[current] + next.minLevel) / 2);
}

export type MissionAccess = 'open' | 'risk' | 'locked';

export interface MissionAccessInfo {
  rank: MissionRank;
  access: MissionAccess;
  /** Texto curto que explica a regra (para a tela). */
  reason: string;
}

/**
 * Quais missões o caçador pode aceitar:
 *  - até UM rank acima do seu: liberado (ex.: Rank E faz E e D);
 *  - DOIS ranks acima: "missão de risco", liberada da metade do rank em diante
 *    (ex.: Rank E faz algumas C a partir do nível 3);
 *  - acima disso: bloqueada até subir de rank.
 */
export function getMissionAccess(level: number, missionRank: MissionRank): MissionAccessInfo {
  const hunter = HUNTER_RANK_LETTER[getRankIdFromLevel(level)];
  const diff = rankIndex(missionRank) - rankIndex(hunter);
  if (diff <= 1) return { rank: missionRank, access: 'open', reason: diff === 1 ? 'Um rank acima do seu' : 'Dentro do seu rank' };

  const riskLevel = riskUnlockLevel(level);
  if (diff === 2) {
    if (riskLevel !== null && level >= riskLevel) {
      return { rank: missionRank, access: 'risk', reason: 'Missão de risco: dois ranks acima do seu' };
    }
    return {
      rank: missionRank,
      access: 'locked',
      reason: riskLevel !== null ? `Liberada no nível ${riskLevel}` : 'Bloqueada',
    };
  }
  const needed = HUNTER_RANK_ORDER.find((id) => rankIndex(HUNTER_RANK_LETTER[id]) >= rankIndex(missionRank) - 1);
  return {
    rank: missionRank,
    access: 'locked',
    reason: needed ? `Exige caçador Rank ${HUNTER_RANK_LETTER[needed]} (nível ${RANK_MIN_LEVELS[needed]})` : 'Bloqueada',
  };
}

export const canAcceptMission = (level: number, missionRank: MissionRank): boolean =>
  getMissionAccess(level, missionRank).access !== 'locked';

/** Rank de missão mais alto que o caçador pode aceitar agora. */
export function highestAllowedMissionRank(level: number): MissionRank {
  let best: MissionRank = 'E';
  MISSION_RANK_ORDER.forEach((r) => canAcceptMission(level, r) && (best = r));
  return best;
}

/** Rebaixa um rank de missão até o máximo que o caçador pode aceitar. */
export function clampMissionRank(level: number, rank: MissionRank): MissionRank {
  const max = highestAllowedMissionRank(level);
  return rankIndex(rank) > rankIndex(max) ? max : rank;
}

// ── Atributos ─────────────────────────────────────────────────

/** Sigla do atributo, como numa janela de status. */
export const STAT_ABBR: Record<PillarId, string> = {
  taijutsu: 'FOR',
  chakra: 'AGI',
  espirito: 'VIT',
  ninjutsu: 'INT',
  genjutsu: 'PER',
};

/** Ordem de exibição dos atributos. */
export const STAT_ORDER: PillarId[] = ['taijutsu', 'chakra', 'espirito', 'ninjutsu', 'genjutsu'];

/** Pontos do atributo: começa em 10 e ganha 1 ponto a cada 100 XP naquele atributo. */
export const statPoints = (pillarXp: number): number => 10 + Math.floor(Math.max(0, pillarXp || 0) / 100);

export { PHYSICAL_XP_BONUS_PCT };

// ── Classes ───────────────────────────────────────────────────

export type HunterClassId = 'none' | 'lutador' | 'assassino' | 'tanque' | 'mago' | 'arqueiro' | 'curandeiro' | 'soberano';

export interface HunterClass {
  id: HunterClassId;
  name: string;
  /** Atributo que recebe o bônus da classe (null = todos). */
  stat: PillarId | null;
  bonusPct: number;
  tagline: string;
}

export const HUNTER_CLASSES: Record<HunterClassId, HunterClass> = {
  none: { id: 'none', name: 'Não despertado', stat: null, bonusPct: 0, tagline: 'A classe desperta ao chegar no Rank D.' },
  lutador: { id: 'lutador', name: 'Lutador', stat: 'taijutsu', bonusPct: 10, tagline: 'Transforma suor em poder. O corpo é a arma.' },
  assassino: { id: 'assassino', name: 'Assassino', stat: 'chakra', bonusPct: 10, tagline: 'Age antes que a preguiça reaja. Rotina afiada.' },
  tanque: { id: 'tanque', name: 'Tanque', stat: 'espirito', bonusPct: 10, tagline: 'Aguenta firme e se recupera rápido. Sono, corpo e mente em dia.' },
  mago: { id: 'mago', name: 'Mago', stat: 'ninjutsu', bonusPct: 10, tagline: 'Conhecimento é mana. Cada página vira poder.' },
  arqueiro: { id: 'arqueiro', name: 'Arqueiro', stat: 'genjutsu', bonusPct: 10, tagline: 'Foco absoluto. Um alvo por vez, sem distrações.' },
  curandeiro: { id: 'curandeiro', name: 'Curandeiro', stat: null, bonusPct: 5, tagline: 'Equilíbrio é cura. Nenhum atributo fica para trás.' },
  soberano: { id: 'soberano', name: 'Soberano', stat: null, bonusPct: 10, tagline: 'Classe oculta. Domínio total sobre todos os atributos.' },
};

const CLASS_BY_STAT: Record<PillarId, HunterClassId> = {
  taijutsu: 'lutador',
  chakra: 'assassino',
  espirito: 'tanque',
  ninjutsu: 'mago',
  genjutsu: 'arqueiro',
};

/** Nível em que a classe desperta (Rank D). */
export const CLASS_AWAKEN_LEVEL = RANK_MIN_LEVELS.genin;

/**
 * Classe do caçador, definida pelo atributo mais treinado.
 * Atributos equilibrados (o menor tem ao menos 60% do maior) → Curandeiro;
 * equilibrado no Rank S ou acima → Soberano (classe oculta).
 */
export function getHunterClass(level: number, pillarXp: Record<PillarId, number>): HunterClass {
  if (level < CLASS_AWAKEN_LEVEL) return HUNTER_CLASSES.none;
  const values = STAT_ORDER.map((p) => Math.max(0, pillarXp?.[p] || 0));
  const max = Math.max(...values);
  const min = Math.min(...values);
  if (max <= 0) return HUNTER_CLASSES.none;
  const balanced = min >= max * 0.6;
  if (balanced) return level >= RANK_MIN_LEVELS.sannin ? HUNTER_CLASSES.soberano : HUNTER_CLASSES.curandeiro;
  const top = STAT_ORDER[values.indexOf(max)];
  return HUNTER_CLASSES[CLASS_BY_STAT[top]];
}

/** Bônus de XP da classe para um atributo (em %). */
export function classXpBonusPct(hunterClass: HunterClass, pillarId: PillarId): number {
  if (hunterClass.id === 'none') return 0;
  if (hunterClass.stat === null || hunterClass.stat === pillarId) return hunterClass.bonusPct;
  return 0;
}

// ── Habilidades ───────────────────────────────────────────────

export interface HunterSkill {
  id: string;
  name: string;
  kind: 'Passiva' | 'Classe';
  /** Rank do caçador em que a habilidade é liberada. */
  unlockRank: UserRankId;
  effect: string;
  description: string;
}

export const HUNTER_SKILLS: HunterSkill[] = [
  {
    id: 'corpo_em_movimento',
    name: 'Corpo em Movimento',
    kind: 'Passiva',
    unlockRank: 'aspirante',
    effect: `+${PHYSICAL_XP_BONUS_PCT}% de XP em Força`,
    description: 'Atividade física é o caminho mais rápido para subir de rank.',
  },
  {
    id: 'tenacidade',
    name: 'Tenacidade',
    kind: 'Passiva',
    unlockRank: 'aspirante',
    effect: '1 escudo por semana',
    description: 'Um dia perdido na semana não quebra a sua sequência.',
  },
  {
    id: 'ritmo_de_cacada',
    name: 'Ritmo de Caçada',
    kind: 'Passiva',
    unlockRank: 'aspirante',
    effect: 'Até +66% de Ouro pela sequência',
    description: 'Quanto mais dias seguidos, mais Ouro cada missão rende.',
  },
  {
    id: 'despertar_de_classe',
    name: 'Despertar de Classe',
    kind: 'Classe',
    unlockRank: 'genin',
    effect: '+10% de XP no atributo da classe',
    description: 'Sua classe nasce do atributo que você mais treina.',
  },
  {
    id: 'olho_do_mercador',
    name: 'Olho do Mercador',
    kind: 'Passiva',
    unlockRank: 'genin',
    effect: '+5% a +35% de Ouro pelo rank',
    description: 'Cada rank acima rende mais Ouro por missão e por dia cumprido.',
  },
  {
    id: 'investida',
    name: 'Investida',
    kind: 'Passiva',
    unlockRank: 'chunin',
    effect: '+10% de dano nos chefes',
    description: 'Seus golpes contra os chefes das masmorras ficam mais fortes.',
  },
  {
    id: 'vontade_inabalavel',
    name: 'Vontade Inabalável',
    kind: 'Passiva',
    unlockRank: 'jonin',
    effect: '+1 escudo por semana',
    description: 'Mais uma proteção semanal para a sequência (fora do Modo Elite).',
  },
  {
    id: 'dominio',
    name: 'Domínio',
    kind: 'Passiva',
    unlockRank: 'anbu',
    effect: '+10% de XP em tudo',
    description: 'A disciplina virou natureza: tudo rende mais.',
  },
  {
    id: 'presenca_absoluta',
    name: 'Presença Absoluta',
    kind: 'Passiva',
    unlockRank: 'sannin',
    effect: '+10% de XP e +10% de dano',
    description: 'Poder de Rank S. Os chefes sentem antes do golpe.',
  },
];

export const isSkillUnlocked = (skill: HunterSkill, level: number): boolean =>
  level >= RANK_MIN_LEVELS[skill.unlockRank];

export const unlockedSkills = (level: number): HunterSkill[] => HUNTER_SKILLS.filter((s) => isSkillUnlocked(s, level));

/** Habilidades que acabaram de ser liberadas entre dois níveis. */
export const skillsUnlockedBetween = (fromLevel: number, toLevel: number): HunterSkill[] =>
  HUNTER_SKILLS.filter((s) => {
    const at = RANK_MIN_LEVELS[s.unlockRank];
    return at > fromLevel && at <= toLevel;
  });

/**
 * Efeitos das habilidades no formato de "itens" que os motores já entendem
 * (bônus de XP, dano e escudo). Não aparecem na mochila.
 */
export function skillEffectItems(level: number): Item[] {
  const make = (id: string, name: string, buffType: Item['buffType'], buffValue: number): Item => ({
    id: `skill:${id}`,
    name,
    description: '',
    type: 'relic',
    rarity: 'common',
    icon: '',
    buffType,
    buffValue,
  });

  const items: Item[] = [];
  const has = (rank: UserRankId) => level >= RANK_MIN_LEVELS[rank];
  if (has('chunin')) items.push(make('investida', 'Investida', 'damage_boost', 10));
  if (has('jonin')) items.push(make('vontade_inabalavel', 'Vontade Inabalável', 'extra_shield', 1));
  if (has('anbu')) items.push(make('dominio', 'Domínio', 'xp_boost_all', 10));
  if (has('sannin')) {
    items.push(make('presenca_absoluta_xp', 'Presença Absoluta', 'xp_boost_all', 10));
    items.push(make('presenca_absoluta_dano', 'Presença Absoluta', 'damage_boost', 10));
  }
  return items;
}

// ── Escolha de classe ─────────────────────────────────────────

/** Trocas de classe permitidas dentro da janela móvel. */
export const CLASS_CHANGES_PER_WINDOW = 2;
export const CLASS_CHANGE_WINDOW_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Classes que o caçador pode escolher agora (Soberano só no Rank S). */
export function selectableClasses(level: number): HunterClass[] {
  if (level < CLASS_AWAKEN_LEVEL) return [];
  const ids: HunterClassId[] = ['lutador', 'assassino', 'tanque', 'mago', 'arqueiro', 'curandeiro'];
  if (level >= RANK_MIN_LEVELS.sannin) ids.push('soberano');
  return ids.map((id) => HUNTER_CLASSES[id]);
}

/**
 * Classe em vigor: a escolhida pelo caçador (se válida para o nível dele)
 * ou, sem escolha, a sugerida pelo atributo mais treinado.
 */
export function resolveHunterClass(level: number, pillarXp: Record<PillarId, number>, choice?: string | null): HunterClass {
  if (level < CLASS_AWAKEN_LEVEL) return HUNTER_CLASSES.none;
  const chosen = choice ? selectableClasses(level).find((c) => c.id === choice) : undefined;
  return chosen || getHunterClass(level, pillarXp);
}

export interface ClassChangeStatus {
  /** Trocas ainda disponíveis na janela atual. */
  remaining: number;
  /** Quando a próxima troca volta a ficar disponível (ISO), se esgotadas. */
  nextAvailableAt: string | null;
}

/** Até 2 trocas em qualquer período de 14 dias (janela móvel). */
export function classChangeStatus(changes: string[] = [], now: Date = new Date()): ClassChangeStatus {
  const nowMs = now.getTime();
  const inWindow = changes
    .map((iso) => Date.parse(iso))
    .filter((ms) => Number.isFinite(ms) && nowMs - ms < CLASS_CHANGE_WINDOW_DAYS * DAY_MS)
    .sort((a, b) => a - b);
  const remaining = Math.max(0, CLASS_CHANGES_PER_WINDOW - inWindow.length);
  const nextAvailableAt =
    remaining > 0 ? null : new Date(inWindow[inWindow.length - CLASS_CHANGES_PER_WINDOW] + CLASS_CHANGE_WINDOW_DAYS * DAY_MS).toISOString();
  return { remaining, nextAvailableAt };
}
