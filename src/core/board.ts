import { BoardMilestone, BoardRow, BoardSection, BoardStage, UserChallenge } from './types';
import { PillarId } from '../theme/types';
import { addDaysToDateString, daysBetween, isValidDateString, parseDate } from './dateUtils';

/**
 * QUADRO DE OPERAÇÃO
 * ─────────────────────────────────────────────────────────────
 * Formato de desafio pensado para rotinas com muitas tarefas por dia.
 * Em vez de um cartão por hábito, o quadro tem seções compactas:
 *  - lista: uma tarefa por linha;
 *  - tabela: linhas × colunas (ex.: vídeo × rede social).
 *
 * Tudo aqui é função pura: o progresso, a sequência e as recompensas
 * desejadas para o dia são sempre recalculados a partir das marcações.
 */

export const DEFAULT_DAILY_GOAL_PCT = 80;

/** Recompensas do quadro (por célula, por seção completa e pelo dia cumprido). */
export const BOARD_CELL_XP = 5;
export const BOARD_CELL_RYO = 3;
export const BOARD_SECTION_XP = 25;
export const BOARD_SECTION_RYO = 15;
export const BOARD_DAY_XP = 60;
export const BOARD_DAY_RYO = 40;

export const isBoard = (c?: Pick<UserChallenge, 'format'> | null): boolean => c?.format === 'board';

export const boardEndDate = (c: Pick<UserChallenge, 'startDate' | 'targetDays'>): string =>
  addDaysToDateString(c.startDate, Math.max(1, c.targetDays) - 1);

export const goalPctOf = (c: Pick<UserChallenge, 'dailyGoalPct'>): number => {
  const pct = Math.round(Number(c.dailyGoalPct));
  return pct >= 1 && pct <= 100 ? pct : DEFAULT_DAILY_GOAL_PCT;
};

export function cellKey(sectionId: string, rowId: string, colId?: string): string {
  return colId ? `${sectionId}.${rowId}.${colId}` : `${sectionId}.${rowId}`;
}

const inPeriod = (p: { activeFrom?: string; activeUntil?: string }, date: string) =>
  (!p.activeFrom || date >= p.activeFrom) && (!p.activeUntil || date <= p.activeUntil);

export function rowActiveOn(row: BoardRow, date: string): boolean {
  if (!inPeriod(row, date)) return false;
  if (!row.weekdays || row.weekdays.length === 0 || row.weekdays.length >= 7) return true;
  return row.weekdays.includes(parseDate(date).getDay());
}

/** A seção vale nesta data (respeita o período da fase a que ela pertence). */
export const sectionActiveOn = (section: BoardSection, date: string): boolean => inPeriod(section, date);

/** Seção que já terminou antes de `date` (fica só no histórico). */
export const sectionEnded = (section: BoardSection, date: string): boolean => Boolean(section.activeUntil && section.activeUntil < date);

export interface BoardCell {
  key: string;
  sectionId: string;
  rowId: string;
  colId?: string;
  optional: boolean;
}

/** Células que existem em uma seção em uma data (respeitando os dias da semana de cada linha). */
export function sectionCells(section: BoardSection, date: string): BoardCell[] {
  const out: BoardCell[] = [];
  if (!sectionActiveOn(section, date)) return out;
  section.rows.forEach((row) => {
    if (!rowActiveOn(row, date)) return;
    if (section.kind === 'matrix') {
      (section.columns || []).forEach((col) =>
        out.push({ key: cellKey(section.id, row.id, col.id), sectionId: section.id, rowId: row.id, colId: col.id, optional: Boolean(row.optional) })
      );
    } else {
      out.push({ key: cellKey(section.id, row.id), sectionId: section.id, rowId: row.id, optional: Boolean(row.optional) });
    }
  });
  return out;
}

export function boardCells(c: Pick<UserChallenge, 'sections'>, date: string): BoardCell[] {
  return (c.sections || []).flatMap((s) => sectionCells(s, date));
}

export function marksOn(c: Pick<UserChallenge, 'marks'>, date: string): Set<string> {
  return new Set(c.marks?.[date] || []);
}

export interface SectionProgress {
  done: number;
  total: number;
  /** Todas as células obrigatórias (ou todas, se a seção só tiver opcionais) estão marcadas. */
  complete: boolean;
}

export function sectionProgress(section: BoardSection, marks: Set<string>, date: string): SectionProgress {
  const cells = sectionCells(section, date);
  const required = cells.filter((c) => !c.optional);
  const basis = required.length > 0 ? required : cells;
  return {
    done: cells.filter((c) => marks.has(c.key)).length,
    total: cells.length,
    complete: basis.length > 0 && basis.every((c) => marks.has(c.key)),
  };
}

export interface BoardDayProgress {
  /** Obrigatórias marcadas / obrigatórias do dia. */
  done: number;
  total: number;
  optionalDone: number;
  optionalTotal: number;
  /** % das obrigatórias (0 a 100). */
  pct: number;
  /** Quantas obrigatórias faltam para bater a meta. */
  remainingToGoal: number;
  completed: boolean;
}

export function boardDayProgress(c: Pick<UserChallenge, 'sections' | 'marks' | 'dailyGoalPct'>, date: string): BoardDayProgress {
  const cells = boardCells(c, date);
  const marks = marksOn(c, date);
  const required = cells.filter((x) => !x.optional);
  const optional = cells.filter((x) => x.optional);
  const done = required.filter((x) => marks.has(x.key)).length;
  const total = required.length;
  const needed = Math.ceil((total * goalPctOf(c)) / 100);
  return {
    done,
    total,
    optionalDone: optional.filter((x) => marks.has(x.key)).length,
    optionalTotal: optional.length,
    pct: total > 0 ? Math.round((done / total) * 100) : 0,
    remainingToGoal: Math.max(0, needed - done),
    completed: total > 0 && done >= needed,
  };
}

