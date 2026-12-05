import React from 'react';
import { useUserStore } from '../../state/useUserStore';
import { useTheme } from '../../theme/ThemeContext';
import { ATTRIBUTE_LABEL, RANK_RULES, slotsFor, letterOfRankId, nextRank } from '../../core/ranks';
import { systemTheme } from '../../theme/system.theme';
import { RankBadge, SystemWindow, pillarColor } from '../ui/kit';
import { ShareCardButton } from '../status/ShareCardButton';

/** Janela do Sistema quando um atributo sobe de rank (Missão de Prova concluída). */
export const RankUpModal: React.FC = () => {
  const notice = useUserStore((s) => s.activeRankUpModal);
  const close = useUserStore((s) => s.closeRankUpModal);
  const { theme } = useTheme();
  if (!notice) return null;

  const { pillarId, from, to, hunterFrom, hunterTo } = notice;
  const hunterUp = hunterFrom !== hunterTo;
  const hunter = theme.ranks[hunterTo];
  const ryo = RANK_RULES.promotion[from as Exclude<typeof from, 'S'>]?.ryo || 0;
  const next = nextRank(to);
  const letterTo = letterOfRankId(hunterTo);

  return (
    <div className="modal-overlay z-[116] animate-in fade-in">
      <div role="dialog" aria-modal="true" aria-label={`${ATTRIBUTE_LABEL[pillarId]} subiu para o Rank ${to}`} className="w-full max-w-sm">
        <SystemWindow tone="gold" title="Rank up" animate bodyClassName="px-6 pb-6 pt-5 text-center">
          <div className="t-label" style={{ color: pillarColor(pillarId) }}>
            {ATTRIBUTE_LABEL[pillarId]}
          </div>
          <div className="flex items-center justify-center gap-4 mt-4">
            <RankBadge letter={from} color={systemTheme.missionRanks[from].color} size="md" />
            <span className="text-ink3 text-xl">→</span>
            <RankBadge letter={to} color={systemTheme.missionRanks[to].color} size="lg" />
          </div>
          <p className="text-sm text-ink2 mt-4 leading-snug">
            Missão de Prova concluída. Os Pontos de Rank e os desafios deste atributo voltam a contar do zero no Rank {to}.
          </p>

          <hr className="sys-rule my-5" />

          <ul className="space-y-2 text-left text-[13.5px]">
            <li className="flex items-center justify-between gap-3">
              <span className="text-ink2">Ouro da promoção</span>
              <span className="font-bold text-gold tabular">+{ryo}</span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="text-ink2">Missões liberadas neste atributo</span>
              <span className="font-bold text-accent">até o Rank {to}</span>
            </li>
            {next && (
              <li className="flex items-center justify-between gap-3">
                <span className="text-ink2">Desafio de rank</span>
                <span className="font-bold text-ink">Rank {next}, 1 por semana</span>
              </li>
            )}
          </ul>

          {hunterUp && (
            <div className="sys-window sys-purple mt-4 p-3.5 text-left">
              <div className="sys-bg" aria-hidden="true" />
              <div className="t-label !text-arcane">Novo rank de caçador</div>
              <div className="text-base font-bold text-ink mt-1">{hunter.name}</div>
              <div className="text-xs text-ink2 mt-1">
                {slotsFor(letterTo)} missões pagam por dia · meta do dia {Math.round(RANK_RULES.dayGoal[letterTo] * 100)}%
              </div>
            </div>
          )}

          <button type="button" onClick={close} className="btn btn-gold w-full mt-6">
            Confirmar
          </button>
          <ShareCardButton
            className="btn btn-ghost w-full mt-2"
            headline={hunterUp ? `Novo rank: ${hunter.name}` : `${ATTRIBUTE_LABEL[pillarId]} subiu para o Rank ${to}`}
          />
        </SystemWindow>
      </div>
    </div>
  );
};
