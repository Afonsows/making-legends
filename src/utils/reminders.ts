import { useUserStore } from '../state/useUserStore';
import { useHabitStore } from '../state/useHabitStore';
import { calculateDailyXpProgress, goalOf } from '../core/streakEngine';
import { dayGoalOfRankId } from '../core/ranks';
import { getTodayString } from '../core/dateUtils';
import { tipForMission } from '../core/tips';
import { isPushActiveHere } from '../services/pushService';

/**
 * Lembretes locais (manhã e noite).
 * Funcionam enquanto o app estiver aberto ou em segundo plano no aparelho.
 * Quando o aparelho recebe os lembretes pelo servidor (Web Push, services/pushService),
 * os locais ficam quietos para não chegar o mesmo aviso duas vezes.
 */

const SENT_KEY = 'ml_reminders_sent';

function alreadySent(slot: string): boolean {
  try {
    const sent = JSON.parse(localStorage.getItem(SENT_KEY) || '{}') as Record<string, string>;
    return sent[slot] === getTodayString();
  } catch {
    return false;
  }
}

function markSent(slot: string) {
  try {
    const sent = JSON.parse(localStorage.getItem(SENT_KEY) || '{}') as Record<string, string>;
    sent[slot] = getTodayString();
    localStorage.setItem(SENT_KEY, JSON.stringify(sent));
  } catch {
    /* sem armazenamento disponível */
  }
}

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function showSystemNotification(title: string, body: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  const options: NotificationOptions = { body, icon: '/icon-192.png', badge: '/icon-192.png', tag: 'making-legends' };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, options);
      return;
    }
  } catch {
    /* cai para a API direta */
  }
  try {
    new Notification(title, options);
  } catch {
    /* alguns navegadores móveis exigem service worker */
  }
}

function minutesOf(time: string): number {
  const [h, m] = (time || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function checkReminders() {
  const { profile } = useUserStore.getState();
  const settings = profile.notificationSettings;
  if (!settings.enabled || !profile.hasCompletedOnboarding) return;
  if (isPushActiveHere()) return;

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const missions = useHabitStore.getState().missions;
  const record = profile.dayLog?.[getTodayString()];
  const live = calculateDailyXpProgress(missions, getTodayString(), undefined, dayGoalOfRankId(profile.currentRankId));
  // O registro do dia já tem a meta do rank e deixa os desafios de fora
  const progress = record
    ? {
        ...live,
        target50PctXp: Math.ceil(record.xpTarget * goalOf(record)),
        isUnlocked: record.completed,
        remainingXpToUnlock: Math.max(0, Math.ceil(record.xpTarget * goalOf(record)) - record.xpEarned),
      }
    : live;
  const pending = missions.filter((m) => !m.isCompletedToday).length;

  const morning = minutesOf(settings.morningTime);
  if (nowMin >= morning && nowMin < morning + 90 && !alreadySent('morning')) {
    markSent('morning');
    const done = Object.values(useUserStore.getState().profile.dayLog || {}).filter((d) => d.completed).length;
    const tip = tipForMission(missions[0]?.pillarId || 'chakra', done, getTodayString());
    showSystemNotification(
      '[Sistema] A missão diária chegou',
      `${pending} ${pending === 1 ? 'missão aguarda' : 'missões aguardam'} por você. Meta do dia: ${progress.target50PctXp} XP.${tip ? ` Dica: ${tip.actionTip}` : ''}`
    );
  }

  const evening = minutesOf(settings.eveningTime);
  if (nowMin >= evening && nowMin < evening + 90 && !alreadySent('evening')) {
    markSent('evening');
    if (!progress.isUnlocked) {
      showSystemNotification(
        '[Sistema] Aviso: missão diária incompleta',
        `Faltam ${progress.remainingXpToUnlock} XP. Se não concluir hoje, sua sequência de ${profile.currentStreak} dias corre risco.`
      );
    } else if (pending > 0) {
      showSystemNotification('[Sistema] Missão diária concluída', `Sequência garantida. Ainda dá tempo de concluir mais ${pending} ${pending === 1 ? 'missão' : 'missões'} e ganhar XP extra.`);
    }
  }
}

export function initReminderScheduler(): () => void {
  checkReminders();
  const interval = setInterval(checkReminders, 60_000);
  const onVisible = () => document.visibilityState === 'visible' && checkReminders();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