export type BoardPhase = 'Despertar' | 'Forja' | 'Mestria';

export interface BoardStats {
  /** Dia corrente do desafio (0 = ainda não começou). */
  dayNumber: number;
  targetDays: number;
  phase: BoardPhase;
  /** % do desafio percorrido (por dias). */
  timePct: number;
  daysCompleted: number;
  /** Dias já encerrados que não bateram a meta. */
  daysMissed: number;
  streak: number;
  bestStreak: number;
  /** Média do % obrigatório nos dias já vividos (hoje incluso). */
  adherence: number;
  remaining: number;
  today: BoardDayProgress;
  nextMilestone?: BoardMilestone & { inDays: number };
}

export function boardPhase(dayNumber: number, targetDays: number): BoardPhase {
  const third = Math.max(1, Math.ceil(targetDays / 3));
  if (dayNumber <= third) return 'Despertar';
  if (dayNumber <= third * 2) return 'Forja';
  return 'Mestria';
}

export function boardStats(c: UserChallenge, today: string): BoardStats {
  const end = boardEndDate(c);
  const elapsedRaw = daysBetween(c.startDate, today) + 1;
  const dayNumber = Math.max(0, Math.min(c.targetDays, elapsedRaw));
  const lastLived = today > end ? end : today;

  let daysCompleted = 0;
  let daysMissed = 0;
  let run = 0;
  let bestStreak = 0;
  let pctSum = 0;
  let livedDays = 0;
  const days = dayNumber > 0 ? Array.from({ length: daysBetween(c.startDate, lastLived) + 1 }, (_, i) => addDaysToDateString(c.startDate, i)) : [];

  days.forEach((date) => {
    const p = boardDayProgress(c, date);
    livedDays++;
    pctSum += p.pct;
    if (p.completed) {
      daysCompleted++;
      run++;
      bestStreak = Math.max(bestStreak, run);
    } else if (date < today) {
      daysMissed++;
      run = 0;
    }
    // Hoje ainda em andamento: não quebra a sequência
  });

  const nextMilestone = (c.milestones || [])
    .filter((m) => isValidDateString(m.date) && m.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];

  return {
    dayNumber,
    targetDays: c.targetDays,
    phase: boardPhase(Math.max(1, dayNumber), c.targetDays),
    timePct: Math.min(100, Math.round((dayNumber / Math.max(1, c.targetDays)) * 100)),
    daysCompleted,
    daysMissed,
    streak: run,
    bestStreak,
    adherence: livedDays > 0 ? Math.round(pctSum / livedDays) : 0,
    remaining: Math.max(0, c.targetDays - dayNumber),
    today: boardDayProgress(c, today),
    nextMilestone: nextMilestone ? { ...nextMilestone, inDays: daysBetween(today, nextMilestone.date) } : undefined,
  };
}

// ─────────────────────────────────────────────────────────────
// Fases do quadro
// ─────────────────────────────────────────────────────────────

/** Fase em que uma data cai (a última que começa até ela). */
export function stageOn(c: Pick<UserChallenge, 'stages'>, date: string): BoardStage | undefined {
  return (c.stages || [])
    .filter((s) => s.from <= date && (!s.until || date <= s.until))
    .sort((a, b) => b.from.localeCompare(a.from))[0];
}

export type StageStatus = 'done' | 'current' | 'upcoming';

export interface StageStats {
  stage: BoardStage;
  status: StageStatus;
  from: string;
  until: string;
  /** Dias da fase já vividos (até hoje). */
  days: number;
  /** Duração total da fase. */
  totalDays: number;
  daysCompleted: number;
  /** Dias encerrados que não bateram a meta. */
  daysMissed: number;
  /** Média do % obrigatório nos dias vividos da fase. */
  adherence: number;
  /** Tarefas marcadas na fase (obrigatórias + extras). */
  tasksDone: number;
}

/** Números de cada fase, calculados das marcações como o resto do quadro. */
export function stageStats(c: UserChallenge, today: string): StageStats[] {
  const end = boardEndDate(c);
  return (c.stages || []).map((stage) => {
    const from = stage.from < c.startDate ? c.startDate : stage.from;
    const until = stage.until && stage.until < end ? stage.until : end;
    const lastLived = today < until ? today : until;
    const status: StageStatus = today > until ? 'done' : today >= from ? 'current' : 'upcoming';
    const lived = lastLived >= from ? daysBetween(from, lastLived) + 1 : 0;
    let daysCompleted = 0;
    let daysMissed = 0;
    let pctSum = 0;
    let tasksDone = 0;
    for (let i = 0; i < lived; i++) {
      const date = addDaysToDateString(from, i);
      const p = boardDayProgress(c, date);
      pctSum += p.pct;
      tasksDone += p.done + p.optionalDone;
      if (p.completed) daysCompleted++;
      else if (date < today) daysMissed++;
    }
    return {
      stage,
      status,
      from,
      until,
      days: lived,
      totalDays: daysBetween(from, until) + 1,
      daysCompleted,
      daysMissed,
      adherence: lived > 0 ? Math.round(pctSum / lived) : 0,
      tasksDone,
    };
  });
}

// ─────────────────────────────────────────────────────────────
// Recompensas: o conjunto de lançamentos que o dia "merece"
// ─────────────────────────────────────────────────────────────

