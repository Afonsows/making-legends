import { PillarId } from '../theme/types';
import { BoardMilestone, BoardRow, BoardSection, BoardStage, UserChallenge } from './types';
import { isValidDateString } from './dateUtils';
import { goalPctOf, newBoardId } from './board';

/**
 * IMPORTAR E EXPORTAR QUADRO (Portão E)
 * ─────────────────────────────────────────────────────────────
 * O quadro vira um texto (JSON) que dá para copiar, guardar ou pedir
 * para o Claude escrever. Colado no app, ele cria um quadro novo ou
 * troca a estrutura de um quadro que já existe (os ids das seções e
 * linhas se mantêm, então as marcações antigas continuam valendo).
 *
 * Formato:
 * {
 *   "kind": "making-legends/quadro", "v": 1,
 *   "title": "Operação X", "targetDays": 40, "dailyGoalPct": 80,
 *   "sections": [{ "title": "Lista", "kind": "list", "pillarId": "genjutsu",
 *                  "rows": [{ "label": "Tarefa", "optional": false, "weekdays": [1,3,5],
 *                             "activeFrom": "2026-12-10", "activeUntil": "2026-12-20" }] },
 *                { "title": "Tabela", "kind": "matrix", "rows": [...], "columns": [{ "label": "TikTok" }] }],
 *   "stages": [{ "label": "Fase 1", "from": "2026-12-10", "until": "2026-12-20", "note": "..." }],
 *   "milestones": [{ "date": "2026-12-25", "label": "Natal" }]
 * }
 * Ids são opcionais: o app cria os que faltarem.
 */

export const BOARD_FILE_KIND = 'making-legends/quadro';

export interface BoardFile {
  kind: typeof BOARD_FILE_KIND;
  v: 1;
  title: string;
  description?: string;
  icon?: string;
  targetDays: number;
  dailyGoalPct: number;
  sections: BoardSection[];
  stages?: BoardStage[];
  milestones?: Omit<BoardMilestone, 'id'>[];
}

const PILLAR_IDS: PillarId[] = ['taijutsu', 'chakra', 'espirito', 'ninjutsu', 'genjutsu'];
const MAX_SECTIONS = 40;
const MAX_ROWS = 400;
const MAX_COLUMNS = 20;

/** Quadro → arquivo (sem marcações: só a estrutura). */
export function exportBoard(c: UserChallenge): BoardFile {
  const file: BoardFile = {
    kind: BOARD_FILE_KIND,
    v: 1,
    title: c.title,
    ...(c.description ? { description: c.description } : {}),
    ...(c.icon ? { icon: c.icon } : {}),
    targetDays: c.targetDays,
    dailyGoalPct: goalPctOf(c),
    sections: JSON.parse(JSON.stringify(c.sections || [])),
  };
  if (c.stages?.length) file.stages = JSON.parse(JSON.stringify(c.stages));
  if (c.milestones?.length) file.milestones = c.milestones.map(({ date, label }) => ({ date, label }));
  return file;
}

export const boardFileText = (c: UserChallenge): string => JSON.stringify(exportBoard(c), null, 2);

export type ParseResult = { ok: true; file: BoardFile; warnings: string[] } | { ok: false; error: string };

