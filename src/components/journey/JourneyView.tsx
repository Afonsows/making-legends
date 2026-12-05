import React, { useEffect, useRef } from 'react';
import { Check, Lock } from 'lucide-react';
import { useUserStore } from '../../state/useUserStore';
import { useTheme } from '../../theme/ThemeContext';
import { UserRankId } from '../../theme/types';
import { RANK_MIN_LEVELS } from '../../core/xpEngine';
import { CLASS_AWAKEN_LEVEL, HUNTER_RANK_ORDER, HUNTER_SKILLS } from '../../core/hunter';
import { ATTRIBUTES, RANK_RULES, rankIdx } from '../../core/ranks';
import { COSMETICS } from '../../core/cosmetics';
import { GATE_REWARD } from '../../core/weeklyGate';
import { HUNTER_RANK_LETTER } from '../../core/hunter';
import { Bar, RankBadge, SectionHeader, SystemWindow } from '../ui/kit';
import { HunterAvatar } from '../ui/HunterLook';
import { WeeklyLeague } from '../cards/WeeklyLeague';

const ROW_H = 168;
/** Posição horizontal (%) de cada portão: zigue-zague esquerda/direita. */
const xOf = (i: number) => (i % 2 === 0 ? 22 : 78);

/** O que cada rank libera (para mostrar na trilha). */
function unlocksOf(rank: UserRankId): string[] {
  const level = RANK_MIN_LEVELS[rank];
  const list: string[] = [];
  if (level === CLASS_AWAKEN_LEVEL) list.push('Classe desperta');
  HUNTER_SKILLS.filter((s) => s.unlockRank === rank).forEach((s) => list.push(`[${s.name}]`));
  const letter = HUNTER_RANK_LETTER[rank];
  list.push(`${RANK_RULES.slots[letter]} missões pagam por dia · meta ${Math.round(RANK_RULES.dayGoal[letter] * 100)}%`);
  list.push(`Portão semanal: +${GATE_REWARD[letter]} Ouro`);
  return list;
}

/** O que é preciso para chegar a cada rank de caçador. */
function requirementOf(rank: UserRankId): string {
  if (rank === 'aspirante') return 'Início';
  if (rank === 'kage') return '5 atributos no S';
  return `3 atributos no ${HUNTER_RANK_LETTER[rank]}`;
}

/**
 * Mapa da jornada: os portões de rank do E ao Nacional, com o que cada um libera
 * e o caçador marcado onde está. Abaixo, a trilha de molduras da sequência e a liga.
 */
