import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Mission, MissionLogEntry, TimeOfDay } from '../core/types';
import { PillarId, MissionRank } from '../theme/types';
import { systemTheme } from '../theme/system.theme';
import { addDaysToDateString, getTodayString, isValidDateString } from '../core/dateUtils';
import { habitActiveOn, makeChallengeContext } from '../core/challenges';
import { useChallengeStore } from './useChallengeStore';
import { getDefaultRyoReward, calculateRyoGainWithBuffs } from '../core/ryoEngine';
import { useUserStore } from './useUserStore';
import { CompletionPlan, RANK_RULES } from '../core/ranks';
import { soundFx } from '../utils/audio';
import { triggerMissionConfetti } from '../utils/confetti';

export { getDefaultRyoReward, calculateRyoGainWithBuffs };

export function getRankRewards(rank: MissionRank): { xp: number; ryo: number } {
  const info = systemTheme.missionRanks[rank] || systemTheme.missionRanks.D;
  return { xp: info.xpReward, ryo: info.ryoReward || getDefaultRyoReward(rank) };
}

const mk = (
  id: string,
  title: string,
  description: string,
  pillarId: PillarId,
  rank: MissionRank,
  timeOfDay: TimeOfDay,
  order: number
): Mission => ({
  id,
  title,
  description,
  pillarId,
  rank,
  xpReward: getRankRewards(rank).xp,
  ryoReward: getRankRewards(rank).ryo,
  timeOfDay,
  isCompletedToday: false,
  completedDates: [],
  isCustom: false,
  order,
  createdAt: new Date().toISOString(),
});

export const initialMissions: Mission[] = [
  mk('mis_01', 'Despertar Sem Telas & Hidratação', 'Beber 500ml de água e passar 15 minutos sem redes sociais após acordar.', 'chakra', 'E', 'morning', 1),
  mk('mis_02', 'Treinamento de Força (Corpo)', '30 a 45 minutos de treino de força, corrida ou calistenia com postura correta.', 'taijutsu', 'C', 'morning', 2),
  mk('mis_03', 'Estudo diário (Inteligência)', 'Ler 10 a 20 páginas de um livro de não-ficção ou estudo técnico com anotações.', 'ninjutsu', 'D', 'afternoon', 3),
  mk('mis_04', 'Sessão de Foco Profundo (Percepção)', '45 minutos de trabalho focado com celular em outro cômodo e zero abas inúteis.', 'genjutsu', 'B', 'afternoon', 4),
  mk('mis_05', 'Ato de Coragem (Vitalidade)', 'Resolver a tarefa mais desconfortável da lista sem procrastinar.', 'espirito', 'D', 'evening', 5),
  mk('mis_06', 'Desligamento Noturno & Preparação', 'Ajustar as missões de amanhã e desligar aparelhos 30 minutos antes do descanso.', 'chakra', 'E', 'evening', 6),
];

/** Normaliza datas, recompensas e o status de hoje de uma missão. */
function sanitizeMission(m: Mission, todayStr: string): Mission {
  const validDates = Array.from(
    new Set((m.completedDates || []).filter((d) => isValidDateString(d) && d <= todayStr))
  ).sort();
  const rewards = getRankRewards(m.rank);
  return {
    ...m,
    xpReward: m.xpReward > 0 ? m.xpReward : rewards.xp,
    ryoReward: m.ryoReward && m.ryoReward > 0 ? m.ryoReward : rewards.ryo,
    timeOfDay: m.timeOfDay || 'anytime',
    completedDates: validDates,
    isCompletedToday: validDates.includes(todayStr),
  };
}

export const missionGrantKey = (missionId: string, date: string) => `mission:${missionId}:${date}`;

/** Garante XP e Ouro base preenchidos (missões antigas podem não ter). */
const withRewards = (mission: Mission): Mission => {
  const base = getRankRewards(mission.rank);
  return { ...mission, xpReward: mission.xpReward || base.xp, ryoReward: mission.ryoReward || base.ryo };
};

