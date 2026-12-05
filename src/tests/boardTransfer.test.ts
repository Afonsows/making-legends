import { describe, it, expect } from 'vitest';
import { BOARD_FILE_KIND, exportBoard, parseBoardFile } from '../core/boardTransfer';
import { UserChallenge } from '../core/types';

const board = (): UserChallenge =>
  ({
    v: 2,
    id: 'c1',
    title: 'Operação Teste',
    targetDays: 40,
    startDate: '2026-12-01',
    status: 'active',
    habits: [],
    createdAt: '2026-12-01T00:00:00.000Z',
    format: 'board',
    dailyGoalPct: 75,
    marks: { '2026-12-01': ['s1/r1'] },
    sections: [
      { id: 's1', title: 'Lista', kind: 'list', pillarId: 'genjutsu', rows: [{ id: 'r1', label: 'Tarefa 1' }, { id: 'r2', label: 'Extra', optional: true }] },
      {
        id: 's2',
        title: 'Tabela',
        kind: 'matrix',
        pillarId: 'ninjutsu',
        activeFrom: '2026-12-03',
        rows: [{ id: 'v1', label: 'Vídeo 1', weekdays: [1, 3] }],
        columns: [{ id: 'tt', label: 'TikTok' }],
      },
    ],
    stages: [{ id: 'f1', label: 'Fase 1', from: '2026-12-01', until: '2026-12-02', note: 'começo' }],
    milestones: [{ id: 'm1', date: '2026-12-25', label: 'Natal' }],
  }) as unknown as UserChallenge;

describe('importar e exportar quadro', () => {
  it('exporta só a estrutura e volta igual ao importar (ids mantidos)', () => {
    const file = exportBoard(board());
    expect(file.kind).toBe(BOARD_FILE_KIND);
    expect(JSON.stringify(file)).not.toContain('marks');
    const parsed = parseBoardFile(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.file.sections.map((s) => s.id)).toEqual(['s1', 's2']);
    expect(parsed.file.sections[1].rows[0]).toEqual({ id: 'v1', label: 'Vídeo 1', weekdays: [1, 3] });
    expect(parsed.file.sections[1].activeFrom).toBe('2026-12-03');
    expect(parsed.file.stages?.[0]).toMatchObject({ label: 'Fase 1', from: '2026-12-01', until: '2026-12-02', note: 'começo' });
    expect(parsed.file.dailyGoalPct).toBe(75);
    expect(parsed.file.milestones).toEqual([{ date: '2026-12-25', label: 'Natal' }]);
    expect(parsed.warnings).toEqual([]);
  });

  it('aceita texto mínimo escrito à mão, dentro de bloco de código, e cria os ids', () => {
    const text = '```json\n{"title":"Novo","sections":[{"title":"Hoje","rows":["Ler","Treinar",{"label":"Extra","optional":true}]}]}\n```';
    const parsed = parseBoardFile(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const rows = parsed.file.sections[0].rows;
    expect(rows.map((r) => r.label)).toEqual(['Ler', 'Treinar', 'Extra']);
    expect(new Set(rows.map((r) => r.id)).size).toBe(3);
    expect(rows[2].optional).toBe(true);
    expect(parsed.file.targetDays).toBe(30);
    expect(parsed.file.dailyGoalPct).toBe(80);
  });

  it('corrige o que dá e avisa', () => {
    const parsed = parseBoardFile(
      JSON.stringify({
        title: 'X',
        targetDays: 9999,
        dailyGoalPct: 3,
        sections: [
          { title: 'Tabela sem colunas', kind: 'matrix', pillarId: 'nada', rows: [{ label: 'a', activeFrom: '2026-12-10', activeUntil: '2026-12-01' }] },
          { title: 'Vazia', rows: [] },
        ],
      })
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.file.targetDays).toBe(365);
    expect(parsed.file.dailyGoalPct).toBe(10);
    expect(parsed.file.sections).toHaveLength(1);
    expect(parsed.file.sections[0].kind).toBe('list');
    expect(parsed.file.sections[0].rows[0].activeUntil).toBeUndefined();
    expect(parsed.warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('recusa texto que não é quadro', () => {
    expect(parseBoardFile('oi').ok).toBe(false);
    expect(parseBoardFile('[]').ok).toBe(false);
    expect(parseBoardFile('{"sections":[]}').ok).toBe(false);
    expect(parseBoardFile('{"sections":[{"title":"a","rows":[]}]}').ok).toBe(false);
  });
});
