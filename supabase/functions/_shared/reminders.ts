// Texto dos lembretes enviados pelo servidor (manhã e noite). Os dados vêm de
// public.claim_push_reminders, que já escolhe quem está no horário e marca como enviado.
// O texto segue o dos lembretes locais (src/utils/reminders.ts).

export type ReminderSlot = 'morning' | 'evening';

export interface DayInfo {
  xpEarned?: number;
  xpTarget?: number;
  completed?: boolean;
  /** Meta do dia (fração do XP previsto); ausente = 50% */
  goal?: number;
}

export interface ReminderRow {
  endpoint: string;
  p256dh: string;
  auth: string;
  user_id: string;
  slot: ReminderSlot;
  local_date: string;
  streak: number;
  day: DayInfo | null;
  /** Missões ainda não marcadas no dia */
  pending: number;
  /** Missões da pessoa */
  total: number;
}

export interface ReminderMessage {
  title: string;
  body: string;
  tag: string;
  url: string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const goalOf = (d: DayInfo | null) => (d && typeof d.goal === 'number' && d.goal > 0 && d.goal <= 1 ? d.goal : 0.5);

/** Mensagem do lembrete, ou null quando não há o que lembrar */
export function reminderMessage(r: ReminderRow): ReminderMessage | null {
  const day = r.day;
  const target = day && (day.xpTarget ?? 0) > 0 ? Math.ceil((day.xpTarget ?? 0) * goalOf(day)) : null;

  if (r.slot === 'morning') {
    // Quem já cumpriu a meta ou não tem missão pendente não precisa ser chamado
    if (day?.completed || r.pending <= 0) return null;
    const parts = [`${plural(r.pending, 'missão aguarda', 'missões aguardam')} por você.`];
    if (target) parts.push(`Meta do dia: ${target} XP.`);
    if (r.streak > 0) parts.push(`Sequência atual: ${plural(r.streak, 'dia', 'dias')}.`);
    return { title: '[Sistema] A missão diária chegou', body: parts.join(' '), tag: 'ml-manha', url: '/' };
  }

  if (day?.completed) {
    if (r.pending <= 0) return null;
    return {
      title: '[Sistema] Missão diária concluída',
      body: `Sequência garantida. Ainda dá tempo de concluir mais ${plural(r.pending, 'missão', 'missões')} e ganhar XP extra.`,
      tag: 'ml-noite',
      url: '/',
    };
  }
  if (r.total <= 0) return null;
  const missing = target !== null ? Math.max(0, target - (day?.xpEarned ?? 0)) : null;
  const first = missing !== null && (day?.xpEarned ?? 0) > 0 ? `Faltam ${missing} XP.` : 'Você ainda não marcou nenhuma missão hoje.';
  const risk =
    r.streak > 0
      ? `Se não concluir hoje, sua sequência de ${plural(r.streak, 'dia', 'dias')} corre risco.`
      : 'Ainda dá tempo de cumprir a missão de hoje.';
  return { title: '[Sistema] Aviso: missão diária incompleta', body: `${first} ${risk}`, tag: 'ml-noite', url: '/' };
}
