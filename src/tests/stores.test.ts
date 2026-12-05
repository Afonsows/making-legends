import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.hoisted(() => {
  const memory = new Map<string, string>();
  const storage = {
    getItem: (k: string) => (memory.has(k) ? memory.get(k)! : null),
    setItem: (k: string, v: string) => void memory.set(k, String(v)),
    removeItem: (k: string) => void memory.delete(k),
    clear: () => memory.clear(),
    key: (i: number) => Array.from(memory.keys())[i] ?? null,
    get length() {
      return memory.size;
    },
  } as Storage;
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
});

vi.mock('../utils/confetti', () => ({
  triggerMissionConfetti: () => undefined,
  triggerLevelUpConfetti: () => undefined,
  triggerBossDefeatedConfetti: () => undefined,
  triggerDayCompleteConfetti: () => undefined,
  triggerChallengeCompleteConfetti: () => undefined,
}));

vi.mock('../services/syncService', () => ({
  syncService: { deleteMission: () => undefined, pushMissions: () => undefined, pushUserProfile: () => undefined },
}));

import { useUserStore, createDefaultProfile } from '../state/useUserStore';
import { useHabitStore, initialMissions } from '../state/useHabitStore';
import { useDuelStore } from '../state/useDuelStore';
import { useToolStore, TOOL_LIMITS } from '../state/useToolStore';
import { useChallengeStore, migrateLegacyChallenges } from '../state/useChallengeStore';
import { isMissionActiveOn } from '../state/useHabitStore';
import { challengeStats, makeChallengeContext } from '../core/challenges';
import { useUIStore } from '../state/useUIStore';
import { originalAdversaries } from '../core/adversariesData';
import { getTodayString, addDaysToDateString } from '../core/dateUtils';
import { deriveTotals } from '../core/ledger';
import { allRanks, rankUpKey, RANK_RULES, dayPenaltyKey } from '../core/ranks';
import { MissionRank } from '../theme/types';
import { Mission } from '../core/types';

/** Registro de um dia antigo, para que os dias seguintes sejam avaliados. */
function seedDay(date: string) {
  useUserStore.setState((s) => ({
    profile: { ...s.profile, dayLog: { ...s.profile.dayLog, [date]: { date, xpEarned: 0, xpTarget: 100, completed: false, closed: true } } },
  }));
}

/** Coloca todos os atributos num rank (avaliação feita no passado). */
function placeAll(rank: MissionRank, at = '2026-01-01T00:00:00.000Z') {
  const ranks = allRanks(rank);
  useUserStore.setState((s) => ({
    profile: {
      ...s.profile,
      assessment: { v: 2, answers: {}, body: {}, scores: { taijutsu: 0, chakra: 0, espirito: 0, ninjutsu: 0, genjutsu: 0 }, ranks, at, firstAt: at },
      attributeRanks: ranks,
    },
  }));
  useUserStore.getState().reconcile({ silent: true });
}

/** Dá Ouro ao shinobi do jeito certo: com um lançamento no livro-razão. */
function seedRyo(amount: number) {
  useUserStore.getState().grantReward({ key: `test:ryo:${Math.random()}`, label: 'teste', baseXp: 0, baseRyo: amount, applyRyoBuffs: false });
}

function resetAll() {
  useUserStore.setState({
    profile: { ...createDefaultProfile(), hasCompletedOnboarding: true },
    activeLevelUpModal: null,
    activeResetModal: null,
    activeCompletionModal: null,
    toasts: [],
  });
  // Hábitos que já existiam antes das datas simuladas nos testes
  useHabitStore.setState({
    missions: initialMissions.map((m) => ({ ...m, completedDates: [], createdAt: '2026-01-01T00:00:00.000Z' })),
    missionLogs: [],
  });
  useDuelStore.setState({
    adversaries: originalAdversaries.map((a) => ({ ...a })),
    currentAdversaryIndex: 0,
    combatLogs: [],
    activeVictoryModal: null,
  });
  useChallengeStore.setState({ challenges: [], selectedChallengeId: null, isDetailModalOpen: false });
  useUIStore.setState({ seenChallengeOutcomes: [] });
  useToolStore.setState({ nutritionLogs: {}, trainingLogs: [], bodyJournal: {}, pomodoroSessionsCompletedToday: 0 });
}

const snapshot = () => {
  const p = useUserStore.getState().profile;
  return {
    totalXp: p.totalXp,
    ryo: p.ryo,
    level: p.level,
    pillarXp: { ...p.pillarXp },
    bossHp: useDuelStore.getState().adversaries.map((a) => a.currentHp),
  };
};