export const JourneyView: React.FC = () => {
  const profile = useUserStore((s) => s.profile);
  const { theme } = useTheme();
  // Ranks 2.0: o rank de caçador vem dos atributos (3 de 5 no mesmo rank), não do nível
  const currentRank: UserRankId = profile.currentRankId || 'aspirante';
  const currentIdx = Math.max(0, HUNTER_RANK_ORDER.indexOf(currentRank));
  const nextRank = HUNTER_RANK_ORDER[currentIdx + 1];
  const attrRanks = profile.attributeRanks;
  const currentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  // Progresso para o próximo rank: quantos atributos já chegaram lá
  const needed = nextRank === 'kage' ? 5 : 3;
  const nextLetter = nextRank ? HUNTER_RANK_LETTER[nextRank] : null;
  const reached = nextLetter && attrRanks ? ATTRIBUTES.filter((p) => rankIdx(attrRanks[p] || 'E') >= rankIdx(nextLetter)).length : 0;
  const rankPct = nextRank ? (Math.min(reached, needed) / needed) * 100 : 100;

  const height = HUNTER_RANK_ORDER.length * ROW_H;
  const path = HUNTER_RANK_ORDER.map((_, i) => `${i === 0 ? 'M' : 'L'}${xOf(i)},${i * ROW_H + ROW_H / 2}`).join(' ');
  const donePath = HUNTER_RANK_ORDER.slice(0, currentIdx + 1)
    .map((_, i) => `${i === 0 ? 'M' : 'L'}${xOf(i)},${i * ROW_H + ROW_H / 2}`)
    .join(' ');

  const best = profile.bestStreak || 0;
  const streakFrames = COSMETICS.filter((c) => c.kind === 'frame' && c.streak);
  const nextFrame = streakFrames.find((f) => (f.streak || 0) > best);

  return (
    <div className="pb-nav pt-2 px-4 space-y-6">
      <SystemWindow tone="blue" title="Sua jornada" bodyClassName="p-5 pt-4">
        <div className="flex items-center gap-4">
          <HunterAvatar size={56} />
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-bold text-ink">{theme.ranks[currentRank].name}</div>
            <div className="text-[12.5px] text-ink2 mt-0.5">
              Nível {profile.level}
              {nextRank ? ` · Rank ${theme.ranks[nextRank].badge}: ${Math.min(reached, needed)} de ${needed} atributos` : ' · topo da jornada'}
            </div>
            <Bar value={rankPct} className="mt-2.5" />
          </div>
        </div>
      </SystemWindow>

      {/* Trilha dos portões */}
      <div className="relative" style={{ height }}>
        <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={path} fill="none" stroke="rgb(var(--line))" strokeWidth="3" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
          <path
            d={donePath}
            fill="none"
            stroke="rgb(var(--accent))"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
            style={{ filter: 'drop-shadow(0 0 4px rgb(var(--accent) / 0.8))' }}
          />
        </svg>

        {HUNTER_RANK_ORDER.map((rank, i) => {
          const info = theme.ranks[rank];
          const state = i < currentIdx ? 'done' : i === currentIdx ? 'current' : 'locked';
          const left = xOf(i) < 50;
          return (
            <div key={rank} ref={state === 'current' ? currentRef : undefined} className="absolute inset-x-0" style={{ top: i * ROW_H, height: ROW_H }}>
              {/* Nó do portão */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                style={{ left: `${xOf(i)}%`, top: ROW_H / 2 }}
              >
                {state === 'current' ? (
                  <div className="relative">
                    <HunterAvatar size={58} />
                    <span className="absolute -bottom-2 -right-2">
                      <RankBadge letter={info.badge} color={info.titleColor} size="sm" />
                    </span>
                  </div>
                ) : (
                  <div
                    className={`w-14 h-14 rounded-xl flex items-center justify-center border-2 ${
                      state === 'done' ? 'bg-surface2' : 'bg-surface opacity-60'
                    }`}
                    style={{
                      borderColor: state === 'locked' ? 'rgb(var(--line))' : info.titleColor,
                      boxShadow: state === 'done' ? `0 0 16px -4px ${info.titleColor}` : undefined,
                    }}
                  >
                    {state === 'locked' ? (
                      <Lock className="w-5 h-5 text-ink3" />
                    ) : (
                      <span className="text-xl font-black" style={{ color: info.titleColor }}>
                        {info.badge}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* O que o portão libera */}
              <div
                className={`absolute top-1/2 -translate-y-1/2 w-[52%] ${left ? 'right-0' : 'left-0'} ${state === 'locked' ? 'opacity-55' : ''}`}
              >
                <div className={`rounded-md border px-3 py-2.5 ${state === 'current' ? 'border-accent bg-accent/10' : 'border-line bg-surface/60'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold" style={{ color: state === 'locked' ? undefined : info.titleColor }}>
                      {info.reading}
                    </span>
                    <span className="text-[10.5px] text-ink3 tabular">
                      {state === 'done' ? <Check className="w-3.5 h-3.5 text-ok" /> : requirementOf(rank)}
                    </span>
                  </div>
                  <ul className="mt-1 space-y-0.5 text-[11px] text-ink2 leading-snug">
                    {unlocksOf(rank).map((u) => (
                      <li key={u}>{u}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Molduras pela sequência */}
      <section>
        <SectionHeader title="Molduras da sequência" meta={`recorde: ${best} ${best === 1 ? 'dia' : 'dias'}`} />
        <div className="card mt-2 p-4">
          <div className="grid grid-cols-4 gap-2">
            {streakFrames.map((f) => {
              const got = best >= (f.streak || 0);
              return (
                <div key={f.id} className={`text-center ${got ? '' : 'opacity-45'}`}>
                  <div
                    className="mx-auto w-11 h-11 rounded-lg border-2 flex items-center justify-center"
                    style={{ borderColor: f.color, boxShadow: got ? `0 0 12px -3px ${f.color}` : undefined }}
                  >
                    {got ? <Check className="w-4 h-4" style={{ color: f.color }} /> : <Lock className="w-4 h-4 text-ink3" />}
                  </div>
                  <div className="text-[11px] font-bold text-ink mt-1.5">{f.streak} dias</div>
                  <div className="text-[10px] text-ink3 leading-tight">{f.name.replace('Moldura ', '')}</div>
                </div>
              );
            })}
          </div>
          {nextFrame && (
            <>
              <Bar value={(profile.currentStreak / (nextFrame.streak || 1)) * 100} className="mt-4" color={nextFrame.color} />
              <p className="text-[12px] text-ink2 mt-2">
                Sequência atual: {profile.currentStreak} de {nextFrame.streak} dias para a {nextFrame.name}.
              </p>
            </>
          )}
        </div>
      </section>

      {/* Liga da semana: você contra você */}
      <section>
        <SectionHeader title="Liga da semana" />
        <div className="mt-2">
          <WeeklyLeague />
        </div>
      </section>
    </div>
  );
};