export const boardGrantPrefix = (challengeId: string, date: string) => `board:${challengeId}:${date}:`;

export interface DesiredBoardGrant {
  key: string;
  label: string;
  xp: number;
  ryo: number;
  pillarId: PillarId;
  kind: 'cell' | 'section' | 'day';
  dealDamage: boolean;
}

/** Lançamentos que deveriam existir para o quadro em uma data, dadas as marcações atuais. */
export function desiredBoardGrants(c: UserChallenge, date: string): DesiredBoardGrant[] {
  const prefix = boardGrantPrefix(c.id, date);
  const marks = marksOn(c, date);
  const out: DesiredBoardGrant[] = [];

  (c.sections || []).forEach((section) => {
    const pillarId = section.pillarId || 'genjutsu';
    const rowLabel = new Map(section.rows.map((r) => [r.id, r.label]));
    const colLabel = new Map((section.columns || []).map((col) => [col.id, col.label]));
    sectionCells(section, date).forEach((cell) => {
      if (!marks.has(cell.key)) return;
      const label = cell.colId
        ? `${rowLabel.get(cell.rowId)} · ${colLabel.get(cell.colId)}`
        : rowLabel.get(cell.rowId) || section.title;
      out.push({ key: `${prefix}c:${cell.key}`, label, xp: BOARD_CELL_XP, ryo: BOARD_CELL_RYO, pillarId, kind: 'cell', dealDamage: false });
    });
    if (sectionProgress(section, marks, date).complete) {
      out.push({
        key: `${prefix}s:${section.id}`,
        label: `Seção completa: ${section.title}`,
        xp: BOARD_SECTION_XP,
        ryo: BOARD_SECTION_RYO,
        pillarId,
        kind: 'section',
        dealDamage: true,
      });
    }
  });

  if (boardDayProgress(c, date).completed) {
    out.push({
      key: `${prefix}day`,
      label: `Dia cumprido: ${c.title}`,
      xp: BOARD_DAY_XP,
      ryo: BOARD_DAY_RYO,
      pillarId: 'chakra',
      kind: 'day',
      dealDamage: true,
    });
  }
  return out;
}

// ─────────────────────────────────────────────────────────────
// Edição
// ─────────────────────────────────────────────────────────────

export const newBoardId = (prefix = 'b') => `${prefix}${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 6)}`;

/** Limpa uma estrutura vinda do editor: tira linhas/colunas sem nome e seções vazias de título. */
export function sanitizeSections(sections: BoardSection[]): BoardSection[] {
  return sections
    .filter((s) => s.title.trim())
    .map((s) => ({
      ...s,
      title: s.title.trim(),
      rows: s.rows
        .filter((r) => r.label.trim())
        .map((r) => {
          const weekdays = Array.from(new Set((r.weekdays || []).filter((d) => d >= 0 && d <= 6))).sort();
          const row: BoardRow = { id: r.id, label: r.label.trim() };
          if (r.optional) row.optional = true;
          if (weekdays.length > 0 && weekdays.length < 7) row.weekdays = weekdays;
          if (r.activeFrom && isValidDateString(r.activeFrom)) row.activeFrom = r.activeFrom;
          if (r.activeUntil && isValidDateString(r.activeUntil)) row.activeUntil = r.activeUntil;
          return row;
        }),
      columns: s.kind === 'matrix' ? (s.columns || []).filter((col) => col.label.trim()).map((col) => ({ ...col, label: col.label.trim() })) : undefined,
    }));
}

// ─────────────────────────────────────────────────────────────
// Modelos
// ─────────────────────────────────────────────────────────────

export interface BoardTemplate {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  icon: string;
  targetDays: number;
  dailyGoalPct: number;
  sections: BoardSection[];
  milestones: Omit<BoardMilestone, 'id'>[];
  /** Fases (quadro importado). */
  stages?: BoardStage[];
}

const NETWORKS = [
  { id: 'rev', label: 'Revisar' },
  { id: 'tt', label: 'TikTok' },
  { id: 'ig', label: 'Insta' },
  { id: 'yt', label: 'YouTube' },
  { id: 'pin', label: 'Pinterest' },
];

const brandMatrix = (id: string, title: string, code: string, color: string, skip: string[] = []): BoardSection => ({
  id,
  title,
  kind: 'matrix',
  pillarId: 'genjutsu',
  color,
  rows: [1, 2, 3].map((n) => ({ id: `v${n}`, label: `${code} 0${n}` })),
  columns: NETWORKS.filter((n) => !skip.includes(n.id)).map((n) => ({ ...n })),
});

// ── Fase 2 da Operação Afiliado (decidida em 02/12/2026) ──
const F1_END = '2026-12-01';
const RESTRUCTURE_DAY = '2026-12-02';
const F2_START = '2026-12-03';

