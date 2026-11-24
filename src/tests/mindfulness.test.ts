import { describe, it, expect } from 'vitest';
import { currentMindfulnessWeek, logMindfulnessDay, mindfulnessProgress } from '../core/mindfulness';

const days = (n: number) => Array.from({ length: n }, (_, i) => `2026-11-${String(10 + i).padStart(2, '0')}`);

describe('trilha Atenção Plena', () => {
  it('começa só com a semana 1 liberada', () => {
    const p = mindfulnessProgress({}, '2026-11-24');
    expect(p[0].unlocked).toBe(true);
    expect(p[1].unlocked).toBe(false);
    expect(currentMindfulnessWeek({}, '2026-11-24').week.week).toBe(1);
  });

  it('libera a próxima semana com 6 dias de prática (não 6 sessões no mesmo dia)', () => {
    let log = {};
    for (let i = 0; i < 5; i++) log = logMindfulnessDay(log, 1, '2026-11-10', '2026-11-24');
    expect(mindfulnessProgress(log, '2026-11-24')[1].unlocked).toBe(false);
    days(6).forEach((d) => (log = logMindfulnessDay(log, 1, d, '2026-11-24')));
    const p = mindfulnessProgress(log, '2026-11-24');
    expect(p[0].completed).toBe(true);
    expect(p[1].unlocked).toBe(true);
    expect(currentMindfulnessWeek(log, '2026-11-24').week.week).toBe(2);
  });

  it('não registra prática em semana bloqueada', () => {
    const log = logMindfulnessDay({}, 3, '2026-11-24', '2026-11-24');
    expect(log).toEqual({});
  });
});