describe('missões: concluir e desfazer', () => {
  beforeEach(resetAll);

  it('desmarcar devolve exatamente XP, Ouro, pilar e HP do chefe', () => {
    const before = snapshot();
    const m = useHabitStore.getState().missions[3]; // Rank B
    useHabitStore.getState().toggleCompleteMission(m.id);
    const during = snapshot();
    expect(during.totalXp).toBeGreaterThan(before.totalXp);
    expect(during.ryo).toBeGreaterThan(before.ryo);
    useHabitStore.getState().toggleCompleteMission(m.id);
    expect(snapshot()).toEqual(before);
  });

  it('alternar várias vezes não gera XP nem dano extra', () => {
    // Chefe resistente: com o bônus de Força, um crítico aleatório derrubaria o 1º chefe (200 HP)
    // e o teste passaria a medir a recompensa da vitória, não o vai-e-volta da missão.
    useDuelStore.setState({
      adversaries: originalAdversaries.map((a, i) => (i === 0 ? { ...a, maxHp: 100000, currentHp: 100000 } : { ...a })),
    });
    const m = useHabitStore.getState().missions[1];
    useHabitStore.getState().toggleCompleteMission(m.id);
    const once = snapshot();
    for (let i = 0; i < 5; i++) {
      useHabitStore.getState().toggleCompleteMission(m.id);
      useHabitStore.getState().toggleCompleteMission(m.id);
    }
    const after = snapshot();
    expect(after.totalXp).toBe(once.totalXp);
    expect(after.ryo).toBe(once.ryo);
    // O dano pode variar (crítico aleatório), mas nunca acumula: 1 golpe ativo apenas
    const totalDamage = useDuelStore.getState().adversaries.reduce((acc, a) => acc + (a.maxHp - a.currentHp), 0);
    expect(totalDamage).toBeGreaterThan(0);
    const missionXp = useUserStore.getState().profile.grants[`mission:${m.id}:${getTodayString()}`].xp;
    expect(totalDamage).toBeLessThanOrEqual(Math.ceil(missionXp * 1.35 * 1.5));
  });

  it('atingir 50% do XP acrescenta um dia à sequência e paga o estipêndio uma única vez', () => {
    const ms = useHabitStore.getState().missions;
    const today = getTodayString();
    useHabitStore.getState().toggleCompleteMission(ms[3].id); // B 140
    expect(useUserStore.getState().profile.dayLog[today].completed).toBe(false);
    useHabitStore.getState().toggleCompleteMission(ms[1].id); // C 85 → 225/375 ≥ 50%
    const p = useUserStore.getState().profile;
    expect(p.dayLog[today].completed).toBe(true);
    expect(p.grants[`checkin:${today}`]).toBeDefined();
    expect(p.currentStreak).toBe(1);

    // Desfazendo abaixo da meta, o estipêndio é estornado
    const ryoWithStipend = p.ryo;
    useHabitStore.getState().toggleCompleteMission(ms[1].id);
    const p2 = useUserStore.getState().profile;
    expect(p2.dayLog[today].completed).toBe(false);
    expect(p2.grants[`checkin:${today}`]).toBeUndefined();
    expect(p2.ryo).toBeLessThan(ryoWithStipend);
    expect(p2.currentStreak).toBe(0);
  });

  it('editar o rank de uma missão já concluída troca a recompensa sem distorções', () => {
    placeAll('C');
    const before = snapshot();
    const m = useHabitStore.getState().missions[0]; // Rank E
    useHabitStore.getState().toggleCompleteMission(m.id);
    const xpAsE = useUserStore.getState().profile.totalXp;
    useHabitStore.getState().updateMission(m.id, { rank: 'C' });
    expect(useUserStore.getState().profile.totalXp).toBeGreaterThan(xpAsE);
    useHabitStore.getState().toggleCompleteMission(m.id);
    expect(snapshot()).toEqual(before);
  });

  it('excluir missão concluída hoje estorna a recompensa', () => {
    const before = snapshot();
    const m = useHabitStore.getState().missions[2];
    useHabitStore.getState().toggleCompleteMission(m.id);
    useHabitStore.getState().deleteMission(m.id);
    expect(snapshot()).toEqual(before);
  });
});

describe('duelo', () => {
  beforeEach(resetAll);

  it('derrotar e depois desfazer devolve o chefe, a relíquia e o Ouro de vitória', () => {
    useDuelStore.setState({
      adversaries: originalAdversaries.map((a, i) => (i === 0 ? { ...a, currentHp: 10 } : { ...a })),
    });
    const ryoBefore = useUserStore.getState().profile.ryo;
    const m = useHabitStore.getState().missions[3];
    useHabitStore.getState().toggleCompleteMission(m.id);
    expect(useDuelStore.getState().adversaries[0].isDefeated).toBe(true);
    expect(useUserStore.getState().profile.inventory).toContain(originalAdversaries[0].rewardItem.id);
    expect(useDuelStore.getState().activeVictoryModal).not.toBeNull();

    useHabitStore.getState().toggleCompleteMission(m.id);
    expect(useDuelStore.getState().adversaries[0].isDefeated).toBe(false);
    expect(useDuelStore.getState().adversaries[0].currentHp).toBe(10);
    expect(useUserStore.getState().profile.ryo).toBe(ryoBefore);
  });

  it('o golpe sempre vai para o primeiro chefe de pé, mesmo vendo outro na Arena', () => {
    useDuelStore.setState({
      adversaries: originalAdversaries.map((a, i) => (i === 0 ? { ...a, currentHp: 0, isDefeated: true } : { ...a })),
      currentAdversaryIndex: 0,
    });
    useHabitStore.getState().toggleCompleteMission(useHabitStore.getState().missions[1].id);
    expect(useDuelStore.getState().adversaries[1].currentHp).toBeLessThan(originalAdversaries[1].maxHp);
  });

  it('resgatar a vitória equipa a relíquia', () => {
    useDuelStore.setState({
      adversaries: originalAdversaries.map((a, i) => (i === 0 ? { ...a, currentHp: 1 } : { ...a })),
    });
    useUserStore.setState((s) => ({ profile: { ...s.profile, equippedItems: [] } }));
    useHabitStore.getState().toggleCompleteMission(useHabitStore.getState().missions[0].id);
    useDuelStore.getState().claimVictoryReward(true);
    expect(useUserStore.getState().profile.equippedItems).toContain(originalAdversaries[0].rewardItem.id);
  });
});