// ── Tarefas do dia da Fase 2 (refeitas em 03/12/2026): uma caixinha por tarefa, cada uma no seu dia ──
// As quantidades seguem a pauta da /produzir-shop. 03/12 (1º dia): 4 produtos, 11 vídeos no TikTok,
// 3 + 6 Reels e 4 no Shopee Vídeos. A partir de 04/12 (formato simplificado pelo dono): 4 produtos
// novos por dia com 2 vídeos cada = 8 Reels no Instagram (sem separar principal e teste), os mesmos 8
// no TikTok (só extensão do Instagram, sem Stories) e 4 no Shopee Vídeos (1 de cada produto novo).
// Veredito no 4º dia do produto e remixes 5 dias depois do original.
const F2_END = '2026-12-28';
export const F2_FORMAT_DAY = '2026-12-04';
export const F2_TT_VIDEOS = { dia1: 11, depois: 8 };
export const F2_INSTA = { principais: 3, testes: 6 };
export const F2_INSTA_REELS = 8;
export const F2_SHOPEE = { dia1: 4, depois: 4 };
export const F2_PRODUTOS = { dia1: 4, depois: 4 };
export const F2_STORIES = 5; // só em 03/12
const F2_NOTE =
  'TikTok Shop recusado em 02/12. A partir de 04/12: 4 produtos novos por dia com 2 vídeos cada. Instagram é a rede principal (8 Reels por dia), o TikTok do Achei pra Mim recebe os mesmos 8 vídeos e o Shopee Vídeos recebe 1 vídeo de cada produto novo (4). Vencedores ganham remixes se sobrar vaga.';
/** Seções da Fase 2 que mudaram com o formato de 04/12/2026. */
const F2_FORMAT_SECTIONS = ['f2-prod', 'f2-ig', 'f2-shp', 'f2-tt'];
/** Títulos das seções da Fase 2 desde 04/12/2026. */
const F2_TITLES: Record<string, string> = { 'f2-ig': 'Instagram · Achei pra Mim (principal)', 'f2-tt': 'TikTok · Achei pra Mim (mesmos vídeos)' };

const two = (n: number) => String(n).padStart(2, '0');
const ddmm = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
/** Prefixo das linhas de um dia: '2026-12-03' → 'd1203'. */
export const f2DayPrefix = (date: string) => `d${date.slice(5, 7)}${date.slice(8, 10)}`;
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** Vídeos novos do dia (todos vão para o TikTok). */
export const f2TikTokCount = (date: string) => (date < F2_FORMAT_DAY ? F2_TT_VIDEOS.dia1 : F2_TT_VIDEOS.depois);
const f2ShopeeCount = (date: string) => (date < F2_FORMAT_DAY ? F2_SHOPEE.dia1 : F2_SHOPEE.depois);
const f2ProductCount = (date: string) => (date < F2_FORMAT_DAY ? F2_PRODUTOS.dia1 : F2_PRODUTOS.depois);

/** Tarefas de uma seção da Fase 2 em um dia (ids ainda sem a data). */
function f2DayTasks(sectionId: string, date: string): BoardRow[] {
  const i = daysBetween(F2_START, date);
  const videos = f2TikTokCount(date);
  switch (sectionId) {
    case 'f2-prod':
      return [
        ...(i >= 3 ? [{ id: 'ver', label: `Veredito dos produtos de ${ddmm(addDaysToDateString(date, -3))} (/remix-agenda)` }] : []),
        ...(i >= 5 ? [{ id: 'rmx', label: `Remixes dos vencedores de ${ddmm(addDaysToDateString(date, -5))} (/remix-agenda)` }] : []),
        { id: 'cur', label: `${f2ProductCount(date)} produtos novos na carteira (/produzir-shop)` },
        { id: 'folha', label: `Conferir a folha de contato dos ${videos} vídeos` },
      ];
    case 'f2-ig':
      if (date >= F2_FORMAT_DAY) return range(F2_INSTA_REELS).map((n) => ({ id: `r${two(n)}`, label: `Reels ${two(n)}` }));
      return [
        ...range(F2_INSTA.principais).map((n) => ({ id: `p${n}`, label: `Reels principal ${n}` })),
        ...range(F2_INSTA.testes).map((n) => ({ id: `t${n}`, label: `Reels de teste ${n}` })),
      ];
    case 'f2-shp':
      return range(f2ShopeeCount(date)).map((n) => ({ id: `v${two(n)}`, label: `Vídeo ${two(n)}` }));
    case 'f2-tt':
      if (date >= F2_FORMAT_DAY) return range(videos).map((n) => ({ id: `v${two(n)}`, label: `Vídeo ${two(n)}` }));
      return [
        ...range(videos).map((n) => ({ id: `v${two(n)}`, label: `Vídeo ${two(n)}` })),
        ...range(F2_STORIES).map((n) => ({ id: `s${n}`, label: `Story ${n} (top views das últimas 48 h)` })),
        { id: 'viral', label: 'Tentativa de viral (sua, fora da meta)', optional: true },
      ];
    case 'f2-met': {
      const ontem = ddmm(addDaysToDateString(date, -1));
      return [
        ...(i >= 1
          ? [
              { id: 'ig', label: `Instagram: views e cliques dos Reels de ${ontem}` },
              { id: 'shp', label: `Shopee: conversões de ${ontem} por produto` },
              { id: 'tt', label: `TikTok: views dos vídeos de ${ontem} e seguidores` },
            ]
          : []),
        { id: 'resp', label: 'Responder comentários e mensagens' },
        { id: 'diario', label: 'Registrar no Diário de Resultados (Notion)' },
        ...(parseDate(date).getDay() === 0 ? [{ id: 'semana', label: 'Revisão da semana: carteira, vencedores e ganchos' }] : []),
      ];
    }
    default:
      return [];
  }
}

/** Linhas de uma seção da Fase 2, de 03/12 a 28/12, cada uma valendo só no seu dia. */
function phase2DailyRows(sectionId: string): BoardRow[] {
  const total = daysBetween(F2_START, F2_END) + 1;
  return range(total)
    .map((n) => addDaysToDateString(F2_START, n - 1))
    .flatMap((date) => f2DayTasks(sectionId, date).map((r) => ({ ...r, id: `${f2DayPrefix(date)}-${r.id}`, activeFrom: date, activeUntil: date })));
}