const str = (v: unknown, max = 120): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const date = (v: unknown): string | undefined => (typeof v === 'string' && isValidDateString(v) ? v : undefined);
const clampInt = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/** Texto colado → quadro validado. Corrige o que dá e avisa; recusa o que não dá. */
export function parseBoardFile(text: string): ParseResult {
  let raw: unknown;
  try {
    // Aceita o JSON dentro de um bloco de código (```json ... ```)
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    raw = JSON.parse(cleaned);
  } catch {
    return { ok: false, error: 'O texto não é um JSON válido. Copie o quadro inteiro, do primeiro { ao último }.' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'O texto precisa ser um objeto JSON com "sections".' };
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.sections) || obj.sections.length === 0) return { ok: false, error: 'O quadro precisa de pelo menos uma seção em "sections".' };

  const warnings: string[] = [];
  const usedIds = new Set<string>();
  const uniqueId = (wanted: unknown, prefix: string) => {
    let id = str(wanted, 40).replace(/[^\w-]/g, '');
    if (!id || usedIds.has(id)) id = newBoardId(prefix);
    while (usedIds.has(id)) id = newBoardId(prefix);
    usedIds.add(id);
    return id;
  };

  const sections: BoardSection[] = [];
  (obj.sections as unknown[]).slice(0, MAX_SECTIONS).forEach((s, sIdx) => {
    if (!s || typeof s !== 'object') return;
    const so = s as Record<string, unknown>;
    const title = str(so.title) || `Seção ${sIdx + 1}`;
    const kind: BoardSection['kind'] = so.kind === 'matrix' ? 'matrix' : 'list';
    const pillarId = PILLAR_IDS.includes(so.pillarId as PillarId) ? (so.pillarId as PillarId) : 'genjutsu';
    if (so.pillarId && pillarId !== so.pillarId) warnings.push(`"${title}": atributo desconhecido, ficou Foco.`);
    const rowIds = new Set<string>();
    const rows: BoardRow[] = (Array.isArray(so.rows) ? so.rows : []).slice(0, MAX_ROWS).flatMap((r) => {
      const ro = (r && typeof r === 'object' ? r : { label: r }) as Record<string, unknown>;
      const label = str(ro.label);
      if (!label) return [];
      let id = str(ro.id, 40).replace(/[^\w-]/g, '');
      if (!id || rowIds.has(id)) id = newBoardId('r');
      rowIds.add(id);
      const row: BoardRow = { id, label };
      if (ro.optional === true) row.optional = true;
      const weekdays = Array.isArray(ro.weekdays) ? Array.from(new Set(ro.weekdays.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))).sort() : [];
      if (weekdays.length > 0 && weekdays.length < 7) row.weekdays = weekdays;
      const from = date(ro.activeFrom);
      const until = date(ro.activeUntil);
      if (from) row.activeFrom = from;
      if (until) row.activeUntil = until;
      if (from && until && until < from) {
        delete row.activeUntil;
        warnings.push(`"${label}": fim antes do início, ficou sem fim.`);
      }
      return [row];
    });
    if (rows.length === 0) {
      warnings.push(`"${title}" não tinha tarefas e ficou de fora.`);
      return;
    }
    const section: BoardSection = { id: uniqueId(so.id, 's'), title, kind, pillarId, rows };
    if (typeof so.color === 'string' && /^#[0-9a-f]{6}$/i.test(so.color)) section.color = so.color;
    if (kind === 'matrix') {
      const colIds = new Set<string>();
      const columns = (Array.isArray(so.columns) ? so.columns : []).slice(0, MAX_COLUMNS).flatMap((c) => {
        const co = (c && typeof c === 'object' ? c : { label: c }) as Record<string, unknown>;
        const label = str(co.label, 40);
        if (!label) return [];
        let id = str(co.id, 40).replace(/[^\w-]/g, '');
        if (!id || colIds.has(id)) id = newBoardId('c');
        colIds.add(id);
        return [{ id, label }];
      });
      if (columns.length === 0) {
        warnings.push(`"${title}" é tabela sem colunas: virou lista.`);
        section.kind = 'list';
      } else section.columns = columns;
    }
    const from = date(so.activeFrom);
    const until = date(so.activeUntil);
    if (from) section.activeFrom = from;
    if (until && (!from || until >= from)) section.activeUntil = until;
    sections.push(section);
  });
  if (sections.length === 0) return { ok: false, error: 'Nenhuma seção tinha tarefas.' };

  const stages: BoardStage[] = (Array.isArray(obj.stages) ? obj.stages : []).flatMap((st) => {
    const so = (st || {}) as Record<string, unknown>;
    const label = str(so.label, 60);
    const from = date(so.from);
    if (!label || !from) return [];
    const stage: BoardStage = { id: uniqueId(so.id, 'f'), label, from };
    const until = date(so.until);
    if (until && until >= from) stage.until = until;
    const note = str(so.note, 400);
    if (note) stage.note = note;
    return [stage];
  });

  const milestones = (Array.isArray(obj.milestones) ? obj.milestones : []).flatMap((m) => {
    const mo = (m || {}) as Record<string, unknown>;
    const d = date(mo.date);
    const label = str(mo.label, 60);
    return d && label ? [{ date: d, label }] : [];
  });

  const file: BoardFile = {
    kind: BOARD_FILE_KIND,
    v: 1,
    title: str(obj.title) || 'Quadro importado',
    targetDays: clampInt(obj.targetDays, 7, 365, 30),
    dailyGoalPct: clampInt(obj.dailyGoalPct, 10, 100, 80),
    sections,
  };
  const description = str(obj.description, 400);
  if (description) file.description = description;
  const icon = str(obj.icon, 8);
  if (icon) file.icon = icon;
  if (stages.length) file.stages = stages.sort((a, b) => a.from.localeCompare(b.from));
  if (milestones.length) file.milestones = milestones;
  return { ok: true, file, warnings };
}
