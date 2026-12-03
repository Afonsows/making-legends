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
import { useChallengeStore, applyBoardFixes } from '../state/useChallengeStore';
import { originalAdversaries } from '../core/adversariesData';
import { getTodayString, addDaysToDateString } from '../core/dateUtils';
import { deriveTotals } from '../core/ledger';
import {
  BOARD_TEMPLATES,
  boardDayProgress,
  boardStats,
  cellKey,
  desiredBoardGrants,
  instantiateTemplate,
  rowActiveOn,
  sanitizeSections,
  BOARD_FIXES,
  stageOn,
  stageStats,
} from '../core/board';
import { UserChallenge } from '../core/types';

function resetAll() {
  useUserStore.setState({
    profile: { ...createDefaultProfile(), hasCompletedOnboarding: true },
    activeLevelUpModal: null,
    activeResetModal: null,
    activeCompletionModal: null,
    toasts: [],
  });
  useHabitStore.setState({ missions: initialMissions.map((m) => ({ ...m, completedDates: [] })), missionLogs: [] });
  useDuelStore.setState({
    adversaries: originalAdversaries.map((a) => ({ ...a })),
    currentAdversaryIndex: 0,
    combatLogs: [],
    activeVictoryModal: null,
  });
  useChallengeStore.setState({ challenges: [] });
}

const affiliate = BOARD_TEMPLATES.find((t) => t.id === 'afiliado-40')!;

function makeBoard(startDate: string, marks: Record<string, string[]> = {}): UserChallenge {
  const { sections, milestones } = instantiateTemplate(affiliate, startDate);
  return {
    id: 'ch_test',
    title: affiliate.title,
    targetDays: 40,
    startDate,
    status: 'active',
    habits: [],
    createdAt: new Date().toISOString(),
    format: 'board',
    sections,
    marks,
    dailyGoalPct: 80,
    milestones,
  };
}

/** Todas as células obrigatórias do dia. */
const requiredKeys = (c: UserChallenge, date: string) => {
  const keys: string[] = [];
  (c.sections || []).forEach((s) =>
    s.rows.forEach((r) => {
      if (r.optional || !rowActiveOn(r, date)) return;
      if (s.kind === 'matrix') (s.columns || []).forEach((col) => keys.push(cellKey(s.id, r.id, col.id)));
      else keys.push(cellKey(s.id, r.id));
    })
  );
  return keys;
};