/** Caixinha de pacote do quadro anterior → caixinhas do dia (para não perder o que já foi marcado). */
function f2PackToDaily(key: string, date: string): string[] {
  const [sectionId, rowId] = key.split('.');
  const p = f2DayPrefix(date);
  const seq = (prefix: string, from: number, to: number, pad = true) =>
    range(to - from + 1).map((k) => `${prefix}${pad ? two(from + k - 1) : from + k - 1}`);
  const map: Record<string, Record<string, string[]>> = {
    'f2-prod': { curadoria: ['cur'], folha: ['folha'], veredito: ['ver'], remix: ['rmx'] },
    'f2-ig': { principal: seq('p', 1, F2_INSTA.principais, false), teste: seq('t', 1, F2_INSTA.testes, false) },
    'f2-shp': { v1: seq('v', 1, 3), v2: seq('v', 4, 6), v3: seq('v', 7, 8) },
    'f2-tt': { n1: seq('v', 1, 5), n2: seq('v', 6, 10), n3: seq('v', 11, 15), n4: seq('v', 16, 19), viral: ['viral'] },
    'f2-met': { ig: ['ig'], shp: ['shp'], tt: ['tt'], resp: ['resp'], diario: ['diario'], semana: ['semana'] },
  };
  // os Stories saíram do Instagram e foram para o TikTok (como no guia do dia)
  if (sectionId === 'f2-ig' && rowId === 'stories') return seq(`f2-tt.${p}-s`, 1, F2_STORIES, false);
  return (map[sectionId]?.[rowId] || []).map((id) => `${sectionId}.${p}-${id}`);
}

const PHASE2_SECTIONS: BoardSection[] = [
  {
    id: 'f2-reest',
    title: 'Reestruturação',
    kind: 'list',
    pillarId: 'ninjutsu',
    color: '#8B7CF6',
    activeFrom: RESTRUCTURE_DAY,
    activeUntil: RESTRUCTURE_DAY,
    rows: [
      { id: 'analise', label: 'Analisar a 1ª semana, as métricas e os estudos do NotebookLM' },
      { id: 'redes', label: 'Fechar as 3 redes: TikTok Shop, Instagram × Shopee e Shopee Vídeos' },
      { id: 'curadoria', label: 'Fechar a curadoria (4 tipos) e o ciclo de até 5 vídeos por produto' },
      { id: 'quadro', label: 'Montar a Fase 2 no Making Legends' },
      { id: 'tiktok', label: 'TikTok: deixar os vídeos privados e trocar nome, foto e bio' },
      { id: 'insta', label: 'Instagram: arquivar os posts e trocar nome, foto e bio' },
      { id: 'skills', label: 'Criar as skills de produção e de remix e agenda' },
    ],
  },
  { id: 'f2-prod', title: 'Produção com o Claude', kind: 'list', pillarId: 'ninjutsu', color: '#8B7CF6', activeFrom: F2_START, rows: phase2DailyRows('f2-prod') },
  { id: 'f2-ig', title: F2_TITLES['f2-ig'], kind: 'list', pillarId: 'genjutsu', color: '#C13584', activeFrom: F2_START, rows: phase2DailyRows('f2-ig') },
  { id: 'f2-shp', title: 'Shopee Vídeos', kind: 'list', pillarId: 'genjutsu', color: '#EE4D2D', activeFrom: F2_START, rows: phase2DailyRows('f2-shp') },
  { id: 'f2-tt', title: F2_TITLES['f2-tt'], kind: 'list', pillarId: 'genjutsu', color: '#FE2C55', activeFrom: F2_START, rows: phase2DailyRows('f2-tt') },
  { id: 'f2-met', title: 'Métricas e decisões', kind: 'list', pillarId: 'ninjutsu', activeFrom: F2_START, rows: phase2DailyRows('f2-met') },
];

// ── Perfil viral "Só 1% Acerta" no TikTok (03/12/2026) ──
// Quiz feito 100% por script (/produzir-viral) e postado pela /postar-viral. Desde 04/12/2026 (dono):
// só as 6 postagens do dia, uma caixinha cada, sem horário fixo, sem comentário fixado e sem tarefas
// de produção no quadro.
export const VQ_START = '2026-12-04';
export const VQ_POR_DIA = 6;

function vqDayTasks(sectionId: string): BoardRow[] {
  switch (sectionId) {
    case 'vq-post':
      return range(VQ_POR_DIA).map((k) => ({ id: `q${k}`, label: `Quiz ${k} (/postar-viral)` }));
    default:
      return [];
  }
}

function vqDailyRows(sectionId: string): BoardRow[] {
  return range(daysBetween(VQ_START, F2_END) + 1)
    .map((n) => addDaysToDateString(VQ_START, n - 1))
    .flatMap((date) => vqDayTasks(sectionId).map((r) => ({ ...r, id: `${f2DayPrefix(date)}-${r.id}`, activeFrom: date, activeUntil: date })));
}

