import React from 'react';
import { useUserStore } from '../../state/useUserStore';
import { useChallengeStore } from '../../state/useChallengeStore';
import { useChallengeView } from '../../state/challengeSelectors';
import { challengeRewardKey } from '../../core/challenges';
import { formatDateBR } from '../../core/dateUtils';
import { isBoard } from '../../core/board';
import { Stat, SystemWindow } from '../ui/kit';

/** Comemoração quando um desafio chega ao fim. Oferece começar outro com os mesmos hábitos. */
export const ChallengeCompletionModal: React.FC = () => {
  const { activeCompletionModal, dismissCompletionModal, openStartChallengeModal } = useUserStore();
  const grant = useUserStore((s) => (activeCompletionModal ? s.profile.grants?.[challengeRewardKey(activeCompletionModal.challengeId)] : undefined));
  const openDetailModal = useChallengeStore((s) => s.openDetailModal);
  const view = useChallengeView(activeCompletionModal?.challengeId || null);
  if (!activeCompletionModal || !view) return null;
  const { challenge, stats } = view;

  return (
    <div className="modal-overlay z-[115] animate-in fade-in">
      <SystemWindow tone="gold" title="Missão concluída" animate className="w-full max-w-md modal-panel overflow-y-auto my-auto" bodyClassName="p-6 pt-5 text-center">
        <div className="t-label !text-gold">Desafio concluído</div>
        <h3 className="t-title text-[28px] text-ink mt-2.5">{challenge.title}</h3>
        <p className="text-[13px] text-ink2 mt-2 tabular">
          {formatDateBR(challenge.startDate)} a {formatDateBR(stats.endDate)} · {stats.targetDays} dias
        </p>

        <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-gold/25 text-left">
          <Stat value={stats.daysCompleted} label="Cumpridos" />
          <Stat value={`${stats.adherence}%`} label="Adesão" />
          <Stat value={stats.bestStreak} label="Melhor sequência" />
        </div>
        {grant && (
          <p className="text-[15px] text-ink mt-5">
            Recompensa: <strong className="tabular text-accent">+{grant.xp} XP</strong> e <strong className="tabular text-gold">+{grant.ryo} Ouro</strong>
          </p>
        )}
        <p className="text-[13px] text-ink2 mt-3 leading-snug">Os hábitos dele saíram da tela Hoje. O histórico fica guardado no desafio.</p>

        <div className="flex flex-col gap-2 mt-6">
          {!isBoard(challenge) && (
            <button
              type="button"
              className="btn btn-gold w-full"
              onClick={() => {
                dismissCompletionModal();
                openStartChallengeModal(challenge.id);
              }}
            >
              Começar outro com estes hábitos
            </button>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-ghost flex-1"
              onClick={() => {
                dismissCompletionModal();
                openDetailModal(challenge.id);
              }}
            >
              Ver desafio
            </button>
            <button type="button" className="btn btn-ghost flex-1" onClick={dismissCompletionModal}>
              Fechar
            </button>
          </div>
        </div>
      </SystemWindow>
    </div>
  );
};
