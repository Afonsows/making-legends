import { PillarId } from '../theme/types';
import { TeachingCard } from './types';
import { teachingCards } from './cardsData';

/**
 * Dicas do Sistema: os antigos ensinamentos agora aparecem dentro das missões.
 * Liberam pelos Dias Cumpridos (como antes) e combinam com o atributo da missão.
 * A dica muda a cada dia.
 */
export function tipForMission(pillarId: PillarId, completedDays: number, date: string): TeachingCard | null {
  const unlocked = teachingCards.filter((c) => c.unlockedDay <= Math.max(1, completedDays));
  const same = unlocked.filter((c) => c.pillarId === pillarId);
  const pool = same.length ? same : unlocked;
  if (!pool.length) return null;
  const seed = date.split('-').reduce((acc, n) => acc + Number(n), 0);
  return pool[seed % pool.length];
}