const VIRAL_SECTIONS: BoardSection[] = [
  {
    id: 'vq-setup',
    title: 'Só 1% Acerta · criar o perfil',
    kind: 'list',
    pillarId: 'ninjutsu',
    color: '#7B2FF7',
    activeFrom: VQ_START,
    activeUntil: VQ_START,
    rows: [
      { id: 'conta', label: 'Criar a conta Só 1% Acerta no TikTok (no seu nome)', activeFrom: VQ_START, activeUntil: VQ_START },
      { id: 'perfil', label: 'Foto (perfil.png), nome e bio', activeFrom: VQ_START, activeUntil: VQ_START },
      { id: 'chrome', label: 'Perfil do Chrome só da conta + @ no Viral/config.json', activeFrom: VQ_START, activeUntil: VQ_START },
      { id: 'aquecer', label: 'Usar a conta 10 min: seguir e curtir perfis de quiz', activeFrom: VQ_START, activeUntil: VQ_START },
    ],
  },
  { id: 'vq-post', title: 'TikTok · Só 1% Acerta', kind: 'list', pillarId: 'genjutsu', color: '#FFD400', activeFrom: VQ_START, rows: vqDailyRows('vq-post') },
];

const phase2Stages = (startDate: string): BoardStage[] => [
  {
    id: 'f1',
    label: 'Fase 1 · Acheis',
    from: startDate,
    until: F1_END,
    note: '3 marcas (Casa, pra Mim e Setup) com 9 vídeos por dia em TikTok, Instagram, YouTube e Pinterest, 3 sites próprios, ofertas relâmpago e as primeiras vendas.',
  },
  {
    id: 'reest',
    label: 'Reestruturação',
    from: RESTRUCTURE_DAY,
    until: RESTRUCTURE_DAY,
    note: 'Análise da 1ª semana e virada para o Instagram × Shopee e o Shopee Vídeos (o TikTok Shop foi recusado).',
  },
  {
    id: 'f2',
    label: 'Fase 2 · Instagram, Shopee e TikTok',
    from: F2_START,
    note: F2_NOTE,
  },
];