/** A missão vale nesta data (desafio em curso, não retirada)? */
export function isMissionActiveOn(mission: Mission, date: string = getTodayString()): boolean {
  const links = useUserStore.getState().profile.habitLinks;
  const ctx = makeChallengeContext(useChallengeStore.getState().challenges, useHabitStore.getState().missions, links);
  return habitActiveOn(mission, links, ctx.index, date);
}

/** Grava o vínculo de hábitos com um desafio (`null` = avulso). */
function linkHabits(ids: string[], challengeId: string | null) {
  if (ids.length === 0) return;
  const user = useUserStore.getState();
  const at = new Date().toISOString();
  const habitLinks = { ...(user.profile.habitLinks || {}) };
  ids.forEach((id) => (habitLinks[id] = { challengeId, at }));
  user.updateProfile({ habitLinks });
}
/** Marcação feita depois que o dia já passou: registra o fato, sem recompensa. */
export const retroMarkKey = (missionId: string, date: string) => `retro:${missionId}:${date}`;

interface HabitStoreState {
  missions: Mission[];
  missionLogs: MissionLogEntry[];
  filterPillar: PillarId | 'all';
  filterTimeOfDay: TimeOfDay | 'all';
  searchQuery: string;
  lastCompletion: { id: string; at: number } | null;

  setFilterPillar: (pillar: PillarId | 'all') => void;
  setFilterTimeOfDay: (time: TimeOfDay | 'all') => void;
  setSearchQuery: (query: string) => void;

  /** Marca/desmarca hoje. Missão bloqueada pelo rank não é marcada (aviso, salvo `silent`). */
  toggleCompleteMission: (missionId: string, options?: { silent?: boolean }) => void;
  /** Marca uma missão em uma data já ocorrida, sem conceder recompensa retroativa. */
  toggleMissionOnDate: (missionId: string, date: string) => { success: boolean; isCompleted: boolean; reason?: string };
  completeAllMissionsToday: (ids?: string[]) => void;
  uncompleteAllMissionsToday: (ids?: string[]) => void;
  /** Cria um hábito em um desafio (ou avulso, com `challengeId` nulo). Devolve o id. */
  addMission: (
    mission: Omit<Mission, 'id' | 'isCompletedToday' | 'completedDates' | 'order' | 'createdAt'>,
    challengeId?: string | null
  ) => string;
  /** Cria vários hábitos de uma vez em um desafio (sem som). Devolve os ids. */
  addMissionsToChallenge: (
    missions: Omit<Mission, 'id' | 'isCompletedToday' | 'completedDates' | 'order' | 'createdAt'>[],
    challengeId: string | null
  ) => string[];
  /** Leva hábitos (avulsos) para um desafio. */
  moveMissionsToChallenge: (ids: string[], challengeId: string) => void;
  updateMission: (id: string, updates: Partial<Mission>) => void;
  deleteMission: (id: string) => void;
  resetDailyMissionsIfNewDay: () => void;
  /** Troca a lista de missões por decisão do caçador (onboarding, novo desafio). */
  setCustomMissionList: (missions: Mission[]) => void;
  /** Recebe a lista já mesclada pela sincronização (não gera lápides). */
  replaceMissions: (missions: Mission[]) => void;
  reorderMissions: (newMissions: Mission[]) => void;
  moveMission: (missionId: string, direction: 'up' | 'down', visibleIds?: string[]) => void;

  addMissionLog: (log: MissionLogEntry) => void;
  clearLogs: () => void;
  recalibrateFromMissions: () => { totalXp: number; level: number; ryo: number };
}

const sameMissions = (a: Mission[], b: Mission[]) =>
  a.length === b.length && a.every((m, i) => m === b[i] || JSON.stringify(m) === JSON.stringify(b[i]));