describe('ferramentas: limites diários', () => {
  beforeEach(resetAll);

  it('refeições só rendem XP até o limite diário', () => {
    for (let i = 0; i < TOOL_LIMITS.mealsRewarded + 3; i++) {
      useToolStore.getState().addMeal({ name: `Refeição ${i}`, calories: 400, protein: 30, time: '12:00' });
    }
    expect(useToolStore.getState().countRewardedToday('tool:meal:')).toBe(TOOL_LIMITS.mealsRewarded);
  });

  it('sono e sessão de foco pagam uma vez por dia, somente após o tempo terminar', () => {
    useToolStore.getState().logSleep(7, 4);
    const xp = useUserStore.getState().profile.totalXp;
    useToolStore.getState().logSleep(8, 5);
    useToolStore.getState().setSealLock(true, 60);
    expect(useUserStore.getState().profile.totalXp).toBe(xp);
    useToolStore.setState({ sealEndsAt: Date.now() - 1 });
    useToolStore.getState().completeSealIfDue();
    const xp2 = useUserStore.getState().profile.totalXp;
    useToolStore.getState().setSealLock(true, 60);
    useToolStore.setState({ sealEndsAt: Date.now() - 1 });
    useToolStore.getState().completeSealIfDue();
    expect(useUserStore.getState().profile.totalXp).toBe(xp2);
    expect(xp2).toBeGreaterThan(xp);
  });

  it('meta de água é estornada se o copo for removido', () => {
    for (let i = 0; i < TOOL_LIMITS.waterGoalGlasses; i++) useToolStore.getState().addWaterGlass();
    const xp = useUserStore.getState().profile.totalXp;
    expect(xp).toBeGreaterThan(0);
    useToolStore.getState().removeWaterGlass();
    expect(useUserStore.getState().profile.totalXp).toBe(0);
  });
});

/** Cria um desafio levando os hábitos avulsos atuais (como era o antigo "desafio principal"). */
function startChallenge(opts: { title?: string; targetDays?: number; startDate?: string; isEliteMode?: boolean } = {}) {
  const res = useChallengeStore.getState().createChallenge({
    title: opts.title || 'Desafio',
    targetDays: opts.targetDays || 21,
    startDate: opts.startDate,
    isEliteMode: opts.isEliteMode,
    moveMissionIds: useHabitStore.getState().missions.map((m) => m.id),
  });
  return res.challenge!;
}

const viewOf = (id: string) => {
  const { challenges } = useChallengeStore.getState();
  const ctx = makeChallengeContext(challenges, useHabitStore.getState().missions, useUserStore.getState().profile.habitLinks);
  return challengeStats(challenges.find((c) => c.id === id)!, ctx, getTodayString());
};

const activeToday = () => useHabitStore.getState().missions.filter((m) => isMissionActiveOn(m));

describe('desafios', () => {
  beforeEach(resetAll);

  it('criar respeita título, duração e Modo Elite; vários desafios correm juntos', () => {
    const a = startChallenge({ title: 'Meu Desafio', targetDays: 30, isEliteMode: true });
    expect(a).toMatchObject({ title: 'Meu Desafio', targetDays: 30, isEliteMode: true, v: 2 });
    expect(useUserStore.getState().profile.isHardModeEnabled).toBe(true);

    const b = useChallengeStore.getState().createChallenge({ title: 'Leitura', targetDays: 21, habits: [{ ...initialMissions[2], title: 'Ler' }] });
    expect(b.success).toBe(true);
    expect(useChallengeStore.getState().challenges.map((c) => c.title).sort()).toEqual(['Leitura', 'Meu Desafio']);
    expect(viewOf(a.id).state).toBe('active');
    expect(viewOf(b.challenge!.id).state).toBe('active');
  });

  it('início no passado é preservado para completar o histórico, sem gerar faltas', () => {
    const c = startChallenge({ startDate: addDaysToDateString(getTodayString(), -10) });
    expect(c.startDate).toBe(addDaysToDateString(getTodayString(), -10));
    expect(c.graceBefore).toBe(getTodayString());
    expect(viewOf(c.id).daysMissed).toBe(0);
  });

  it('hábito novo do desafio: marcar hoje paga, desmarcar estorna exatamente', () => {
    const res = useChallengeStore.getState().createChallenge({ title: 'Leitura', targetDays: 21, habits: [{ ...initialMissions[2], title: 'Ler' }] });
    const id = useHabitStore.getState().missions.find((m) => m.title === 'Ler')!.id;
    expect(useUserStore.getState().profile.habitLinks?.[id]?.challengeId).toBe(res.challenge!.id);
    const before = snapshot();
    useHabitStore.getState().toggleCompleteMission(id);
    expect(useUserStore.getState().profile.totalXp).toBeGreaterThan(before.totalXp);
    useHabitStore.getState().toggleCompleteMission(id);
    expect(snapshot()).toEqual(before);
  });

  it('hábitos podem ser marcados em dias passados do desafio, nunca no futuro nem antes do início', () => {
    startChallenge({ startDate: addDaysToDateString(getTodayString(), -3) });
    const m = useHabitStore.getState().missions[0];
    expect(useHabitStore.getState().toggleMissionOnDate(m.id, addDaysToDateString(getTodayString(), -1)).success).toBe(true);
    expect(useHabitStore.getState().missions[0].completedDates).toContain(addDaysToDateString(getTodayString(), -1));
    expect(useHabitStore.getState().toggleMissionOnDate(m.id, addDaysToDateString(getTodayString(), 1)).success).toBe(false);
    expect(useHabitStore.getState().toggleMissionOnDate(m.id, addDaysToDateString(getTodayString(), -5)).success).toBe(false);
  });
});

