import { useMemo } from 'react';
import { Mission } from '../core/types';
import { MissionRank } from '../theme/types';
import { RankState, effectiveQuestRank, questAccess, RANK_RULES } from '../core/ranks';
import { getTodayString } from '../core/dateUtils';
import { useUserStore, rankStateOf, missionBaseRewards } from './useUserStore';

/** Estado dos ranks (memorizado pelo livro-razão, avaliação e registro diário). */
export function useRankState(): RankState {
  const grants = useUserStore((s) => s.profile.grants);
  const dayLog = useUserStore((s) => s.profile.dayLog);
  const assessment = useUserStore((s) => s.profile.assessment);
  const today = getTodayString();
  return useMemo(() => rankStateOf({ grants, dayLog, assessment }, today), [grants, dayLog, assessment, today]);
}

export type MissionRankTag = 'open' | 'challenge' | 'trial' | 'used' | 'locked';

export interface MissionRankStatus {
  /** Rank que vale (catálogo pela medida; livre, até o rank do atributo). */
  rank: MissionRank;
  isCatalog: boolean;
  /** Missão livre acima do rank do atributo (paga como o rank do atributo). */
  capped: boolean;
  tag: MissionRankTag;
  reason: string;
  /** XP base previsto (com o bônus do desafio). */
  xp: number;
}

/** Como uma missão está para o rank do atributo hoje (para os selos do cartão). */
export function useMissionRankStatus(mission: Mission): MissionRankStatus {
  const state = useRankState();
  const spec = useUserStore((s) => s.profile.questSpecs?.[mission.id]);
  return useMemo(() => {
    const attr = state[mission.pillarId];
    const { rank, isCatalog } = effectiveQuestRank(mission, spec, attr.rank);
    const access = questAccess(attr.rank, rank, isCatalog);
    const base = missionBaseRewards(mission, rank, isCatalog);
    let tag: MissionRankTag = access.access === 'locked' ? 'locked' : 'open';
    let reason = access.reason;
    if (access.access === 'challenge') {
      if (attr.trialReady) {
        tag = 'trial';
        reason = `Missão de Prova: concluir sobe o atributo para o Rank ${rank}`;
      } else if (attr.challengeUsedThisWeek) {
        tag = 'used';
        reason = 'Desafio de rank deste atributo já feito nesta semana';
      } else tag = 'challenge';
    }
    const challengeLike = tag === 'challenge' || tag === 'trial';
    return {
      rank,
      isCatalog,
      capped: !isCatalog && mission.rank !== rank,
      tag,
      reason,
      xp: Math.round(base.xp * (challengeLike ? 1 + RANK_RULES.challengeXpBonusPct / 100 : 1)),
    };
  }, [state, spec, mission]);
}