/** Ajustes pontuais em quadros já criados (aplicados uma vez por quadro, marcados em `boardFixes`). */
export const BOARD_FIXES: {
  id: string;
  category: string;
  apply: (sections: BoardSection[], challenge: UserChallenge) => BoardSection[];
  /** Fases que o ajuste define (opcional). */
  stages?: (challenge: UserChallenge) => BoardStage[] | undefined;
  /** Marcações convertidas pelo ajuste (opcional; recebe o quadro como estava antes dos ajustes). */
  marks?: (challenge: UserChallenge) => Record<string, string[]> | undefined;
}[] = [
  {
    // 19/11/2026: o Achei pro Setup não posta no Pinterest
    id: 'afiliado-aps-sem-pinterest',
    category: 'Operação Afiliado',
    apply: (sections) =>
      sections.map((s) =>
        s.id === 'aps' && s.kind === 'matrix' ? { ...s, columns: (s.columns || []).filter((c) => c.id !== 'pin') } : s
      ),
  },
  {
    // 02/12/2026: Fase 1 encerrada em 01/12, reestruturação hoje e Fase 2 a partir de 03/12.
    // As seções da Fase 1 ganham fim em 01/12 (o histórico fica intacto); as novas começam depois.
    id: 'afiliado-fase-2',
    category: 'Operação Afiliado',
    apply: (sections, c) => {
      if (!spansPhase2(c) || sections.some((s) => s.id.startsWith('f2-'))) return sections;
      const ended = sections.map((s) => (s.activeUntil && s.activeUntil <= F1_END ? s : { ...s, activeUntil: F1_END }));
      return [...ended, ...JSON.parse(JSON.stringify(PHASE2_SECTIONS))];
    },
    stages: (c) => (spansPhase2(c) && !(c.stages || []).length ? phase2Stages(c.startDate) : undefined),
  },
  {
    // 02/12/2026 (noite): TikTok Shop recusado. Instagram × Shopee vira a rede principal, Shopee Vídeos
    // sobe para 8 e o TikTok passa para o Achei pra Mim sem link. A Fase 2 ainda não tinha começado,
    // então as seções dela são trocadas inteiras (a Reestruturação de 02/12 fica como estava).
    id: 'afiliado-fase-2-insta',
    category: 'Operação Afiliado',
    apply: (sections) => {
      const velha = sections.find((s) => s.id === 'f2-tt');
      if (!velha || velha.title !== 'TikTok Shop') return sections;
      const trocar = new Set(PHASE2_SECTIONS.map((s) => s.id).filter((id) => id !== 'f2-reest' && id !== 'f2-prod'));
      const pos = sections.findIndex((s) => trocar.has(s.id));
      const resto = sections.filter((s) => !trocar.has(s.id));
      const novas: BoardSection[] = JSON.parse(JSON.stringify(PHASE2_SECTIONS.filter((s) => trocar.has(s.id))));
      resto.splice(pos, 0, ...novas);
      return resto;
    },
    stages: (c) => {
      const novas = new Map(phase2Stages(c.startDate).map((st) => [st.id, st]));
      const f2 = (c.stages || []).find((st) => st.id === 'f2');
      if (!f2 || f2.label === novas.get('f2')!.label) return undefined;
      return (c.stages || []).map((st) => (novas.has(st.id) && st.id !== 'f1' ? { ...st, label: novas.get(st.id)!.label, note: novas.get(st.id)!.note } : st));
    },
  },
  {
    // 03/12/2026: a Fase 2 volta ao jeito da Fase 1. Uma caixinha por tarefa (3 Reels = 3 caixinhas)
    // e só o que é do dia, cada tarefa com a sua data. O que já foi marcado nos pacotes passa para
    // as caixinhas novas do mesmo dia.
    id: 'afiliado-fase-2-diario',
    category: 'Operação Afiliado',
    apply: (sections) => {
      if (!hasPackRows(sections)) return sections;
      const novas = new Map(PHASE2_SECTIONS.map((s) => [s.id, s]));
      return sections.map((s) =>
        s.id !== 'f2-reest' && novas.has(s.id) ? { ...s, rows: JSON.parse(JSON.stringify(novas.get(s.id)!.rows)) } : s
      );
    },
    marks: (c) => {
      if (!hasPackRows(c.sections || [])) return undefined;
      const out: Record<string, string[]> = {};
      Object.entries(c.marks || {}).forEach(([date, keys]) => {
        if (date < F2_START) {
          out[date] = keys;
          return;
        }
        const existem = new Set(PHASE2_SECTIONS.flatMap((sec) => sectionCells(sec, date)).map((cell) => cell.key));
        const next = keys.flatMap((k) =>
          k.startsWith('f2-') && !k.startsWith('f2-reest.') ? f2PackToDaily(k, date).filter((nk) => existem.has(nk)) : [k]
        );
        out[date] = Array.from(new Set(next));
      });
      return out;
    },
  },
  {
    // 03/12/2026 (noite): perfil viral de quiz "Só 1% Acerta" no TikTok, 6 vídeos por dia, cada um
    // na sua caixinha e no seu dia, de 04/12 até o fim da Fase 2.
    id: 'afiliado-viral-quiz',
    category: 'Operação Afiliado',
    apply: (sections, c) => {
      if (boardEndDate(c) < VQ_START || sections.some((s) => s.id.startsWith('vq-'))) return sections;
      return [...sections, ...JSON.parse(JSON.stringify(VIRAL_SECTIONS))];
    },
  },
  {
    // 03/12/2026 (noite): formato do dono a partir de 04/12. 5 produtos novos por dia com 2 vídeos cada:
    // 5 no Shopee Vídeos, 10 no Instagram (5 principais + 5 testes) e 10 no TikTok. O dia 03/12 fica com
    // 4 no Shopee Vídeos (sem a reserva da Fase 1). O que já foi marcado e ainda existe fica marcado.
    id: 'afiliado-fase-2-5x2',
    category: 'Operação Afiliado',
    apply: (sections) => {
      if (hasPackRows(sections)) return sections;
      const novas = new Map(PHASE2_SECTIONS.map((s) => [s.id, s]));
      let mudou = false;
      const out = sections.map((s) => {
        if (!F2_FORMAT_SECTIONS.includes(s.id) || !novas.has(s.id)) return s;
        const rows: BoardRow[] = JSON.parse(JSON.stringify(novas.get(s.id)!.rows));
        if (JSON.stringify(rows) === JSON.stringify(s.rows)) return s;
        mudou = true;
        return { ...s, rows };
      });
      return mudou ? out : sections;
    },
    stages: (c) => {
      const f2 = (c.stages || []).find((st) => st.id === 'f2');
      if (!f2 || f2.note === F2_NOTE) return undefined;
      return (c.stages || []).map((st) => (st.id === 'f2' ? { ...st, note: F2_NOTE } : st));
    },
    marks: (c) => {
      let mudou = false;
      const out: Record<string, string[]> = {};
      Object.entries(c.marks || {}).forEach(([date, keys]) => {
        if (date < F2_START) {
          out[date] = keys;
          return;
        }
        const existem = new Set(PHASE2_SECTIONS.flatMap((sec) => sectionCells(sec, date)).map((cell) => cell.key));
        const next = keys.filter((k) => !F2_FORMAT_SECTIONS.some((id) => k.startsWith(id + '.')) || existem.has(k));
        if (next.length !== keys.length) mudou = true;
        out[date] = next;
      });
      return mudou ? out : undefined;
    },
  },
  {
    // 04/12/2026: o dono simplificou tudo. Achei pra Mim: 4 produtos × 2 vídeos = 8 Reels no Instagram
    // (sem principal/teste), os mesmos 8 no TikTok (sem Stories) e 4 no Shopee Vídeos. Só 1% Acerta: só as
    // 6 postagens (sem horário, sem comentário fixado, sem a seção de produção). O que já foi marcado passa
    // junto (Reels principal/teste de hoje viram Reels 01–08).
    id: 'afiliado-simples-0412',
    category: 'Operação Afiliado',
    apply: (sections) => {
      if (hasPackRows(sections)) return sections;
      const novas = new Map([...PHASE2_SECTIONS, ...VIRAL_SECTIONS].map((s) => [s.id, s]));
      const trocar = [...F2_FORMAT_SECTIONS, 'vq-post'];
      let mudou = false;
      const out = sections
        .filter((s) => {
          if (s.id !== 'vq-prod') return true;
          mudou = true;
          return false;
        })
        .map((s) => {
          if (!trocar.includes(s.id) || !novas.has(s.id)) return s;
          const nova = novas.get(s.id)!;
          const rows: BoardRow[] = JSON.parse(JSON.stringify(nova.rows));
          if (JSON.stringify(rows) === JSON.stringify(s.rows) && s.title === nova.title) return s;
          mudou = true;
          return { ...s, title: nova.title, rows };
        });
      return mudou ? out : sections;
    },
    stages: (c) => {
      const f2 = (c.stages || []).find((st) => st.id === 'f2');
      if (!f2 || f2.note === F2_NOTE) return undefined;
      return (c.stages || []).map((st) => (st.id === 'f2' ? { ...st, note: F2_NOTE } : st));
    },
    marks: (c) => {
      let mudou = false;
      const out: Record<string, string[]> = {};
      const trocar = [...F2_FORMAT_SECTIONS, 'vq-post', 'vq-prod'];
      Object.entries(c.marks || {}).forEach(([date, keys]) => {
        if (date < F2_START) {
          out[date] = keys;
          return;
        }
        const existem = new Set([...PHASE2_SECTIONS, ...VIRAL_SECTIONS].flatMap((sec) => sectionCells(sec, date)).map((cell) => cell.key));
        const p = f2DayPrefix(date);
        const next = keys.map((k) => {
          // Reels principal N → Reels N; Reels de teste N → Reels (5 + N)
          const m = k.match(new RegExp(`^f2-ig\\.${p}-([pt])(\\d+)$`));
          if (!m || date < F2_FORMAT_DAY) return k;
          return `f2-ig.${p}-r${two(Number(m[2]) + (m[1] === 't' ? 5 : 0))}`;
        }).filter((k) => !trocar.some((id) => k.startsWith(id + '.')) || existem.has(k));
        if (JSON.stringify(next) !== JSON.stringify(keys)) mudou = true;
        out[date] = Array.from(new Set(next));
      });
      return mudou ? out : undefined;
    },
  },
];