describe('virada de dia (viagem no tempo)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 2, 10, 0, 0)); // segunda, 02/11/2026
    resetAll();
    useUserStore.setState((s) => ({ profile: { ...s.profile, lastActiveDate: getTodayString() } }));
  });

  const completeDay = () => {
    const ms = useHabitStore.getState().missions;
    useHabitStore.getState().toggleCompleteMission(ms[3].id);
    useHabitStore.getState().toggleCompleteMission(ms[1].id);
  };
  const nextDay = (days = 1) => {
    vi.setSystemTime(new Date(Date.now() + days * 86_400_000));
    useHabitStore.getState().resetDailyMissionsIfNewDay();
    useUserStore.getState().checkDayTransition();
  };

  it('faltas NÃO encerram: o escudo protege a sequência e o desafio segue, com as faltas contadas', () => {
    const c = startChallenge({ targetDays: 21 });
    completeDay();
    nextDay();
    completeDay();
    expect(useUserStore.getState().profile.currentStreak).toBe(2);

    nextDay(2); // pulou a quarta → escudo
    let p = useUserStore.getState().profile;
    expect(p.shieldedDates).toHaveLength(1);
    expect(p.currentStreak).toBe(2);

    completeDay();
    nextDay(2); // nova falta na mesma semana: antes encerrava o desafio
    const s = viewOf(c.id);
    expect(s.state).toBe('active');
    expect(s.daysMissed).toBe(2);
    expect(s.missesThisWeek).toBe(2);
    expect(s.dayNumber).toBe(6); // começou seg 02/11; hoje é sáb 07/11
    expect(useUserStore.getState().activeResetModal).toBeNull();
    expect(activeToday()).toHaveLength(6);
    vi.useRealTimers();
  });

  it('Modo Elite: a primeira falta encerra, avisa uma vez e os hábitos saem de Hoje', () => {
    const c = startChallenge({ targetDays: 21, isEliteMode: true });
    completeDay();
    nextDay(2); // terça perdida
    expect(viewOf(c.id).state).toBe('failed');
    expect(useUserStore.getState().activeResetModal?.challengeId).toBe(c.id);
    expect(activeToday()).toHaveLength(0);
    expect(useUserStore.getState().profile.isHardModeEnabled).toBe(false);

    useUserStore.getState().dismissResetModal();
    nextDay();
    expect(useUserStore.getState().activeResetModal).toBeNull(); // não avisa de novo
    vi.useRealTimers();
  });

  it('conclui depois do último dia: paga o bônus, comemora e os hábitos saem de Hoje', () => {
    const c = startChallenge({ targetDays: 7 });
    for (let i = 0; i < 7; i++) {
      completeDay();
      nextDay();
    }
    const state = useUserStore.getState();
    expect(viewOf(c.id).state).toBe('completed');
    expect(viewOf(c.id).daysCompleted).toBe(7);
    expect(state.profile.grants[`challenge:${c.id}`].ryo).toBeGreaterThan(0);
    expect(state.activeCompletionModal?.challengeId).toBe(c.id);
    expect(state.profile.currentStreak).toBe(7);
    expect(activeToday()).toHaveLength(0);
    expect(useChallengeStore.getState().challenges[0].status).toBe('completed');
    vi.useRealTimers();
  });

  it('desbloqueia pergaminhos pelos dias cumpridos e nunca os perde', () => {
    for (let i = 0; i < 3; i++) {
      completeDay();
      nextDay();
    }
    const cards = useUserStore.getState().profile.unlockedCards;
    expect(cards.length).toBeGreaterThanOrEqual(3);
    startChallenge({ targetDays: 21 });
    expect(useUserStore.getState().profile.unlockedCards).toEqual(cards);
    vi.useRealTimers();
  });
});