describe('quadro de operação: regras puras', () => {
  const thu = '2026-11-19'; // quinta-feira
  const sun = '2026-11-22'; // domingo

  it('modelo de afiliado: 3 relâmpago + 42 vídeos (Setup sem Pinterest) + 6 métricas; revisão semanal só no domingo', () => {
    const c = makeBoard(thu);
    expect(boardDayProgress(c, thu).total).toBe(51);
    expect(boardDayProgress(c, thu).optionalTotal).toBe(3);
    expect(boardDayProgress(c, sun).total).toBe(52);
    const cols = (id: string) => c.sections!.find((s) => s.id === id)!.columns!.map((col) => col.id);
    expect(cols('aps')).toEqual(['rev', 'tt', 'ig', 'yt']);
    expect(cols('apc')).toContain('pin');
    expect(cols('apm')).toContain('pin');
  });

  it('marcos fora do período não entram', () => {
    const { milestones } = instantiateTemplate(affiliate, '2026-11-28');
    expect(milestones.map((m) => m.label)).toEqual(['Cyber Monday', '12.12', 'Natal']);
  });

  it('dia cumprido com 80% das obrigatórias; extras não contam para a meta', () => {
    const c = makeBoard(thu);
    const req = requiredKeys(c, thu);
    const needed = Math.ceil(req.length * 0.8);
    const almost = makeBoard(thu, { [thu]: [...req.slice(0, needed - 1), 'cur.p1', 'cur.p2', 'cur.p3'] });
    expect(boardDayProgress(almost, thu).completed).toBe(false);
    expect(boardDayProgress(almost, thu).remainingToGoal).toBe(1);
    const done = makeBoard(thu, { [thu]: req.slice(0, needed) });
    expect(boardDayProgress(done, thu).completed).toBe(true);
  });

  it('marcações de linhas removidas são ignoradas', () => {
    const c = makeBoard(thu, { [thu]: ['fantasma.x', 'rel.casa'] });
    expect(boardDayProgress(c, thu).done).toBe(1);
  });

  it('sequência, faltas e adesão; hoje em andamento não quebra a sequência', () => {
    const d1 = thu;
    const d2 = '2026-11-20';
    const d3 = '2026-11-21';
    const base = makeBoard(d1);
    const c = makeBoard(d1, { [d1]: requiredKeys(base, d1), [d2]: requiredKeys(base, d2) });
    const s = boardStats(c, d3);
    expect(s.dayNumber).toBe(3);
    expect(s.daysCompleted).toBe(2);
    expect(s.daysMissed).toBe(0);
    expect(s.streak).toBe(2);
    expect(s.adherence).toBe(67); // 100 + 100 + 0
    expect(s.nextMilestone?.label).toBe('Black Friday');
    expect(s.nextMilestone?.inDays).toBe(6);

    const later = boardStats(c, '2026-11-22');
    expect(later.daysMissed).toBe(1);
    expect(later.streak).toBe(0);
    expect(later.bestStreak).toBe(2);
  });

  it('recompensas desejadas: célula, seção completa e dia cumprido', () => {
    const c = makeBoard(thu, { [thu]: ['rel.casa', 'rel.mim', 'rel.setup', 'apc.v1.rev'] });
    const grants = desiredBoardGrants(c, thu);
    expect(grants.filter((g) => g.kind === 'cell')).toHaveLength(4);
    expect(grants.filter((g) => g.kind === 'section').map((g) => g.key)).toEqual([`board:ch_test:${thu}:s:rel`]);
    expect(grants.some((g) => g.kind === 'day')).toBe(false);
  });

  it('seção só de extras fica completa quando todas as extras são marcadas', () => {
    const c = makeBoard(thu, { [thu]: ['cur.p1', 'cur.p2', 'cur.p3'] });
    expect(desiredBoardGrants(c, thu).some((g) => g.key.endsWith(':s:cur'))).toBe(true);
  });

  it('sanitizeSections tira linhas vazias e normaliza dias da semana', () => {
    const out = sanitizeSections([
      {
        id: 's',
        title: '  Lista ',
        kind: 'list',
        rows: [
          { id: 'a', label: ' A ', weekdays: [0, 1, 2, 3, 4, 5, 6] },
          { id: 'b', label: '   ' },
          { id: 'c', label: 'C', weekdays: [3, 1, 3] },
        ],
      },
      { id: 'vazia', title: ' ', kind: 'list', rows: [] },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].title).toBe('Lista');
    expect(out[0].rows).toEqual([
      { id: 'a', label: 'A' },
      { id: 'c', label: 'C', weekdays: [1, 3] },
    ]);
  });
});