/** O quadro ainda tem as caixinhas de pacote da Fase 2 (antes de 03/12/2026 à noite). */
function hasPackRows(sections: BoardSection[]): boolean {
  const tt = sections.find((s) => s.id === 'f2-tt');
  return Boolean(tt && tt.rows.some((r) => !/^d\d{4}-/.test(r.id)));
}

/** O quadro começou antes da Fase 2 e ainda está de pé nela. */
function spansPhase2(c: Pick<UserChallenge, 'startDate' | 'targetDays'>): boolean {
  return c.startDate <= F1_END && boardEndDate(c) >= F2_START;
}

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: 'afiliado-40',
    title: 'Operação Afiliado · 40 dias',
    subtitle: '9 vídeos/dia nas redes, métricas, relâmpago e curadoria',
    description:
      '40 dias de operação: 3 vídeos por marca revisados e postados no TikTok, Instagram e YouTube (e no Pinterest, para Casa e pra Mim), métricas acompanhadas todo dia e ofertas relâmpago atualizadas nos 3 sites. Rumo à Black Friday, ao 12.12 e ao Natal.',
    category: 'Operação Afiliado',
    icon: '🎬',
    targetDays: 40,
    dailyGoalPct: 80,
    sections: [
      {
        id: 'rel',
        title: 'Ofertas relâmpago',
        kind: 'list',
        pillarId: 'genjutsu',
        color: '#D9A441',
        rows: [
          { id: 'casa', label: 'Achei em Casa · rodar a relâmpago no Claude' },
          { id: 'mim', label: 'Achei pra Mim · rodar a relâmpago no Claude' },
          { id: 'setup', label: 'Achei pro Setup · rodar a relâmpago no Claude' },
        ],
      },
      brandMatrix('apc', 'Achei em Casa', 'APC', '#6F8F72'),
      brandMatrix('apm', 'Achei pra Mim', 'APM', '#C4877F'),
      brandMatrix('aps', 'Achei pro Setup', 'APS', '#2F5BEA', ['pin']),
      {
        id: 'met',
        title: 'Métricas do dia',
        kind: 'list',
        pillarId: 'ninjutsu',
        rows: [
          { id: 'redes', label: 'Views, seguidores e salvamentos nas redes' },
          { id: 'ml', label: 'Cliques e vendas no Mercado Livre' },
          { id: 'amz', label: 'Cliques e vendas na Amazon' },
          { id: 'top', label: 'Vídeo campeão do dia: anotar o gancho' },
          { id: 'resp', label: 'Responder comentários e directs' },
          { id: 'diario', label: 'Registrar no Diário de Resultados (Notion)' },
          { id: 'semana', label: 'Revisão da semana: escalar o que vendeu, cortar o resto', weekdays: [0] },
        ],
      },
      {
        id: 'cur',
        title: 'Curadoria pessoal',
        kind: 'list',
        pillarId: 'ninjutsu',
        rows: [
          { id: 'p1', label: 'Produto 1 validado, com link de afiliado', optional: true },
          { id: 'p2', label: 'Produto 2 validado, com link de afiliado', optional: true },
          { id: 'p3', label: 'Produto 3 (bônus)', optional: true },
        ],
      },
    ],
    milestones: [
      { date: '2026-11-27', label: 'Black Friday' },
      { date: '2026-11-30', label: 'Cyber Monday' },
      { date: '2026-12-12', label: '12.12' },
      { date: '2026-12-25', label: 'Natal' },
    ],
  },
  {
    id: 'blank',
    title: 'Quadro em branco',
    subtitle: 'Uma lista inicial; você monta o resto em "Editar quadro"',
    description: '',
    category: 'Operação',
    icon: '🗂️',
    targetDays: 30,
    dailyGoalPct: 80,
    sections: [
      {
        id: 'tarefas',
        title: 'Tarefas do dia',
        kind: 'list',
        pillarId: 'genjutsu',
        rows: [
          { id: 't1', label: 'Tarefa 1' },
          { id: 't2', label: 'Tarefa 2' },
        ],
      },
    ],
    milestones: [],
  },
];

/** Monta as seções e os marcos de um modelo para um desafio que começa em `startDate`. */
export function instantiateTemplate(template: BoardTemplate, startDate: string, targetDays = template.targetDays) {
  const end = addDaysToDateString(startDate, targetDays - 1);
  return {
    sections: JSON.parse(JSON.stringify(template.sections)) as BoardSection[],
    milestones: template.milestones
      .filter((m) => m.date >= startDate && m.date <= end)
      .map((m, i) => ({ ...m, id: `m${i + 1}` })),
  };
}
