import type { JournalEntry } from './types';

/** Limite por registro (o diário viaja junto com o perfil na nuvem). */
export const JOURNAL_MAX_CHARS = 4000;

/** Diário: por dia, vale o registro editado por último (lápides incluídas). */
export function mergeJournal(
  a: Record<string, JournalEntry> = {},
  b: Record<string, JournalEntry> = {}
): Record<string, JournalEntry> {
  const out: Record<string, JournalEntry> = { ...a };
  Object.entries(b).forEach(([date, entry]) => {
    if (!entry) return;
    if (!out[date] || (entry.at || '') > (out[date].at || '')) out[date] = entry;
  });
  return out;
}

/** Registros visíveis, do mais novo para o mais antigo. */
export function journalList(journal: Record<string, JournalEntry> | undefined): JournalEntry[] {
  return Object.values(journal || {})
    .filter((e) => e && !e.deleted && (e.text.trim() || e.mood))
    .sort((x, y) => (x.date < y.date ? 1 : -1));
}

/** Pergunta do dia (muda a cada dia, sempre a mesma no mesmo dia). */
export const JOURNAL_PROMPTS = [
  'Qual missão foi mais fácil hoje, e por quê?',
  'O que te travou hoje? O que você faria diferente amanhã?',
  'Uma coisa pequena que deu certo hoje.',
  'Em que momento do dia você teve mais energia?',
  'O que o caçador que você quer ser faria amanhã de manhã?',
  'Do que você se orgulha nesta semana?',
  'Qual hábito está ficando automático?',
  'O que roubou o seu tempo hoje?',
  'Como você dormiu, e como isso mudou o seu dia?',
  'Uma vitória de hoje, por menor que seja.',
];

export function journalPrompt(date: string): string {
  const seed = date.split('-').reduce((acc, n) => acc * 31 + Number(n), 7);
  return JOURNAL_PROMPTS[Math.abs(seed) % JOURNAL_PROMPTS.length];
}

export const MOODS: { value: 1 | 2 | 3 | 4 | 5; emoji: string; label: string }[] = [
  { value: 1, emoji: '😣', label: 'Péssimo' },
  { value: 2, emoji: '😕', label: 'Ruim' },
  { value: 3, emoji: '😐', label: 'Normal' },
  { value: 4, emoji: '🙂', label: 'Bom' },
  { value: 5, emoji: '🔥', label: 'Ótimo' },
];