describe('quadro de operação: loja e recompensas', () => {
  beforeEach(resetAll);

  const xp = () => deriveTotals(useUserStore.getState().profile.grants).totalXp;
  const boardGrantKeys = () => Object.keys(useUserStore.getState().profile.grants).filter((k) => k.startsWith('board:'));

  it('cria pelo modelo começando hoje, com o quadro aberto', () => {
    const ch = useChallengeStore.getState().createBoardChallenge('afiliado-40')!;
    expect(ch.startDate).toBe(getTodayString());
    expect(ch.format).toBe('board');
    expect(ch.sections).toHaveLength(6);
    expect(useChallengeStore.getState().isDetailModalOpen).toBe(true);
  });

  it('marcar e desmarcar devolve exatamente o XP; seção completa e dia cumprido pagam bônus', () => {
    const ch = useChallengeStore.getState().createBoardChallenge('afiliado-40')!;
    const today = getTodayString();
    const before = xp();

    useChallengeStore.getState().toggleBoardCells(ch.id, ['rel.casa'], today);
    expect(boardGrantKeys()).toHaveLength(1);
    useChallengeStore.getState().toggleBoardCells(ch.id, ['rel.mim', 'rel.setup'], today);
    expect(boardGrantKeys()).toContain(`board:${ch.id}:${today}:s:rel`);

    const all = requiredKeys(useChallengeStore.getState().challenges[0], today);
    useChallengeStore.getState().toggleBoardCells(ch.id, all, today, true);
    expect(boardGrantKeys()).toContain(`board:${ch.id}:${today}:day`);
    expect(xp()).toBeGreaterThan(before);

    useChallengeStore.getState().toggleBoardCells(ch.id, all, today, false);
    expect(boardGrantKeys()).toHaveLength(0);
    expect(xp()).toBe(before);
  });

  it('dia passado corrige o registro sem pagar; futuro é bloqueado', () => {
    const today = getTodayString();
    const ch = useChallengeStore.getState().createBoardChallenge('afiliado-40', { startDate: addDaysToDateString(today, -2) })!;
    const yesterday = addDaysToDateString(today, -1);
    const res = useChallengeStore.getState().toggleBoardCells(ch.id, ['rel.casa'], yesterday);
    expect(res.blockedReason).toBeUndefined();
    expect(useChallengeStore.getState().challenges[0].marks?.[yesterday]).toEqual(['rel.casa']);
    expect(boardGrantKeys()).toHaveLength(0);

    const future = useChallengeStore.getState().toggleBoardCells(ch.id, ['rel.casa'], addDaysToDateString(today, 1));
    expect(future.blockedReason).toBeTruthy();
  });

  it('remover uma linha marcada hoje estorna a recompensa dela', () => {
    const ch = useChallengeStore.getState().createBoardChallenge('afiliado-40')!;
    const today = getTodayString();
    const before = xp();
    useChallengeStore.getState().toggleBoardCells(ch.id, ['met.ml'], today);
    expect(xp()).toBeGreaterThan(before);
    const sections = useChallengeStore
      .getState()
      .challenges[0].sections!.map((s) => (s.id === 'met' ? { ...s, rows: s.rows.filter((r) => r.id !== 'ml') } : s));
    useChallengeStore.getState().updateBoard(ch.id, { sections });
    expect(xp()).toBe(before);
  });

  it('quadro antigo perde o Pinterest do Setup uma vez só, com estorno; Casa e pra Mim mantêm', () => {
    const ch = useChallengeStore.getState().createBoardChallenge('afiliado-40')!;
    const today = getTodayString();
    // Simula o quadro criado antes do ajuste: Setup com Pinterest e sem a marca do ajuste
    useChallengeStore.setState((s) => ({
      challenges: s.challenges.map((c) => ({
        ...c,
        boardFixes: undefined,
        sections: c.sections!.map((sec) =>
          sec.id === 'aps' ? { ...sec, columns: [...sec.columns!, { id: 'pin', label: 'Pinterest' }] } : sec
        ),
      })),
    }));
    const before = xp();
    useChallengeStore.getState().toggleBoardCells(ch.id, ['aps.v1.pin'], today);
    expect(xp()).toBeGreaterThan(before);

    applyBoardFixes();
    const fixed = useChallengeStore.getState().challenges[0];
    const cols = (id: string) => fixed.sections!.find((s) => s.id === id)!.columns!.map((c) => c.id);
    expect(cols('aps')).toEqual(['rev', 'tt', 'ig', 'yt']);
    expect(cols('apc')).toContain('pin');
    expect(cols('apm')).toContain('pin');
    expect(fixed.boardFixes).toContain('afiliado-aps-sem-pinterest');
    expect(xp()).toBe(before);

    // Se o dono devolver o Pinterest depois, o ajuste não o tira de novo
    useChallengeStore.getState().updateBoard(ch.id, {
      sections: fixed.sections!.map((sec) =>
        sec.id === 'aps' ? { ...sec, columns: [...sec.columns!, { id: 'pin', label: 'Pinterest' }] } : sec
      ),
    });
    applyBoardFixes();
    expect(useChallengeStore.getState().challenges[0].sections!.find((s) => s.id === 'aps')!.columns).toHaveLength(5);
  });

  it('excluir o quadro estorna tudo o que ele deu', () => {
    const ch = useChallengeStore.getState().createBoardChallenge('afiliado-40')!;
    const before = xp();
    useChallengeStore.getState().toggleBoardCells(ch.id, ['rel.casa', 'rel.mim', 'rel.setup'], getTodayString());
    useChallengeStore.getState().deleteChallenge(ch.id);
    expect(xp()).toBe(before);
  });
});