describe('arquitetura: totais derivados e autocorreção', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 9, 21, 0, 0)); // segunda, 09/11/2026, 21h
    resetAll();
  });

  const tick = (...indexes: number[]) => {
    const ms = useHabitStore.getState().missions;
    indexes.forEach((i) => useHabitStore.getState().toggleCompleteMission(ms[i].id));
  };
  const goTo = (day: number, hour = 10) => {
    vi.setSystemTime(new Date(2026, 10, day, hour, 0, 0));
    useUserStore.getState().checkDayTransition();
  };

  it('XP, nível e Ouro sempre batem com o livro-razão', () => {
    tick(0, 1, 2, 3, 4, 5);
    tick(2);
    seedRyo(700);
    useUserStore.getState().buySoldierPill();
    const p = useUserStore.getState().profile;
    const derived = deriveTotals(p.grants);
    expect({ totalXp: p.totalXp, ryo: p.ryo, level: p.level, pillarXp: p.pillarXp }).toEqual({
      totalXp: derived.totalXp,
      ryo: derived.ryo,
      level: derived.level,
      pillarXp: derived.pillarXp,
    });
    vi.useRealTimers();
  });

  it('reconciliar repetidas vezes não muda nada (nem regrava o perfil nem os desafios)', () => {
    startChallenge({ targetDays: 21 });
    tick(3, 1);
    useUserStore.getState().reconcile();
    const before = useUserStore.getState().profile;
    const challenges = useChallengeStore.getState().challenges;
    for (let i = 0; i < 5; i++) useUserStore.getState().reconcile();
    expect(useUserStore.getState().profile).toBe(before);
    expect(useChallengeStore.getState().challenges).toBe(challenges);
    vi.useRealTimers();
  });

  it('Modo Elite criado à noite: o próprio dia não é falta; a primeira falta real encerra', () => {
    const c = startChallenge({ targetDays: 66, isEliteMode: true }); // 09/11 às 21h, sem missões feitas
    goTo(10);
    tick(3, 1); // dia 10 cumprido
    goTo(11, 9);
    expect(viewOf(c.id).state).toBe('active');
    expect(useUserStore.getState().activeResetModal).toBeNull();
    goTo(12); // dia 11 inteiro perdido
    expect(viewOf(c.id).state).toBe('failed');
    expect(viewOf(c.id).failedOn).toBe('2026-11-11');
    vi.useRealTimers();
  });

  it('aparelho atrasado: o desafio Elite "encerrado" volta sozinho quando as marcações chegam', () => {
    vi.setSystemTime(new Date(2026, 10, 8, 10, 0, 0));
    resetAll();
    const c = startChallenge({ targetDays: 66, startDate: '2026-11-09', isEliteMode: true }); // agendado: sem carência
    goTo(9);
    tick(3, 1);
    goTo(12); // dias 10 e 11 cumpridos no celular, ainda não chegaram
    expect(viewOf(c.id).state).toBe('failed');
    expect(useUserStore.getState().activeResetModal).not.toBeNull();

    const merged = useHabitStore.getState().missions.map((m, i) =>
      i === 3 || i === 1 ? { ...m, completedDates: [...m.completedDates, '2026-11-10', '2026-11-11'] } : m
    );
    useHabitStore.getState().replaceMissions(merged);
    useUserStore.getState().checkDayTransition();

    expect(viewOf(c.id).state).toBe('active');
    expect(viewOf(c.id).daysCompleted).toBe(3);
    expect(useUserStore.getState().activeResetModal).toBeNull();
    expect(useUserStore.getState().profile.currentStreak).toBe(3);
    vi.useRealTimers();
  });

  it('com a nuvem pendente, nada é fechado nem avisado; com a nuvem aberta, as faltas reais valem', () => {
    const c = startChallenge({ targetDays: 66, startDate: '2026-11-09', isEliteMode: true });
    useUserStore.getState().setCloudGate('pending');
    goTo(13);
    expect(useUserStore.getState().profile.dayLog['2026-11-10']).toBeUndefined();
    expect(useUserStore.getState().activeResetModal).toBeNull();
    useUserStore.getState().setCloudGate('open');
    expect(viewOf(c.id).state).toBe('failed');
    expect(useUserStore.getState().activeResetModal?.challengeId).toBe(c.id);
    vi.useRealTimers();
  });

  it('corrigir um dia passado reavalia o desafio na hora, sem pagar recompensa', () => {
    vi.setSystemTime(new Date(2026, 10, 8, 10, 0, 0));
    resetAll();
    const c = startChallenge({ targetDays: 66, startDate: '2026-11-09', isEliteMode: true });
    goTo(9);
    tick(3, 1);
    goTo(11); // dia 10 perdido → encerrado (Elite)
    expect(viewOf(c.id).state).toBe('failed');

    const ms = useHabitStore.getState().missions;
    useHabitStore.getState().toggleMissionOnDate(ms[3].id, '2026-11-10');
    useHabitStore.getState().toggleMissionOnDate(ms[1].id, '2026-11-10');
    expect(useUserStore.getState().profile.dayLog['2026-11-10'].completed).toBe(true);
    expect(viewOf(c.id).state).toBe('active');
    expect(useUserStore.getState().profile.grants[`retro:${ms[3].id}:2026-11-10`].xp).toBe(0);

    useHabitStore.getState().toggleMissionOnDate(ms[3].id, '2026-11-10');
    expect(useUserStore.getState().profile.dayLog['2026-11-10'].completed).toBe(false);
    expect(viewOf(c.id).state).toBe('failed');
    vi.useRealTimers();
  });

  it('excluir missão e desafio deixa lápides para os outros aparelhos', () => {
    const c = startChallenge({ targetDays: 30 });
    const m = useHabitStore.getState().missions[0];
    useHabitStore.getState().toggleCompleteMission(m.id);
    useChallengeStore.getState().deleteChallenge(c.id);
    const p = useUserStore.getState().profile;
    expect(p.deletedCycles[c.id]).toBeDefined();
    expect(p.deletedMissions[m.id]).toBeDefined();
    expect(p.revoked[`mission:${m.id}:2026-11-09`]).toBeDefined();
    expect(useHabitStore.getState().missions).toEqual([]);
    vi.useRealTimers();
  });
});

