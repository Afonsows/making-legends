import React, { useMemo, useState } from 'react';
import { ArrowLeft, BellRing, Check, LifeBuoy } from 'lucide-react';
import { Mission, TimeOfDay } from '../../core/types';
import { Sheet } from '../ui/kit';
import { useHabitStore } from '../../state/useHabitStore';
import { useUserStore } from '../../state/useUserStore';
import { tipForMission } from '../../core/tips';
import { getTodayString } from '../../core/dateUtils';
import { requestNotificationPermission } from '../../utils/reminders';
import {
  ACTION_LABEL,
  STUCK_REASONS,
  StuckActionId,
  StuckReason,
  actionsFor,
  catalogTitle,
  halfAmount,
  lowerAmount,
  lowerRank,
  miniTitle,
} from '../../core/stuck';
import { TIME_LABEL } from './MissionCard';
import { usePremiumGate } from '../../state/billingSelectors';
import { useBillingStore } from '../../state/useBillingStore';

const TIMES: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime'];

/**
 * "Travei neste hábito": 1) o que está travando, 2) ajustes prontos.
 * Cada ajuste mexe na própria missão (ou cria a versão menor) com um toque.
 */
export const StuckHabitSheet: React.FC<{ mission: Mission; isOpen: boolean; onClose: () => void }> = ({ mission, isOpen, onClose }) => {
  const [reason, setReason] = useState<StuckReason | null>(null);
  const [picking, setPicking] = useState<'horario' | 'juntar' | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const spec = useUserStore((s) => s.profile.questSpecs?.[mission.id]);
  const challengeId = useUserStore((s) => s.profile.habitLinks?.[mission.id]?.challengeId ?? null);
  const completedDays = useUserStore((s) => Object.values(s.profile.dayLog || {}).filter((d) => d.completed).length);
  const reminders = useUserStore((s) => s.profile.notificationSettings);
  const allMissions = useHabitStore((s) => s.missions);
  const others = useMemo(() => allMissions.filter((m) => m.id !== mission.id), [allMissions, mission.id]);
  const gate = usePremiumGate();

  const info = STUCK_REASONS.find((r) => r.id === reason);
  const actions = useMemo(() => (reason ? actionsFor(reason, mission, spec) : []), [reason, mission, spec]);
  const tip = reason ? tipForMission(mission.pillarId, completedDays, getTodayString()) : null;

  const close = () => {
    setReason(null);
    setPicking(null);
    setDone(null);
    onClose();
  };

  const finish = (message: string) => {
    setPicking(null);
    setDone(message);
  };

  const habit = useHabitStore.getState();
  const user = useUserStore.getState();

  const run = async (action: StuckActionId) => {
    // Versão mini e dividir criam missão nova: no plano grátis, só com vaga
    if ((action === 'mini' || action === 'dividir') && gate.locked('missions')) {
      close();
      useBillingStore.getState().openPaywall('missions');
      return;
    }
    if (action === 'horario' || action === 'juntar') {
      setPicking(action);
      return;
    }
    if (action === 'diminuir') {
      const lower = lowerAmount(spec);
      if (!lower || !spec) return;
      user.setQuestSpec(mission.id, { activityId: spec.activityId, amount: lower.amount });
      const title = catalogTitle(spec, lower.amount);
      if (title) habit.updateMission(mission.id, { title });
      finish(`Agora é "${title || mission.title}" (Rank ${lower.rank}). Firme por uma semana e suba de novo.`);
      return;
    }
    if (action === 'baixar-rank') {
      const to = lowerRank(mission.rank);
      if (!to) return;
      habit.updateMission(mission.id, { rank: to });
      finish(`A missão desceu para o Rank ${to}.`);
      return;
    }
    if (action === 'mini') {
      habit.addMission(
        {
          title: miniTitle(mission.title),
          description: `Versão mínima de "${mission.title}": só começar já conta. Quando virar automático, volte para a completa.`,
          pillarId: mission.pillarId,
          rank: 'E',
          xpReward: 0,
          timeOfDay: mission.timeOfDay,
          isCustom: true,
        },
        challengeId
      );
      finish('Criada a versão de 2 minutos (Rank E). Se quiser, exclua ou pause a original.');
      return;
    }
    if (action === 'dividir') {
      const half = halfAmount(spec);
      const base = { pillarId: mission.pillarId, xpReward: 0, isCustom: true, description: mission.description };
      if (half && spec) {
        const t = catalogTitle(spec, half.amount) || mission.title;
        user.setQuestSpec(mission.id, { activityId: spec.activityId, amount: half.amount });
        habit.updateMission(mission.id, { title: `${t} · parte 1`, timeOfDay: 'morning' });
        const id = habit.addMission({ ...base, title: `${t} · parte 2`, rank: half.rank, timeOfDay: 'evening' }, challengeId);
        user.setQuestSpec(id, { activityId: spec.activityId, amount: half.amount });
      } else {
        const rank = lowerRank(mission.rank) || mission.rank;
        habit.updateMission(mission.id, { title: `${mission.title} · parte 1`, rank, timeOfDay: 'morning' });
        habit.addMission({ ...base, title: `${mission.title} · parte 2`, rank, timeOfDay: 'evening' }, challengeId);
      }
      finish('Dividida em parte 1 (manhã) e parte 2 (noite).');
      return;
    }
    if (action === 'lembrete') {
      const permission = await requestNotificationPermission();
      user.updateNotifications({ enabled: true });
      const when = mission.timeOfDay === 'evening' ? reminders.eveningTime : reminders.morningTime;
      finish(
        permission === 'granted'
          ? `Lembrete ligado: o Sistema avisa às ${when} enquanto o app estiver aberto ou em segundo plano.`
          : 'Lembrete ligado, mas o aparelho bloqueou as notificações. Libere nas configurações do navegador ou do iPhone.'
      );
    }
  };

  const setTime = (time: TimeOfDay) => {
    habit.updateMission(mission.id, { timeOfDay: time });
    finish(`Missão movida para: ${TIME_LABEL[time]}.`);
  };

  const pairWith = (anchor: Mission) => {
    const prefix = `Logo depois de "${anchor.title}".`;
    const description = mission.description?.startsWith('Logo depois de') ? mission.description.replace(/^Logo depois de "[^"]*"\.\s*/, `${prefix} `) : `${prefix} ${mission.description || ''}`.trim();
    habit.updateMission(mission.id, { timeOfDay: anchor.timeOfDay, description });
    // Põe a missão logo abaixo da âncora na lista
    const list = useHabitStore.getState().missions.slice().sort((a, b) => a.order - b.order);
    const self = list.find((m) => m.id === mission.id);
    if (self) {
      const rest = list.filter((m) => m.id !== mission.id);
      const at = rest.findIndex((m) => m.id === anchor.id);
      rest.splice(at + 1, 0, self);
      habit.reorderMissions(rest);
    }
    finish(`Juntada com "${anchor.title}": faça logo em seguida.`);
  };

  return (
    <Sheet isOpen={isOpen} onClose={close} title="Travei neste hábito" subtitle={mission.title} zIndex={110}>
      <div className="space-y-4">
        {done ? (
          <div className="space-y-3">
            <div className="rounded-md border border-ok/50 bg-ok/5 p-4 text-[14px] text-ink flex gap-2.5">
              <Check className="w-5 h-5 text-ok shrink-0" />
              <span>{done}</span>
            </div>
            <button type="button" className="btn btn-primary w-full" onClick={close}>
              Fechar
            </button>
          </div>
        ) : !reason ? (
          <>
            <p className="text-[14px] text-ink2">O que está travando esta missão?</p>
            <div className="grid gap-2">
              {STUCK_REASONS.map((r) => (
                <button key={r.id} type="button" className="btn justify-start" onClick={() => setReason(r.id)}>
                  {r.label}
                </button>
              ))}
            </div>
          </>
        ) : picking === 'horario' ? (
          <>
            <BackButton onClick={() => setPicking(null)} />
            <p className="text-[14px] text-ink2">Em que parte do dia fica mais fácil?</p>
            <div className="grid grid-cols-2 gap-2">
              {TIMES.map((t) => (
                <button key={t} type="button" className={`btn ${t === mission.timeOfDay ? 'btn-primary' : ''}`} onClick={() => setTime(t)}>
                  {TIME_LABEL[t]}
                </button>
              ))}
            </div>
          </>
        ) : picking === 'juntar' ? (
          <>
            <BackButton onClick={() => setPicking(null)} />
            <p className="text-[14px] text-ink2">Escolha um hábito que você já faz sem falhar. Esta missão vem logo depois dele.</p>
            {others.length === 0 ? (
              <p className="text-[13px] text-ink3">Você ainda não tem outra missão. Pense em algo do dia a dia (escovar os dentes, o café) e escreva na descrição.</p>
            ) : (
              <div className="grid gap-2 max-h-[45vh] overflow-y-auto">
                {others
                  .slice()
                  .sort((a, b) => b.completedDates.length - a.completedDates.length)
                  .map((m) => (
                    <button key={m.id} type="button" className="btn justify-between" onClick={() => pairWith(m)}>
                      <span className="truncate">{m.title}</span>
                      <span className="text-[11px] text-ink3 shrink-0">{m.completedDates.length} dias</span>
                    </button>
                  ))}
              </div>
            )}
          </>
        ) : (
          <>
            <BackButton onClick={() => setReason(null)} />
            <div className="rounded-md border border-arcane/40 bg-arcane/5 p-3.5 space-y-1.5">
              <div className="t-label !text-arcane flex items-center gap-1.5">
                <LifeBuoy className="w-3.5 h-3.5" /> O Sistema diz
              </div>
              <p className="text-[13.5px] text-ink leading-relaxed">{info?.advice}</p>
              {tip && <p className="text-[12.5px] text-ink2">Dica: {tip.actionTip}</p>}
            </div>
            <p className="text-[13px] text-ink3">Ajustes prontos (um toque aplica):</p>
            <div className="grid gap-2">
              {actions.map((a) => (
                <button key={a} type="button" className="btn justify-start text-left !h-auto py-2.5" onClick={() => void run(a)}>
                  {a === 'lembrete' && <BellRing className="w-4 h-4" />}
                  {actionText(a, mission, spec)}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
};

const BackButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button type="button" onClick={onClick} className="text-[13px] text-ink2 inline-flex items-center gap-1">
    <ArrowLeft className="w-4 h-4" /> Voltar
  </button>
);

function actionText(a: StuckActionId, mission: Mission, spec: Parameters<typeof lowerAmount>[0]): string {
  if (a === 'diminuir') {
    const lower = lowerAmount(spec);
    const title = lower && spec ? catalogTitle(spec, lower.amount) : null;
    return title ? `${ACTION_LABEL[a]}: ${title} (Rank ${lower!.rank})` : ACTION_LABEL[a];
  }
  if (a === 'baixar-rank') return `${ACTION_LABEL[a]}: ${mission.rank} → ${lowerRank(mission.rank)}`;
  return ACTION_LABEL[a];
}
