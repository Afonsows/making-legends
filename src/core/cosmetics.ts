import { UserRankId } from '../theme/types';
import { RewardGrant } from './types';
import { getRankIdFromLevel } from './xpEngine';

/**
 * APARÊNCIA DO CAÇADOR
 * ─────────────────────────────────────────────────────────────
 * O que mostra, à primeira vista, onde o caçador chegou:
 *  - AURA: evolui sozinha com o rank (cinza fraca no E → dourada no S);
 *    auras compradas na loja trocam só a cor.
 *  - MOLDURA do avatar: liberada pela melhor sequência (7, 30, 66, 100 dias)
 *    ou comprada na loja.
 * As compras vivem no livro-razão (`shop:cosmetic:<id>`), então nunca somem
 * nem são cobradas duas vezes, em nenhum aparelho.
 */

export interface AuraStyle {
  id: string;
  name: string;
  color: string;
  /** 0–1: tamanho/força do brilho. */
  strength: number;
}

/** Aura de cada rank: fica maior e mais forte a cada promoção. */
export const RANK_AURAS: Record<UserRankId, AuraStyle> = {
  aspirante: { id: 'rank', name: 'Aura de Rank E', color: '#9AA5B8', strength: 0.25 },
  genin: { id: 'rank', name: 'Aura de Rank D', color: '#34D399', strength: 0.4 },
  chunin: { id: 'rank', name: 'Aura de Rank C', color: '#22D3EE', strength: 0.55 },
  jonin: { id: 'rank', name: 'Aura de Rank B', color: '#4F8CFF', strength: 0.7 },
  anbu: { id: 'rank', name: 'Aura de Rank A', color: '#B07CFF', strength: 0.82 },
  sannin: { id: 'rank', name: 'Aura de Rank S', color: '#FFD23F', strength: 0.95 },
  kage: { id: 'rank', name: 'Aura Nacional', color: '#FF3B6B', strength: 1 },
};

export type CosmeticKind = 'aura' | 'frame';

export interface Cosmetic {
  id: string;
  kind: CosmeticKind;
  name: string;
  description: string;
  color: string;
  /** Preço em Ouro (loja). */
  price?: number;
  /** Liberada pela melhor sequência (dias). */
  streak?: number;
}

export const COSMETICS: Cosmetic[] = [
  // Auras da loja (só a cor muda; o tamanho continua seguindo o rank)
  { id: 'aura_carmesim', kind: 'aura', name: 'Aura Carmesim', description: 'Energia vermelha de quem não recua.', color: '#FF4062', price: 2500 },
  { id: 'aura_esmeralda', kind: 'aura', name: 'Aura Esmeralda', description: 'Vitalidade pura, verde e calma.', color: '#34E6A5', price: 2500 },
  { id: 'aura_sombria', kind: 'aura', name: 'Aura Sombria', description: 'Roxo profundo das masmorras mais fundas.', color: '#7B5CFF', price: 4000 },
  { id: 'aura_glacial', kind: 'aura', name: 'Aura Glacial', description: 'Azul gelo, fria e precisa.', color: '#9FE8FF', price: 4000 },
  { id: 'aura_solar', kind: 'aura', name: 'Aura Solar', description: 'Dourada como a de um Rank S.', color: '#FFC83D', price: 8000 },

  // Molduras pela sequência
  { id: 'frame_7', kind: 'frame', name: 'Moldura de Bronze', description: '7 dias seguidos cumprindo a meta.', color: '#D08A4A', streak: 7 },
  { id: 'frame_30', kind: 'frame', name: 'Moldura de Prata', description: '30 dias seguidos.', color: '#C8D3E6', streak: 30 },
  { id: 'frame_66', kind: 'frame', name: 'Moldura de Ouro', description: '66 dias seguidos: hábito formado.', color: '#FFD23F', streak: 66 },
  { id: 'frame_100', kind: 'frame', name: 'Moldura Lendária', description: '100 dias seguidos.', color: '#FF3B6B', streak: 100 },

  // Molduras da loja
  { id: 'frame_neon', kind: 'frame', name: 'Moldura Neon', description: 'Contorno azul do Sistema.', color: '#2EB6FF', price: 1500 },
  { id: 'frame_arcana', kind: 'frame', name: 'Moldura Arcana', description: 'Runas roxas em volta do avatar.', color: '#B270FF', price: 3500 },
];

export const COSMETIC_GRANT_PREFIX = 'shop:cosmetic:';

export const cosmeticById = (id?: string | null): Cosmetic | undefined => COSMETICS.find((c) => c.id === id);

/** Cosméticos comprados (lidos do livro-razão). */
export function purchasedCosmetics(grants: Record<string, RewardGrant> = {}): Set<string> {
  return new Set(
    Object.keys(grants)
      .filter((key) => key.startsWith(COSMETIC_GRANT_PREFIX))
      .map((key) => key.slice(COSMETIC_GRANT_PREFIX.length))
  );
}

/** O caçador pode usar este cosmético? (comprou, ou a sequência liberou) */
export function isCosmeticOwned(c: Cosmetic, bestStreak: number, purchased: Set<string>): boolean {
  if (c.streak) return bestStreak >= c.streak;
  return purchased.has(c.id);
}

/** Aura exibida: cor escolhida (se possuir) com a força do rank atual. */
export function resolveAura(level: number, chosenId: string | undefined, owned: (c: Cosmetic) => boolean): AuraStyle {
  const rankAura = RANK_AURAS[getRankIdFromLevel(level)];
  const chosen = cosmeticById(chosenId);
  if (chosen && chosen.kind === 'aura' && owned(chosen)) {
    return { id: chosen.id, name: chosen.name, color: chosen.color, strength: rankAura.strength };
  }
  return rankAura;
}

/** Moldura exibida: a escolhida (se possuir) ou a melhor liberada pela sequência. */
export function resolveFrame(chosenId: string | undefined, bestStreak: number, owned: (c: Cosmetic) => boolean): Cosmetic | null {
  if (chosenId === 'none') return null;
  const chosen = cosmeticById(chosenId);
  if (chosen && chosen.kind === 'frame' && owned(chosen)) return chosen;
  const byStreak = COSMETICS.filter((c) => c.kind === 'frame' && c.streak && bestStreak >= c.streak);
  return byStreak.length ? byStreak[byStreak.length - 1] : null;
}
