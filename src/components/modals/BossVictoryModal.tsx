import React from 'react';
import { useDuelStore } from '../../state/useDuelStore';
import { useTheme } from '../../theme/ThemeContext';
import { Check, Backpack } from 'lucide-react';
import { SystemWindow } from '../ui/kit';

const BUFF_LABEL: Record<string, string> = {
  xp_boost_all: 'de XP em todas as missões',
  xp_boost_pillar: 'de XP em',
  extra_shield: 'Escudo de Tenacidade extra por semana',
  damage_boost: 'de dano nos chefes',
};

const RARITY: Record<string, string> = { common: 'Comum', rare: 'Rara', epic: 'Épica', legendary: 'Lendária' };

/** Janela do Sistema ao limpar uma masmorra: chefe derrotado + recompensa. */
export const BossVictoryModal: React.FC = () => {
  const { activeVictoryModal, claimVictoryReward } = useDuelStore();
  const { getPillar } = useTheme();

  if (!activeVictoryModal) return null;
  const { defeatedBoss, rewardItem, ryoReward, isDuplicate } = activeVictoryModal;
  const pillar = rewardItem.targetPillar ? getPillar(rewardItem.targetPillar) : null;
  const effect =
    rewardItem.buffType === 'extra_shield'
      ? `+${rewardItem.buffValue} ${BUFF_LABEL.extra_shield}`
      : `+${rewardItem.buffValue}% ${BUFF_LABEL[rewardItem.buffType]}${pillar ? ` ${pillar.name}` : ''}`;

  return (
    <div className="modal-overlay z-[110] animate-in fade-in">
      <div className="w-full max-w-sm space-y-4">
        <SystemWindow tone="blue" title="Masmorra limpa" animate bodyClassName="px-6 pb-5 pt-4 text-center">
          <div className="mx-auto w-20 h-20 rounded-lg border border-accent/50 bg-surface2 flex items-center justify-center text-4xl grayscale opacity-80">
            {defeatedBoss.avatarEmoji || '👹'}
          </div>
          <div className="t-label mt-4">Chefe #{defeatedBoss.number} derrotado</div>
          <h2 className="t-title text-[22px] text-ink mt-2">{defeatedBoss.name}</h2>
          <p className="text-[13px] text-ink2 mt-1.5">{defeatedBoss.title}</p>
        </SystemWindow>

        <SystemWindow tone="gold" title="Recompensa" bodyClassName="px-5 pb-5 pt-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{rewardItem.icon}</span>
            <div className="min-w-0">
              <div className="text-[15px] font-bold text-ink">[{rewardItem.name}]</div>
              <div className="text-[11px] text-gold font-semibold uppercase tracking-wider">Relíquia {RARITY[rewardItem.rarity] || rewardItem.rarity}</div>
            </div>
          </div>
          <p className="text-[12.5px] text-ink2 mt-3 leading-snug">
            {isDuplicate
              ? 'Você já tinha esta relíquia. O ferreiro da Associação comprou a peça repetida e o valor foi somado ao seu Ouro.'
              : rewardItem.description}
          </p>
          <hr className="sys-rule my-3" />
          <div className="flex items-center justify-between text-[12.5px] font-bold">
            <span className="text-arcane">{effect}</span>
            <span className="text-gold tabular">+{ryoReward} Ouro</span>
          </div>

          <div className="grid gap-2 mt-5">
            {!isDuplicate && (
              <button onClick={() => claimVictoryReward(true)} className="btn btn-gold w-full">
                <Check className="w-4 h-4" strokeWidth={3} />
                Equipar e seguir
              </button>
            )}
            <button onClick={() => claimVictoryReward(false)} className="btn btn-ghost w-full">
              <Backpack className="w-4 h-4" />
              {isDuplicate ? 'Próxima masmorra' : 'Guardar no inventário'}
            </button>
          </div>
        </SystemWindow>
      </div>
    </div>
  );
};
