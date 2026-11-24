import React from 'react';
import { useUserStore } from '../../state/useUserStore';
import { useTheme } from '../../theme/ThemeContext';
import { getLevelUpRyoBetween } from '../../core/ryoEngine';
import { highestAllowedMissionRank, skillsUnlockedBetween, CLASS_AWAKEN_LEVEL } from '../../core/hunter';
import { RankBadge, SystemWindow } from '../ui/kit';
import { SystemFrame } from '../ui/SystemFrame';

/**
 * Janela do Sistema ao subir de nível (azul) ou de rank (amarelo).
 * Mostra o que mudou de verdade: Ouro recebido, habilidades liberadas
 * e o novo limite de missões.
 */
export const LevelUpModal: React.FC = () => {
  const { activeLevelUpModal, closeLevelUpModal } = useUserStore();
  const { theme } = useTheme();

  if (!activeLevelUpModal) return null;

  const { oldLevel, newLevel, oldRank, newRank } = activeLevelUpModal;
  const isRankUp = oldRank !== newRank;
  const rank = theme.ranks[newRank];
  const gold = getLevelUpRyoBetween(oldLevel, newLevel);
  const skills = skillsUnlockedBetween(oldLevel, newLevel);
  const oldMax = highestAllowedMissionRank(oldLevel);
  const newMax = highestAllowedMissionRank(newLevel);
  const classAwakened = oldLevel < CLASS_AWAKEN_LEVEL && newLevel >= CLASS_AWAKEN_LEVEL;

  return (
    <div className="modal-overlay z-[115] animate-in fade-in">
      <div role="dialog" aria-modal="true" aria-label={isRankUp ? `Novo rank: ${rank.name}` : `Nível ${newLevel}`} className="w-full max-w-sm">
        <SystemWindow tone={isRankUp ? 'gold' : 'blue'} title={isRankUp ? 'Rank up' : 'Level up'} animate bodyClassName="px-6 pb-6 pt-5 text-center">
          {isRankUp ? (
            <>
              <div className="flex justify-center">
                <RankBadge letter={rank.badge} color={rank.titleColor} size="lg" />
              </div>
              <h2 className="t-title text-[26px] text-ink mt-4">{rank.name}</h2>
              <p className="text-sm text-ink2 mt-2 leading-snug">{rank.description}</p>
            </>
          ) : (
            <>
              <div className="t-label">Você subiu de nível</div>
              <div className="t-num text-[84px] mt-3 sys-glow">{newLevel}</div>
              <p className="text-sm text-ink2 mt-3 leading-snug">Todos os atributos ficaram mais fortes. Continue.</p>
            </>
          )}

          <hr className="sys-rule my-5" />

          <ul className="space-y-2 text-left text-[13.5px]">
            {gold > 0 && (
              <li className="flex items-center justify-between gap-3">
                <span className="text-ink2">Ouro de promoção</span>
                <span className="font-bold text-gold tabular">+{gold}</span>
              </li>
            )}
            {newMax !== oldMax && (
              <li className="flex items-center justify-between gap-3">
                <span className="text-ink2">Missões liberadas até</span>
                <span className="font-bold text-accent">Rank {newMax}</span>
              </li>
            )}
            {classAwakened && (
              <li className="flex items-center justify-between gap-3">
                <span className="text-ink2">Classe</span>
                <span className="font-bold text-arcane">Despertou — veja no Status</span>
              </li>
            )}
          </ul>

          {skills.length > 0 && (
            <div className="sys-window sys-purple mt-4 p-3.5 text-left">
              <div className="sys-bg" aria-hidden="true" />
              <SystemFrame chamfer={8} />
              <div className="t-label !text-arcane">Nova habilidade</div>
              {skills.map((s) => (
                <div key={s.id} className="mt-2">
                  <div className="text-sm font-bold text-ink">[{s.name}]</div>
                  <div className="text-xs text-ink2 mt-0.5">{s.effect}</div>
                </div>
              ))}
            </div>
          )}

          <button type="button" onClick={closeLevelUpModal} className={`btn ${isRankUp ? 'btn-gold' : 'btn-primary'} w-full mt-6`}>
            Confirmar
          </button>
        </SystemWindow>
      </div>
    </div>
  );
};
