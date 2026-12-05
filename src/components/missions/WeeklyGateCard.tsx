import React, { useEffect, useMemo } from 'react';
import { useUserStore, rankLevel } from '../../state/useUserStore';
import { useTodayXp } from '../../state/challengeSelectors';
import { getTodayString } from '../../core/dateUtils';
import { computeWeeklyGate, gateGrantKey, GATE_DAYS } from '../../core/weeklyGate';
import { originalAdversaries } from '../../core/adversariesData';
import { soundFx } from '../../utils/audio';
import { RankBadge, SystemWindow } from '../ui/kit';
import { Lock } from 'lucide-react';
import { usePremiumGate } from '../../state/billingSelectors';
import { useBillingStore } from '../../state/useBillingStore';

/**
 * Portão da semana: um chefe do rank do caçador cuja vida é a meta da semana.
 * Cada XP de missão é um golpe; limpar o portão paga Ouro (estornado se o XP cair).
 */
const WeeklyGateCardInner: React.FC = () => {
  const profile = useUserStore((s) => s.profile);
  const cloudGate = useUserStore((s) => s.cloudGate);
  const today = getTodayString();
  const xp = useTodayXp();

  const gate = useMemo(
    () =>
      computeWeeklyGate({
        dayLog: profile.dayLog || {},
        today,
        todayXp: xp.currentXp,
        todayTarget50: xp.target50PctXp,
        level: rankLevel(profile),
        adversaries: originalAdversaries,
      }),
    [profile.dayLog, profile.currentRankId, today, xp.currentXp, xp.target50PctXp]
  );

  // Recompensa do portão: concedida ao limpar, estornada se o XP da semana cair.
  // Só decide depois que os dados da nuvem chegaram (nunca com dados velhos).
  const key = gateGrantKey(gate.weekKey);
  const hasGrant = Boolean(profile.grants?.[key]);
  useEffect(() => {
    if (cloudGate !== 'open' || xp.totalTargetXp === 0) return;
    const store = useUserStore.getState();
    if (gate.cleared && !hasGrant) {
      store.grantReward({
        key,
        label: `Portão da semana: ${gate.boss.name}`,
        baseXp: 0,
        baseRyo: gate.reward,
        applyXpBuffs: false,
        applyRyoBuffs: false,
      });
      soundFx.playBossDefeated();
      store.pushToast({ kind: 'reward', title: 'Portão limpo', message: `${gate.boss.name} caiu. +${gate.reward} Ouro.` });
    } else if (!gate.cleared && hasGrant) {
      store.revokeReward(key);
    }
  }, [cloudGate, gate.cleared, hasGrant, key, gate.boss.name, gate.reward, xp.totalTargetXp]);

  const hpPct = (gate.remainingHp / gate.maxHp) * 100;

  return (
    <SystemWindow tone={gate.cleared ? 'gold' : 'red'} title={gate.cleared ? 'Portão limpo' : 'Portão da semana'} bodyClassName="p-4 pt-3">
      <div className="flex items-center gap-4">
        <div className="scene-box w-20 h-20 shrink-0 flex items-center justify-center !border-danger/60">
          <span
            className={`text-[42px] leading-none ${gate.cleared ? 'grayscale opacity-50' : 'animate-float'}`}
            style={{ filter: gate.cleared ? undefined : 'drop-shadow(0 0 10px rgb(var(--danger)))' }}
            aria-hidden="true"
          >
            {gate.boss.avatarEmoji}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <RankBadge letter={gate.rankLetter} size="sm" color={gate.cleared ? '#FFD23F' : '#FF4062'} />
            <span className="text-[11px] text-ink3 truncate">{gate.boss.title}</span>
          </div>
          <div className="text-[16px] font-bold text-ink mt-1 leading-tight">{gate.boss.name}</div>
          <div className="mt-2.5 h-2.5 rounded-sm bg-surface2 overflow-hidden border border-danger/30">
            <i
              className="block h-full transition-[width] duration-700"
              style={{
                width: `${hpPct}%`,
                background: 'linear-gradient(90deg, rgb(var(--danger)), rgb(255 140 90))',
                boxShadow: '0 0 10px rgb(var(--danger) / 0.8)',
              }}
            />
          </div>
          <div className="flex justify-between mt-1.5 text-[11.5px] tabular">
            <span className="text-ink2">
              HP {gate.remainingHp}/{gate.maxHp}
            </span>
            <span className={gate.cleared ? 'text-gold font-bold' : 'text-ink3'}>
              {gate.cleared ? `+${gate.reward} Ouro` : gate.daysLeft === 0 ? 'último dia' : `${gate.daysLeft + 1} dias restantes`}
            </span>
          </div>
        </div>
      </div>
      <p className="text-[12.5px] text-ink2 mt-3 leading-snug">
        {gate.cleared
          ? 'Masmorra limpa nesta semana. Na segunda abre um portão novo.'
          : `Cada XP de missão desta semana é um golpe. A vida dele equivale a ${GATE_DAYS} dias de meta cumprida. Faltam ${gate.remainingHp} XP · recompensa: ${gate.reward} Ouro.`}
      </p>
    </SystemWindow>
  );
};

/** No plano grátis o portão aparece fechado (sem chefe e sem recompensa de Ouro). */
export const WeeklyGateCard: React.FC = () => {
  const { locked } = usePremiumGate();
  const openPaywall = useBillingStore((s) => s.openPaywall);
  if (!locked('dungeons')) return <WeeklyGateCardInner />;
  return (
    <SystemWindow tone="purple" title="Portão da semana" bodyClassName="px-4 pb-4 pt-2">
      <p className="text-[13.5px] text-ink2 leading-snug">
        Um chefe do seu rank com a vida igual à meta da semana. Cada missão é um golpe, e limpar o portão paga Ouro.
      </p>
      <button type="button" onClick={() => openPaywall('dungeons')} className="btn btn-ghost btn-sm mt-3">
        <Lock className="w-4 h-4" /> Abrir com o plano completo
      </button>
    </SystemWindow>
  );
};