describe('Fase 2 da Operação Afiliado (fases do quadro)', () => {
  const fix = BOARD_FIXES.find((f) => f.id === 'afiliado-fase-2')!;

  const phase2Board = (marks: Record<string, string[]> = {}) => {
    const base = makeBoard('2026-11-19', marks);
    return { ...base, sections: fix.apply(base.sections!, base), stages: fix.stages!(base) };
  };

  it('a Fase 1 continua igual: dias passados não viram falta', () => {
    const day = '2026-11-25';
    const before = makeBoard('2026-11-19');
    before.marks = { [day]: requiredKeys(before, day) };
    const after = phase2Board(before.marks);
    expect(boardDayProgress(after, day)).toEqual(boardDayProgress(before, day));
    expect(boardDayProgress(after, day).completed).toBe(true);
  });

  it('as tarefas antigas somem a partir de 02/12; a reestruturação vale só em 02/12', () => {
    const c = phase2Board();
    const activeSections = (date: string) =>
      (c.sections || []).filter((s) => s.rows.some((r) => rowActiveOn(r, date)) && (!s.activeFrom || date >= s.activeFrom) && (!s.activeUntil || date <= s.activeUntil)).map((s) => s.id);
    expect(activeSections('2026-12-01')).toEqual(['rel', 'apc', 'apm', 'aps', 'met', 'cur']);
    expect(activeSections('2026-12-02')).toEqual(['f2-reest']);
    expect(activeSections('2026-12-03')).toEqual(['f2-prod', 'f2-ig', 'f2-shp', 'f2-tt', 'f2-met']);
    expect(boardDayProgress(c, '2026-12-02').total).toBe(7);
  });

  it('remixes e veredito entram nos dias certos', () => {
    const c = phase2Board();
    const has = (date: string, key: string) => requiredKeys(c, date).includes(key);
    expect(has('2026-12-05', 'f2-prod.d1205-ver')).toBe(false);
    expect(has('2026-12-06', 'f2-prod.d1206-ver')).toBe(true);
    expect(has('2026-12-07', 'f2-prod.d1207-rmx')).toBe(false);
    expect(has('2026-12-08', 'f2-prod.d1208-rmx')).toBe(true);
    // a tarefa de um dia não aparece em outro
    expect(has('2026-12-07', 'f2-prod.d1206-ver')).toBe(false);
  });

  it('fases: Fase 1 até 01/12, reestruturação em 02/12 e Fase 2 depois', () => {
    const c = phase2Board();
    expect(stageOn(c, '2026-11-30')?.id).toBe('f1');
    expect(stageOn(c, '2026-12-02')?.id).toBe('reest');
    expect(stageOn(c, '2026-12-20')?.id).toBe('f2');
    const stats = stageStats(c, '2026-12-02');
    expect(stats.map((s) => s.status)).toEqual(['done', 'current', 'upcoming']);
    expect(stats[0].totalDays).toBe(13);
    expect(stats[2].until).toBe('2026-12-28');
  });

  it('o ajuste não duplica as seções se rodar de novo', () => {
    const c = phase2Board();
    expect(fix.apply(c.sections!, c)).toBe(c.sections);
  });

  it('linhas com período sobrevivem ao editor', () => {
    const c = phase2Board();
    const tt = sanitizeSections(c.sections!).find((s) => s.id === 'f2-tt')!;
    expect(tt.rows.find((r) => r.id === 'd1208-v05')!.activeFrom).toBe('2026-12-08');
    expect(tt.rows.find((r) => r.id === 'd1208-v05')!.activeUntil).toBe('2026-12-08');
    expect(tt.activeFrom).toBe('2026-12-03');
  });

  it('TikTok Shop recusado: quadro já salvo vira Instagram principal, Shopee Vídeos e TikTok sem link', () => {
    const fix2 = BOARD_FIXES.find((f) => f.id === 'afiliado-fase-2-insta')!;
    const c = phase2Board();
    // simula o quadro salvo antes da mudança (seção do TikTok Shop e fase antiga)
    const velho = {
      ...c,
      sections: c.sections!.map((s) => (s.id === 'f2-tt' ? { ...s, title: 'TikTok Shop' } : s)),
      stages: c.stages!.map((st) => (st.id === 'f2' ? { ...st, label: 'Fase 2 · TikTok Shop, Shopee e Insta' } : st)),
    };
    const sections = fix2.apply(velho.sections, velho);
    expect(sections.filter((s) => s.id.startsWith('f2-')).map((s) => s.id)).toEqual(['f2-reest', 'f2-prod', 'f2-ig', 'f2-shp', 'f2-tt', 'f2-met']);
    expect(sections.find((s) => s.id === 'f2-tt')!.title).toBe('TikTok · Achei pra Mim');
    expect(sections.find((s) => s.id === 'f2-shp')!.rows.filter((r) => r.activeFrom === '2026-12-03')).toHaveLength(4);
    expect(sections.find((s) => s.id === 'apc')).toBeDefined();
    const stages = fix2.stages!(velho)!;
    expect(stages.find((st) => st.id === 'f2')!.label).toBe('Fase 2 · Instagram, Shopee e TikTok');
    expect(stages.find((st) => st.id === 'f1')).toEqual(velho.stages.find((st) => st.id === 'f1'));
    // quadro novo (já com as seções atuais): nada muda
    expect(fix2.apply(c.sections!, c)).toBe(c.sections);
    expect(fix2.stages!(c)).toBeUndefined();
  });
});