describe('loja', () => {
  beforeEach(resetAll);

  it('compra exige Ouro suficiente e adiciona o item ao inventário', () => {
    expect(useUserStore.getState().buyItem('kunai_de_aco_polido').success).toBe(false);
    seedRyo(3000);
    expect(useUserStore.getState().buyItem('kunai_de_aco_polido').success).toBe(true);
    expect(useUserStore.getState().profile.ryo).toBe(500);
    expect(useUserStore.getState().profile.inventory).toContain('kunai_de_aco_polido');
    expect(useUserStore.getState().buyItem('kunai_de_aco_polido').success).toBe(false);
  });

  it('Poção de Foco vale uma vez por dia e aumenta o XP', () => {
    seedRyo(2000);
    expect(useUserStore.getState().buySoldierPill().success).toBe(true);
    expect(useUserStore.getState().profile.ryo).toBe(1400);
    expect(useUserStore.getState().buySoldierPill().success).toBe(false);
    useHabitStore.getState().toggleCompleteMission(useHabitStore.getState().missions[0].id); // E 25 XP
    const grant = useUserStore.getState().profile.grants[`mission:${useHabitStore.getState().missions[0].id}:${getTodayString()}`];
    expect(grant.xp).toBeGreaterThan(25);
  });
});


describe('liberdade do usuário: desafios, hábitos e preferências', () => {
  beforeEach(resetAll);

  it('encerrar tira os hábitos de Hoje; reabrir traz de volta', () => {
    const c = startChallenge({ title: 'Desafio Teste', targetDays: 30 });
    expect(activeToday()).toHaveLength(6);
    useChallengeStore.getState().closeChallenge(c.id, 'abandoned');
    expect(viewOf(c.id).state).toBe('abandoned');
    expect(activeToday()).toHaveLength(0);
    useChallengeStore.getState().reopenChallenge(c.id);
    expect(viewOf(c.id).state).toBe('active');
    expect(activeToday()).toHaveLength(6);
  });

  it('reseta a progressão sem apagar a identidade do perfil', () => {
    useUserStore.setState((state) => ({ profile: { ...state.profile, name: 'Afonso', email: 'afonso@example.com' } }));
    seedRyo(450);
    useHabitStore.getState().toggleCompleteMission(useHabitStore.getState().missions[3].id);
    expect(useUserStore.getState().profile.totalXp).toBeGreaterThan(0);
    useUserStore.getState().resetProgress();
    const profile = useUserStore.getState().profile;
    expect(profile.resetEpoch).toBeDefined();
    expect(profile.grants).toEqual({});
    expect(profile.name).toBe('Afonso');
    expect(profile.email).toBe('afonso@example.com');
    expect(profile.totalXp).toBe(0);
    expect(profile.ryo).toBe(0);
    expect(profile.hasCompletedOnboarding).toBe(true);
  });

  it('excluir um desafio estorna só o que ELE deu; outro desafio e os avulsos ficam intactos', () => {
    const keep = useChallengeStore.getState().createChallenge({ title: 'Fica', targetDays: 21, habits: [{ ...initialMissions[2], title: 'Ler' }] }).challenge!;
    const gone = useChallengeStore.getState().createChallenge({ title: 'Sai', targetDays: 21, habits: [{ ...initialMissions[1], title: 'Treinar' }] }).challenge!;
    const ms = useHabitStore.getState().missions;
    const ler = ms.find((m) => m.title === 'Ler')!;
    const treinar = ms.find((m) => m.title === 'Treinar')!;
    const avulsa = ms[0];
    useHabitStore.getState().toggleCompleteMission(avulsa.id);
    useHabitStore.getState().toggleCompleteMission(ler.id);
    const before = snapshot();
    useHabitStore.getState().toggleCompleteMission(treinar.id);
    expect(useUserStore.getState().profile.totalXp).toBeGreaterThan(before.totalXp);

    useChallengeStore.getState().deleteChallenge(gone.id);
    expect(snapshot()).toEqual(before);
    expect(useChallengeStore.getState().challenges.map((c) => c.id)).toEqual([keep.id]);
    expect(useHabitStore.getState().missions.find((m) => m.id === treinar.id)).toBeUndefined();
    expect(useHabitStore.getState().missions.find((m) => m.id === ler.id)?.isCompletedToday).toBe(true);
    expect(useHabitStore.getState().missions.find((m) => m.id === avulsa.id)?.isCompletedToday).toBe(true);
  });

  it('permite editar o desafio (título e duração)', () => {
    const c = startChallenge({ title: 'Desafio Original', targetDays: 21 });
    useChallengeStore.getState().updateChallenge(c.id, { title: 'Desafio Renomeado', targetDays: 45 });
    const after = useChallengeStore.getState().challenges[0];
    expect(after).toMatchObject({ title: 'Desafio Renomeado', targetDays: 45 });
    expect(after.updatedAt! >= c.updatedAt!).toBe(true);
  });

  it('retirar hábito com histórico guarda o histórico; sem histórico, exclui', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 2, 10, 0, 0));
    resetAll();
    const c = startChallenge({ targetDays: 21 });
    const [a, b] = useHabitStore.getState().missions;
    useHabitStore.getState().toggleCompleteMission(a.id);
    vi.setSystemTime(new Date(2026, 10, 3, 10, 0, 0));
    useUserStore.getState().checkDayTransition();

    useHabitStore.getState().deleteMission(a.id);
    expect(useHabitStore.getState().missions.find((m) => m.id === a.id)?.completedDates).toEqual(['2026-11-02']);
    expect(useUserStore.getState().profile.habitLinks?.[a.id]?.until).toBe('2026-11-02');
    expect(activeToday().some((m) => m.id === a.id)).toBe(false);

    useHabitStore.getState().deleteMission(b.id);
    expect(useHabitStore.getState().missions.find((m) => m.id === b.id)).toBeUndefined();
    expect(viewOf(c.id).days[0].pct).toBeGreaterThan(0);
    vi.useRealTimers();
  });

  it('conversão local: o antigo desafio principal e suas missões passam para o modelo único', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 19, 10, 0, 0));
    resetAll();
    useUserStore.setState((s) => ({
      profile: {
        ...s.profile,
        habitLinks: {},
        challengeHistory: [
          {
            id: 'cycle_1',
            cycleNumber: 1,
            title: 'Protocolo',
            targetDays: 66,
            startDate: '2026-11-08',
            status: 'failed',
            failedReason: '2 faltas na Semana 1',
            endDate: '2026-11-11',
            currentDay: 4,
            daysCompleted: 1,
            checkIns: {},
            totalXpEarned: 0,
            createdAt: '2026-11-09T16:53:56.839Z',
          },
        ],
      },
    }));
    migrateLegacyChallenges();
    const p = useUserStore.getState().profile;
    expect(p.challengeHistory).toEqual([]);
    expect(useChallengeStore.getState().challenges).toHaveLength(1);
    expect(viewOf('cycle_1').state).toBe('active');
    expect(Object.values(p.habitLinks || {}).every((l) => l.challengeId === 'cycle_1')).toBe(true);
    // Rodar de novo não muda nada
    const challenges = useChallengeStore.getState().challenges;
    migrateLegacyChallenges();
    expect(useChallengeStore.getState().challenges).toBe(challenges);
    vi.useRealTimers();
  });

  it('permite marcar todas e desmarcar todas as missões de hoje com liberdade', () => {
    const store = useHabitStore.getState();
    expect(store.missions.every((m) => !m.isCompletedToday)).toBe(true);

    useHabitStore.getState().completeAllMissionsToday();
    expect(useHabitStore.getState().missions.every((m) => m.isCompletedToday)).toBe(true);

    useHabitStore.getState().uncompleteAllMissionsToday();
    expect(useHabitStore.getState().missions.every((m) => !m.isCompletedToday)).toBe(true);
  });

  it('controla preferências de UI, modo clean e toggles de expansão/recolhimento', () => {
    const ui = useUIStore.getState();
    expect(ui.isCleanMode).toBe(false);
    ui.toggleCleanMode();
    expect(useUIStore.getState().isCleanMode).toBe(true);

    ui.toggleDailyCheckIn();
    expect(useUIStore.getState().isDailyCheckInCollapsed).toBe(true);

    ui.toggleDailyScroll();
    expect(useUIStore.getState().isDailyScrollCollapsed).toBe(true);

    ui.togglePendingMissions();
    expect(useUIStore.getState().isPendingMissionsCollapsed).toBe(true);
  });
});