export const useHabitStore = create<HabitStoreState>()(
  persist(
    (set, get) => {
      const log = (mission: Mission, xp: number, ryo: number, action: MissionLogEntry['action']) => {
        const entry: MissionLogEntry = {
          id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          missionId: mission.id,
          missionTitle: mission.title,
          pillarId: mission.pillarId,
          rank: mission.rank,
          xp,
          ryo,
          action,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({ missionLogs: [entry, ...state.missionLogs].slice(0, 150) }));
      };

      /** Estorna a recompensa de hoje de uma missão (usado ao desmarcar, editar rank ou excluir). */
      const revertTodayReward = (mission: Mission) => {
        const userStore = useUserStore.getState();
        const key = missionGrantKey(mission.id, getTodayString());
        const grant = userStore.revokeReward(key);
        // Hábito convertido do formato antigo: a recompensa de hoje pode estar na chave antiga
        Object.keys(useUserStore.getState().profile.grants || {})
          .filter((k) => k.startsWith('habit:') && k.endsWith(`:${mission.id}:${getTodayString()}`))
          .forEach((k) => useUserStore.getState().revokeReward(k));
        if (grant) {
          log(mission, -grant.xp, -grant.ryo, 'reverted');
          return;
        }
        // Marcação sem lançamento (dado antigo): não há o que estornar, só registra
        // a desmarcação para que os outros aparelhos também a removam.
        userStore.forgetRewards([key]);
        log(mission, 0, 0, 'reverted');
      };

      /** Avisos dos Ranks 2.0 ao concluir: desafio, prova ou limite do dia. */
      const announceCompletion = (plan: CompletionPlan) => {
        const user = useUserStore.getState();
        if (plan.isTrial) return; // a subida de rank tem a sua própria tela
        if (plan.isChallenge) {
          user.pushToast({
            kind: 'reward',
            title: 'Desafio de rank vencido',
            message: `+${plan.pr} Pontos de Rank, +${RANK_RULES.challengeXpBonusPct}% de XP e +${RANK_RULES.challengeRyoBonusPct}% de Ouro. O próximo desafio deste atributo libera na semana que vem.`,
          });
        } else if (!plan.paid) {
          user.pushToast({
            kind: 'info',
            title: 'Limite de missões do dia',
            message: 'Esta missão conta para a meta do dia, mas não paga XP, Ouro nem Pontos de Rank: as missões que pagam hoje já foram feitas.',
          });
        }
      };

      return {
        missions: initialMissions,
        missionLogs: [],
        filterPillar: 'all',
        filterTimeOfDay: 'all',
        searchQuery: '',
        lastCompletion: null,

        setFilterPillar: (pillar) => set({ filterPillar: pillar }),
        setFilterTimeOfDay: (time) => set({ filterTimeOfDay: time }),
        setSearchQuery: (query) => set({ searchQuery: query }),

        toggleCompleteMission: (missionId, options) => {
          // Garante que o dia virou antes de registrar (app aberto após a meia-noite)
          useUserStore.getState().checkDayTransition();

          const mission = get().missions.find((m) => m.id === missionId);
          if (!mission) return;
          const todayStr = getTodayString();
          const willBeCompleted = !(mission.completedDates || []).includes(todayStr);
          // Hábito de desafio encerrado, agendado ou retirado não é marcado hoje
          if (willBeCompleted && !isMissionActiveOn(mission, todayStr)) return;

          // Ranks 2.0: o rank do atributo decide se a missão pode ser feita e o que ela paga
          const plan = willBeCompleted ? useUserStore.getState().planMission(mission) : null;
          if (plan && !plan.allowed) {
            if (!options?.silent) {
              soundFx.playMissionUndo();
              useUserStore.getState().pushToast({ kind: 'warning', title: 'Missão bloqueada pelo rank', message: plan.reason });
            }
            return;
          }

          set((state) => ({
            missions: state.missions.map((m) => {
              if (m.id !== missionId) return m;
              const completedDates = willBeCompleted
                ? Array.from(new Set([...(m.completedDates || []), todayStr])).sort()
                : (m.completedDates || []).filter((d) => d !== todayStr);
              return { ...m, completedDates, isCompletedToday: willBeCompleted };
            }),
            lastCompletion: willBeCompleted ? { id: missionId, at: Date.now() } : state.lastCompletion,
          }));

          const userStore = useUserStore.getState();
          if (willBeCompleted) {
            soundFx.playMissionComplete();
            triggerMissionConfetti();
            const grant = userStore.rewardMission(withRewards(mission), plan!, missionGrantKey(mission.id, todayStr));
            if (grant) {
              log(mission, grant.xp, grant.ryo, 'completed');
              const latest = useUserStore.getState();
              latest.updateProfile({ missionsCompletedTotal: (latest.profile.missionsCompletedTotal || 0) + 1 });
              if (!options?.silent) announceCompletion(plan!);
            }
          } else {
            soundFx.playMissionUndo();
            revertTodayReward(mission);
            const p = useUserStore.getState().profile;
            useUserStore.getState().updateProfile({ missionsCompletedTotal: Math.max(0, (p.missionsCompletedTotal || 0) - 1) });
          }

          useUserStore.getState().reconcile();
        },

        toggleMissionOnDate: (missionId, date) => {
          const todayStr = getTodayString();
          const mission = get().missions.find((m) => m.id === missionId);
          if (!mission || !isValidDateString(date) || date > todayStr) {
            return { success: false, isCompleted: false, reason: 'Escolha uma data válida que não esteja no futuro.' };
          }
          if (!(mission.completedDates || []).includes(date) && !isMissionActiveOn(mission, date)) {
            return { success: false, isCompleted: false, reason: 'Esse hábito não fazia parte do desafio nesse dia.' };
          }
          if (date === todayStr) {
            get().toggleCompleteMission(missionId);
            return { success: true, isCompleted: Boolean(get().missions.find((m) => m.id === missionId)?.isCompletedToday) };
          }

          const willBeCompleted = !(mission.completedDates || []).includes(date);
          set((state) => ({
            missions: state.missions.map((m) => {
              if (m.id !== missionId) return m;
              const completedDates = willBeCompleted
                ? Array.from(new Set([...(m.completedDates || []), date])).sort()
                : (m.completedDates || []).filter((d) => d !== date);
              return { ...m, completedDates };
            }),
          }));

          // O fato viaja pelo livro-razão (valor zero) para sincronizar com outros aparelhos
          const user = useUserStore.getState();
          const key = retroMarkKey(missionId, date);
          if (willBeCompleted) {
            user.grantReward({
              key,
              label: `${mission.title} (registro retroativo)`,
              baseXp: 0,
              baseRyo: 0,
              date,
              applyXpBuffs: false,
              applyRyoBuffs: false,
            });
          } else if (!user.revokeReward(key)) {
            user.forgetRewards([key]);
          }
          useUserStore.getState().correctPastDay(date);
          return { success: true, isCompleted: willBeCompleted };
        },

        completeAllMissionsToday: (ids) => {
          const pending = get().missions.filter(
            (m) => !m.isCompletedToday && (!ids || ids.includes(m.id)) && isMissionActiveOn(m)
          );
          if (pending.length === 0) return;
          pending.forEach((m) => {
            get().toggleCompleteMission(m.id, { silent: true });
          });
        },

        uncompleteAllMissionsToday: (ids) => {
          const completed = get().missions.filter((m) => m.isCompletedToday && (!ids || ids.includes(m.id)));
          if (completed.length === 0) return;
          completed.forEach((m) => {
            get().toggleCompleteMission(m.id);
          });
        },

        addMission: (missionData, challengeId = null) => {
          const [id] = get().addMissionsToChallenge([missionData], challengeId);
          soundFx.playScrollOpen();
          return id;
        },

        addMissionsToChallenge: (list, challengeId) => {
          const now = new Date().toISOString();
          const created: Mission[] = list.map((data, i) => {
            const rewards = getRankRewards(data.rank);
            return {
              ...data,
              id: `mis_custom_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
              xpReward: rewards.xp,
              ryoReward: rewards.ryo,
              timeOfDay: data.timeOfDay || 'anytime',
              isCustom: true,
              isCompletedToday: false,
              completedDates: [],
              order: get().missions.length + i + 1,
              createdAt: now,
            };
          });
          if (created.length === 0) return [];
          set((state) => ({ missions: [...state.missions, ...created] }));
          linkHabits(
            created.map((m) => m.id),
            challengeId
          );
          useUserStore.getState().reconcile({ silent: true });
          return created.map((m) => m.id);
        },

        moveMissionsToChallenge: (ids, challengeId) => {
          linkHabits(ids, challengeId);
          useUserStore.getState().reconcile({ silent: true });
        },

        updateMission: (id, updates) => {
          const before = get().missions.find((m) => m.id === id);
          if (!before) return;
          const newRank = updates.rank || before.rank;
          const rankChanged = newRank !== before.rank;
          const rewards = getRankRewards(newRank);
          const pillarChanged = updates.pillarId !== undefined && updates.pillarId !== before.pillarId;

          // Se a recompensa de hoje muda, estorna o valor antigo e concede o novo.
          const completedToday = (before.completedDates || []).includes(getTodayString());
          if (completedToday && (rankChanged || pillarChanged)) revertTodayReward(before);

          set((state) => ({
            missions: state.missions.map((m) =>
              m.id === id
                ? {
                    ...m,
                    ...updates,
                    rank: newRank,
                    xpReward: rankChanged ? rewards.xp : m.xpReward || rewards.xp,
                    ryoReward: rankChanged ? rewards.ryo : m.ryoReward || rewards.ryo,
                    completedDates: m.completedDates,
                    isCompletedToday: m.isCompletedToday,
                  }
                : m
            ),
          }));

          if (completedToday && (rankChanged || pillarChanged)) {
            const after = get().missions.find((m) => m.id === id)!;
            const plan = useUserStore.getState().planMission(after);
            if (plan.allowed) {
              const grant = useUserStore.getState().rewardMission(withRewards(after), plan, missionGrantKey(after.id, getTodayString()));
              if (grant) log(after, grant.xp, grant.ryo, 'completed');
            } else {
              // O novo rank não pode ser feito hoje: a marcação de hoje sai
              const today = getTodayString();
              set((state) => ({
                missions: state.missions.map((m) =>
                  m.id === id ? { ...m, completedDates: (m.completedDates || []).filter((d) => d !== today), isCompletedToday: false } : m
                ),
              }));
            }
          }
          useUserStore.getState().touch();
          useUserStore.getState().reconcile({ silent: true });
        },

        deleteMission: (id) => {
          const mission = get().missions.find((m) => m.id === id);
          if (!mission) return;
          const todayStr = getTodayString();
          if ((mission.completedDates || []).includes(todayStr)) revertTodayReward(mission);

          // Hábito de desafio com histórico: é retirado (some de Hoje), mas o histórico
          // do desafio continua contando os dias em que ele valeu.
          const user = useUserStore.getState();
          const link = user.profile.habitLinks?.[id];
          const hasHistory = (mission.completedDates || []).some((d) => d < todayStr);
          if (link?.challengeId && hasHistory) {
            set((state) => ({
              missions: state.missions.map((m) =>
                m.id === id
                  ? { ...m, completedDates: (m.completedDates || []).filter((d) => d !== todayStr), isCompletedToday: false }
                  : m
              ),
            }));
            user.updateProfile({
              habitLinks: {
                ...user.profile.habitLinks,
                [id]: { ...link, until: addDaysToDateString(todayStr, -1), at: new Date().toISOString() },
              },
            });
            useUserStore.getState().reconcile({ silent: true });
            return;
          }

          set((state) => ({
            missions: state.missions.filter((m) => m.id !== id).map((m, idx) => ({ ...m, order: idx + 1 })),
          }));
          // Lápide: garante que a exclusão chegue aos outros aparelhos e à nuvem
          const latest = useUserStore.getState();
          latest.updateProfile({ deletedMissions: { ...latest.profile.deletedMissions, [id]: new Date().toISOString() } });
          useUserStore.getState().reconcile({ silent: true });
        },

        resetDailyMissionsIfNewDay: () => {
          const todayStr = getTodayString();
          const next = get().missions.map((m) => sanitizeMission(m, todayStr));
          if (!sameMissions(get().missions, next)) set({ missions: next });
        },

        setCustomMissionList: (newMissions) => {
          const todayStr = getTodayString();
          const now = new Date().toISOString();
          const user = useUserStore.getState();
          const deleted = { ...user.profile.deletedMissions };
          const keptIds = new Set(newMissions.map((m) => m.id));
          const wasDeleted = new Set(Object.keys(deleted));
          // Missões que saíram da lista viram lápides; as que voltam são "recriadas"
          get().missions.forEach((m) => {
            if (!keptIds.has(m.id)) deleted[m.id] = now;
          });
          set({
            missions: newMissions.map((m, idx) =>
              sanitizeMission(
                { ...m, order: m.order || idx + 1, createdAt: wasDeleted.has(m.id) || !m.createdAt ? now : m.createdAt },
                todayStr
              )
            ),
          });
          const habitLinks = { ...(user.profile.habitLinks || {}) };
          newMissions.forEach((m) => {
            if (!habitLinks[m.id]) habitLinks[m.id] = { challengeId: null, at: now };
          });
          user.updateProfile({ deletedMissions: deleted, habitLinks });
        },

        replaceMissions: (newMissions) => {
          const todayStr = getTodayString();
          const next = newMissions.map((m, idx) => sanitizeMission({ ...m, order: idx + 1 }, todayStr));
          if (!sameMissions(get().missions, next)) set({ missions: next });
        },

        reorderMissions: (newMissions) => {
          set({ missions: newMissions.map((m, idx) => ({ ...m, order: idx + 1 })) });
          useUserStore.getState().touch();
        },

        /**
         * Move a missão uma posição entre as missões VISÍVEIS (ex.: só as pendentes),
         * trocando de lugar com a vizinha visível na lista completa.
         */
        moveMission: (missionId, direction, visibleIds) => {
          const missions = [...get().missions];
          const visible = visibleIds && visibleIds.length ? visibleIds : missions.map((m) => m.id);
          const pos = visible.indexOf(missionId);
          const neighborId = visible[direction === 'up' ? pos - 1 : pos + 1];
          if (pos === -1 || !neighborId) return;
          const a = missions.findIndex((m) => m.id === missionId);
          const b = missions.findIndex((m) => m.id === neighborId);
          [missions[a], missions[b]] = [missions[b], missions[a]];
          set({ missions: missions.map((m, idx) => ({ ...m, order: idx + 1 })) });
          useUserStore.getState().touch();
        },

        addMissionLog: (entry) => set((state) => ({ missionLogs: [entry, ...state.missionLogs].slice(0, 150) })),
        clearLogs: () => set({ missionLogs: [] }),

        /**
         * Verificação de integridade NÃO destrutiva: normaliza missões e recalcula
         * nível, rank, sequência e inventário a partir dos dados existentes.
         */
        recalibrateFromMissions: () => {
          // XP, nível e Ouro são derivados do livro-razão: basta reconciliar.
          get().resetDailyMissionsIfNewDay();
          const userStore = useUserStore.getState();
          userStore.syncInventory();
          userStore.reconcile({ silent: true });
          const p = useUserStore.getState().profile;
          return { totalXp: p.totalXp, level: p.level, ryo: p.ryo };
        },
      };
    },
    {
      name: 'shinobi_habit_store_v1',
      version: 2,
      partialize: (state) =>
        ({ missions: state.missions, missionLogs: state.missionLogs }) as unknown as HabitStoreState,
      migrate: (persisted) => persisted as HabitStoreState,
      merge: (persisted, current) => {
        const saved = (persisted || {}) as Partial<HabitStoreState>;
        const todayStr = getTodayString();
        const missions = Array.isArray(saved.missions) ? saved.missions : current.missions;
        return {
          ...current,
          missions: missions.map((m) => sanitizeMission(m, todayStr)),
          missionLogs: Array.isArray(saved.missionLogs) ? saved.missionLogs : [],
        };
      },
    }
  )
);