describe('Fase 2: uma caixinha por tarefa, cada uma no seu dia', () => {
  const fix = BOARD_FIXES.find((f) => f.id === 'afiliado-fase-2')!;
  const diario = BOARD_FIXES.find((f) => f.id === 'afiliado-fase-2-diario')!;
  const novo = () => {
    const base = makeBoard('2026-11-19');
    return { ...base, sections: fix.apply(base.sections!, base), stages: fix.stages!(base) };
  };
  const labels = (c: UserChallenge, sectionId: string, date: string) =>
    c.sections!.find((s) => s.id === sectionId)!.rows.filter((r) => rowActiveOn(r, date)).map((r) => r.label);

  it('03/12: 11 vídeos no TikTok, 3 + 6 Reels, 4 na Shopee e 5 Stories, um por caixinha', () => {
    const c = novo();
    const d = '2026-12-03';
    expect(labels(c, 'f2-tt', d).filter((l) => l.startsWith('Vídeo'))).toHaveLength(11);
    expect(labels(c, 'f2-tt', d).filter((l) => l.startsWith('Story'))).toHaveLength(5);
    expect(labels(c, 'f2-ig', d)).toEqual([
      'Reels principal 1', 'Reels principal 2', 'Reels principal 3',
      'Reels de teste 1', 'Reels de teste 2', 'Reels de teste 3', 'Reels de teste 4', 'Reels de teste 5', 'Reels de teste 6',
    ]);
    expect(labels(c, 'f2-shp', d)).toHaveLength(4);
    // no 1º dia ainda não há métrica para ler, veredito nem remix
    expect(labels(c, 'f2-met', d)).toEqual(['Responder comentários e mensagens', 'Registrar no Diário de Resultados (Notion)']);
    expect(labels(c, 'f2-prod', d)).toEqual(['4 produtos novos na carteira (/produzir-shop)', 'Conferir a folha de contato dos 11 vídeos']);
    expect(boardDayProgress(c, d).total).toBe(2 + 9 + 4 + 16 + 2);
  });

  it('a partir de 04/12: 5 produtos × 2 vídeos = 10 no TikTok, 5 + 5 Reels e 5 na Shopee', () => {
    const c = novo();
    const d = '2026-12-04';
    expect(labels(c, 'f2-tt', d).filter((l) => l.startsWith('Vídeo'))).toHaveLength(10);
    expect(labels(c, 'f2-tt', d).filter((l) => l.startsWith('Story'))).toHaveLength(5);
    expect(labels(c, 'f2-ig', d)).toEqual([
      'Reels principal 1', 'Reels principal 2', 'Reels principal 3', 'Reels principal 4', 'Reels principal 5',
      'Reels de teste 1', 'Reels de teste 2', 'Reels de teste 3', 'Reels de teste 4', 'Reels de teste 5',
    ]);
    expect(labels(c, 'f2-shp', d)).toHaveLength(5);
    expect(labels(c, 'f2-prod', d)).toEqual(['5 produtos novos na carteira (/produzir-shop)', 'Conferir a folha de contato dos 10 vídeos']);
    expect(labels(c, 'f2-ig', '2026-12-20')).toHaveLength(10);
    expect(labels(c, 'f2-shp', '2026-12-20')).toHaveLength(5);
  });

  it('a partir de 04/12: métricas de ontem; veredito e remix com a data dos produtos', () => {
    const c = novo();
    expect(labels(c, 'f2-met', '2026-12-04')[0]).toBe('Instagram: views e cliques dos Reels de 03/12');
    expect(labels(c, 'f2-prod', '2026-12-06')[0]).toBe('Veredito dos produtos de 03/12 (/remix-agenda)');
    expect(labels(c, 'f2-prod', '2026-12-08').slice(0, 2)).toEqual([
      'Veredito dos produtos de 05/12 (/remix-agenda)',
      'Remixes dos vencedores de 03/12 (/remix-agenda)',
    ]);
    expect(labels(c, 'f2-tt', '2026-12-28').length).toBeGreaterThan(0);
    expect(labels(c, 'f2-tt', '2026-12-29')).toHaveLength(0);
  });

  it('quadro já salvo com pacotes: vira caixinhas e o que foi marcado hoje passa junto', () => {
    const c = novo();
    const pacote = (id: string, rows: string[]) => c.sections!.map((s) => (s.id === id ? { ...s, rows: rows.map((r) => ({ id: r, label: r })) } : s));
    let sections = pacote('f2-tt', ['n1', 'n2', 'n3', 'n4', 'viral']);
    sections = sections.map((s) => (s.id === 'f2-ig' ? { ...s, rows: ['principal', 'teste', 'stories'].map((r) => ({ id: r, label: r })) } : s));
    sections = sections.map((s) => (s.id === 'f2-shp' ? { ...s, rows: ['v1', 'v2', 'v3'].map((r) => ({ id: r, label: r })) } : s));
    const velho: UserChallenge = {
      ...c,
      sections,
      marks: {
        '2026-12-02': ['f2-reest.analise'],
        '2026-12-03': ['f2-ig.principal', 'f2-ig.stories', 'f2-shp.v2', 'f2-tt.n3', 'f2-tt.viral', 'f2-reest.analise'],
      },
    };
    const novas = diario.apply(velho.sections!, velho);
    const marks = diario.marks!(velho)!;
    const depois = { ...velho, sections: novas, marks };
    expect(marks['2026-12-02']).toEqual(['f2-reest.analise']);
    expect(marks['2026-12-03']).toEqual([
      'f2-ig.d1203-p1', 'f2-ig.d1203-p2', 'f2-ig.d1203-p3',
      'f2-tt.d1203-s1', 'f2-tt.d1203-s2', 'f2-tt.d1203-s3', 'f2-tt.d1203-s4', 'f2-tt.d1203-s5',
      'f2-shp.d1203-v04',
      'f2-tt.d1203-v11',
      'f2-tt.d1203-viral',
      'f2-reest.analise',
    ]);
    expect(boardDayProgress(depois, '2026-12-03').done).toBe(3 + 5 + 1 + 1);
    // rodar de novo não muda nada
    expect(diario.apply(novas, depois)).toBe(novas);
    expect(diario.marks!(depois)).toBeUndefined();
  });
});