describe('Ranks 2.0 nas missões', () => {
  beforeEach(resetAll);

  const addQuest = (pillarId: Mission['pillarId'], activityId: string, amount: number | undefined, rank: MissionRank) => {
    const id = useHabitStore.getState().addMission({ title: activityId, pillarId, rank, xpReward: 0, timeOfDay: 'anytime', isCustom: true });
    useUserStore.getState().setQuestSpec(id, { activityId, amount });
    return id;
  };
  const grantOf = (id: string) => useUserStore.getState().profile.grants[`mission:${id}:${getTodayString()}`];
  const done = (id: string) => useHabitStore.getState().missions.find((m) => m.id === id)!.isCompletedToday;

  it('sem avaliação, todos os atributos começam em E', () => {
    useUserStore.getState().reconcile({ silent: true });
    const p = useUserStore.getState().profile;
    expect(p.attributeRanks).toEqual(allRanks('E'));
    expect(p.currentRankId).toBe('aspirante');
  });

  it('missão do catálogo dois ranks acima fica bloqueada', () => {
    placeAll('E');
    const id = addQuest('taijutsu', 'corrida', 10, 'C'); // corrida de 10 km = C
    useHabitStore.getState().toggleCompleteMission(id);
    expect(done(id)).toBe(false);
    expect(grantOf(id)).toBeUndefined();
    expect(useUserStore.getState().toasts.some((t) => t.title === 'Missão bloqueada pelo rank')).toBe(true);
  });

  it('missão livre acima do rank paga como o rank do atributo', () => {
    placeAll('E');
    const m = useHabitStore.getState().missions[3]; // Rank B livre
    useHabitStore.getState().toggleCompleteMission(m.id);
    expect(grantOf(m.id).questRank).toBe('E');
    expect(grantOf(m.id).pr).toEqual({ [m.pillarId]: RANK_RULES.prFree });
    expect(grantOf(m.id).xp).toBeLessThanOrEqual(40);
  });

  it('desafio de rank: +PR, bônus e só um por semana em cada atributo', () => {
    placeAll('D');
    const a = addQuest('taijutsu', 'corrida', 8, 'C');
    const b = addQuest('taijutsu', 'corrida', 9, 'C');
    useHabitStore.getState().toggleCompleteMission(a);
    expect(done(a)).toBe(true);
    expect(grantOf(a).challenge).toEqual(['taijutsu']);
    expect(grantOf(a).pr).toEqual({ taijutsu: RANK_RULES.prChallenge });
    useHabitStore.getState().toggleCompleteMission(b);
    expect(done(b)).toBe(false);
    // Desfazer devolve o desafio da semana
    useHabitStore.getState().toggleCompleteMission(a);
    useHabitStore.getState().toggleCompleteMission(b);
    expect(done(b)).toBe(true);
  });

  it('desafio não entra na meta do dia', () => {
    placeAll('D');
    const before = useUserStore.getState().profile.dayLog[getTodayString()]?.xpTarget || 0;
    addQuest('taijutsu', 'corrida', 8, 'C');
    expect(useUserStore.getState().profile.dayLog[getTodayString()].xpTarget).toBe(before);
  });

  it('a meta do dia sobe com o rank de caçador', () => {
    placeAll('C');
    expect(useUserStore.getState().profile.dayLog[getTodayString()].goal).toBe(RANK_RULES.dayGoal.C);
  });

  it('acima do limite do dia a missão conta, mas não paga', () => {
    placeAll('E'); // 5 missões pagam
    const ms = useHabitStore.getState().missions;
    ms.forEach((m) => useHabitStore.getState().toggleCompleteMission(m.id, { silent: true }));
    const paid = ms.filter((m) => (grantOf(m.id)?.xp || 0) > 0);
    expect(paid).toHaveLength(RANK_RULES.slots.E);
    const unpaid = ms.find((m) => grantOf(m.id) && grantOf(m.id).xp === 0)!;
    expect(unpaid).toBeDefined();
    expect(done(unpaid.id)).toBe(true);
  });

  it('Missão de Prova promove o atributo; desmarcar desfaz a promoção', () => {
    placeAll('E');
    const user = useUserStore.getState();
    const today = getTodayString();
    // 200 PR e 2 desafios em semanas diferentes, depois da avaliação
    user.grantReward({ key: 'test:pr', label: 'pr', baseXp: 0, baseRyo: 0, pr: { taijutsu: 200 } });
    user.grantReward({ key: 'test:c1', label: 'c1', baseXp: 0, baseRyo: 0, challenge: ['taijutsu'], date: addDaysToDateString(today, -14) });
    user.grantReward({ key: 'test:c2', label: 'c2', baseXp: 0, baseRyo: 0, challenge: ['taijutsu'], date: addDaysToDateString(today, -7) });
    const ryoBefore = useUserStore.getState().profile.ryo;
    const id = addQuest('taijutsu', 'corrida', 3, 'D'); // corrida de 3 km = D
    useHabitStore.getState().toggleCompleteMission(id);
    let p = useUserStore.getState().profile;
    expect(p.attributeRanks?.taijutsu).toBe('D');
    expect(p.grants[rankUpKey('taijutsu', 'D')]?.ryo).toBe(RANK_RULES.promotion.E.ryo);
    expect(p.ryo).toBeGreaterThan(ryoBefore + RANK_RULES.promotion.E.ryo - 1);
    expect(useUserStore.getState().activeRankUpModal).toMatchObject({ pillarId: 'taijutsu', from: 'E', to: 'D' });
    useHabitStore.getState().toggleCompleteMission(id);
    p = useUserStore.getState().profile;
    expect(p.attributeRanks?.taijutsu).toBe('E');
    expect(p.grants[rankUpKey('taijutsu', 'D')]).toBeUndefined();
  });

  it('dia não cumprido depois da avaliação custa 1/5 do XP; correção no dia seguinte desfaz', () => {
    const today = getTodayString();
    const yesterday = addDaysToDateString(today, -1);
    seedDay(addDaysToDateString(today, -6));
    placeAll('E', new Date(Date.parse(addDaysToDateString(today, -3) + 'T12:00:00')).toISOString());
    useUserStore.getState().grantReward({ key: 'test:xp', label: 'xp', baseXp: 1000, baseRyo: 0, applyXpBuffs: false });
    useUserStore.getState().reconcile({ silent: true });
    const p = useUserStore.getState().profile;
    const penalty = p.grants[dayPenaltyKey(yesterday)];
    expect(penalty).toBeDefined();
    const target = useHabitStore.getState().missions.reduce((acc, m) => acc + m.xpReward, 0);
    expect(penalty.xp).toBe(-Math.round(target * RANK_RULES.penaltyFraction));
    expect(p.ryo).toBe(deriveTotals({ ...p.grants, [penalty.key]: { ...penalty, xp: 0, pillarXp: {} } }).ryo);
    // Corrige ontem: marca missões até bater a meta
    useHabitStore.getState().missions.forEach((m) => useHabitStore.getState().toggleMissionOnDate(m.id, yesterday));
    expect(useUserStore.getState().profile.grants[dayPenaltyKey(yesterday)]).toBeUndefined();
  });

  it('a perda de dias antigos (fora da janela) não é desfeita pela correção', () => {
    const today = getTodayString();
    const old = addDaysToDateString(today, -2);
    seedDay(addDaysToDateString(today, -6));
    placeAll('E', new Date(Date.parse(addDaysToDateString(today, -4) + 'T12:00:00')).toISOString());
    useUserStore.getState().reconcile({ silent: true });
    expect(useUserStore.getState().profile.grants[dayPenaltyKey(old)]).toBeDefined();
    // O dia da avaliação não tem perda
    expect(useUserStore.getState().profile.grants[dayPenaltyKey(addDaysToDateString(today, -4))]).toBeUndefined();
    useHabitStore.getState().missions.forEach((m) => useHabitStore.getState().toggleMissionOnDate(m.id, old));
    expect(useUserStore.getState().profile.dayLog[old].completed).toBe(true);
    expect(useUserStore.getState().profile.grants[dayPenaltyKey(old)]).toBeDefined();
  });
});
