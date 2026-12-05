import { describe, expect, it } from 'vitest';
import { journalList, journalPrompt, mergeJournal } from '../core/journal';
import type { JournalEntry } from '../core/types';

const e = (date: string, text: string, at: string, extra: Partial<JournalEntry> = {}): JournalEntry => ({ date, text, at, ...extra });

describe('Diário', () => {
  it('mescla por dia: vale o editado por último, inclusive lápides', () => {
    const phone = { '2026-12-04': e('2026-12-04', 'celular', '2026-12-04T22:00:00Z'), '2026-12-05': e('2026-12-05', 'manhã', '2026-12-05T08:00:00Z') };
    const desktop = {
      '2026-12-04': e('2026-12-04', 'computador', '2026-12-04T23:00:00Z'),
      '2026-12-05': e('2026-12-05', '', '2026-12-05T07:00:00Z', { deleted: true }),
      '2026-12-03': e('2026-12-03', 'antigo', '2026-12-03T21:00:00Z'),
    };
    const merged = mergeJournal(phone, desktop);
    expect(merged['2026-12-04'].text).toBe('computador');
    expect(merged['2026-12-05'].text).toBe('manhã');
    expect(merged['2026-12-03'].text).toBe('antigo');
    // A mesma resposta nos dois sentidos
    expect(mergeJournal(desktop, phone)).toEqual(merged);
  });

  it('lista do mais novo para o mais antigo, sem apagados nem vazios', () => {
    const list = journalList({
      '2026-12-01': e('2026-12-01', 'um', 'x'),
      '2026-12-03': e('2026-12-03', '', 'x', { deleted: true }),
      '2026-12-02': e('2026-12-02', '', 'x', { mood: 4 }),
      '2026-12-04': e('2026-12-04', '   ', 'x'),
    });
    expect(list.map((i) => i.date)).toEqual(['2026-12-02', '2026-12-01']);
  });

  it('pergunta do dia é estável no mesmo dia', () => {
    expect(journalPrompt('2026-12-05')).toBe(journalPrompt('2026-12-05'));
    expect(typeof journalPrompt('2026-12-06')).toBe('string');
  });
});