describe('Fase 2: formato de 04/12 (5 produtos × 2 vídeos) em quadro já salvo', () => {
  const fix = BOARD_FIXES.find((f) => f.id === 'afiliado-fase-2')!;
  const f5x2 = BOARD_FIXES.find((f) => f.id === 'afiliado-fase-2-5x2')!;
  const atual = () => {
    const base = makeBoard('2026-11-19');
    return { ...base, sections: fix.apply(base.sections!, base), stages: fix.stages!(base) };
  };

  it('troca as caixinhas antigas (17 vídeos, 8 na Shopee) e mantém o que foi marcado e ainda existe', () => {
    const c = atual();
    const shp = c.sections!.find((s) => s.id === 'f2-shp')!;
    const tt = c.sections!.find((s) => s.id === 'f2-tt')!;
    // simula o quadro salvo com o formato anterior: 8 na Shopee em 03/12 e 17 vídeos em 04/12
    const extraShp = ['v05', 'v06', 'v07', 'v08'].map((v) => ({ id: `d1203-${v}`, label: v, activeFrom: '2026-12-03', activeUntil: '2026-12-03' }));
    const extraTt = range17().map((n) => ({ id: `d1204-x${n}`, label: `Vídeo ${n}`, activeFrom: '2026-12-04', activeUntil: '2026-12-04' }));
    const velho: UserChallenge = {
      ...c,
      sections: c.sections!.map((s) => (s.id === 'f2-shp' ? { ...shp, rows: [...shp.rows, ...extraShp] } : s.id === 'f2-tt' ? { ...tt, rows: [...tt.rows, ...extraTt] } : s)),
      stages: c.stages!.map((st) => (st.id === 'f2' ? { ...st, note: 'antiga' } : st)),
      marks: { '2026-12-03': ['f2-shp.d1203-v01', 'f2-shp.d1203-v07', 'f2-tt.d1203-v02', 'vq-x.y'], '2026-12-02': ['f2-reest.analise'] },
    };
    const novas = f5x2.apply(velho.sections!, velho);
    expect(novas.find((s) => s.id === 'f2-shp')!.rows.filter((r) => r.activeFrom === '2026-12-03')).toHaveLength(4);
    expect(novas.find((s) => s.id === 'f2-tt')!.rows.filter((r) => r.activeFrom === '2026-12-04' && r.label.startsWith('Vídeo'))).toHaveLength(10);
    const marks = f5x2.marks!(velho)!;
    expect(marks['2026-12-03']).toEqual(['f2-shp.d1203-v01', 'f2-tt.d1203-v02', 'vq-x.y']);
    expect(marks['2026-12-02']).toEqual(['f2-reest.analise']);
    expect(f5x2.stages!(velho)!.find((st) => st.id === 'f2')!.note).toContain('5 produtos novos por dia');
    // quadro já no formato novo: nada muda
    expect(f5x2.apply(c.sections!, c)).toBe(c.sections);
    expect(f5x2.stages!(c)).toBeUndefined();
    expect(f5x2.marks!({ ...c, marks: { '2026-12-03': ['f2-shp.d1203-v01'] } })).toBeUndefined();
  });
});

const range17 = () => Array.from({ length: 17 }, (_, i) => i + 1);

describe('Perfil viral Só 1% Acerta: 6 quizzes por dia, um por caixinha', () => {
  const fix = BOARD_FIXES.find((f) => f.id === 'afiliado-fase-2')!;
  const viral = BOARD_FIXES.find((f) => f.id === 'afiliado-viral-quiz')!;
  const novo = () => {
    const base = makeBoard('2026-11-19');
    const comF2 = { ...base, sections: fix.apply(base.sections!, base), stages: fix.stages!(base) };
    return { ...comF2, sections: viral.apply(comF2.sections, comF2) };
  };
  const labels = (c: UserChallenge, sectionId: string, date: string) =>
    c.sections!.find((s) => s.id === sectionId)!.rows.filter((r) => rowActiveOn(r, date)).map((r) => r.label);

  it('04/12: criar o perfil, 6 quizzes com horário e a produção de amanhã', () => {
    const c = novo();
    const d = '2026-12-04';
    expect(labels(c, 'vq-setup', d)).toHaveLength(4);
    expect(labels(c, 'vq-post', d).filter((l) => l.startsWith('Quiz'))).toEqual([
      'Quiz 1 · 07:30 (/postar-viral)', 'Quiz 2 · 10:30 (/postar-viral)', 'Quiz 3 · 12:30 (/postar-viral)',
      'Quiz 4 · 15:30 (/postar-viral)', 'Quiz 5 · 18:30 (/postar-viral)', 'Quiz 6 · 21:00 (/postar-viral)',
    ]);
    expect(labels(c, 'vq-prod', d)).toEqual(['6 quizzes de 05/12 (/produzir-viral)', 'Conferir a folha de contato e as páginas no Notion']);
  });

  it('depois: métricas de ontem; o perfil só se cria uma vez; acaba em 28/12', () => {
    const c = novo();
    expect(labels(c, 'vq-setup', '2026-12-05')).toHaveLength(0);
    expect(labels(c, 'vq-prod', '2026-12-05')[0]).toBe('Views e seguidores dos quizzes de 04/12');
    expect(labels(c, 'vq-post', '2026-12-03')).toHaveLength(0);
    expect(labels(c, 'vq-post', '2026-12-28').filter((l) => l.startsWith('Quiz'))).toHaveLength(6);
    expect(labels(c, 'vq-prod', '2026-12-28')).toEqual(['Views e seguidores dos quizzes de 27/12']);
    expect(labels(c, 'vq-post', '2026-12-29')).toHaveLength(0);
  });

  it('não duplica e as outras seções ficam como estavam', () => {
    const c = novo();
    expect(viral.apply(c.sections!, c)).toBe(c.sections);
    expect(c.sections!.find((s) => s.id === 'f2-tt')).toBeDefined();
    expect(c.sections!.filter((s) => s.id.startsWith('vq-')).map((s) => s.id)).toEqual(['vq-setup', 'vq-post', 'vq-prod']);
  });
});
