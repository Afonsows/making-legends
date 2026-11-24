import React from 'react';
import { Lock, Pencil } from 'lucide-react';
import { UserProfile } from '../../core/types';
import { getLevelProgress } from '../../core/xpEngine';
import {
  CLASS_AWAKEN_LEVEL,
  HUNTER_SKILLS,
  MISSION_RANK_ORDER,
  STAT_ABBR,
  STAT_ORDER,
  getHunterClass,
  getMissionAccess,
  isSkillUnlocked,
  nextHunterRank,
  riskUnlockLevel,
  statPoints,
} from '../../core/hunter';
import { useTheme } from '../../theme/ThemeContext';
import { Bar, RankBadge, SystemWindow, avatarOf, pillarColor } from '../ui/kit';

/** Janela de status: nome, nível, classe, rank e os cinco atributos. */
export const StatusPanel: React.FC<{ profile: UserProfile; onEditProfile: () => void }> = ({ profile, onEditProfile }) => {
  const { theme, getRankByLevel } = useTheme();
  const rank = getRankByLevel(profile.level);
  const hunterClass = getHunterClass(profile.level, profile.pillarXp);
  const { currentLevel, currentLevelXp, nextLevelXpThreshold, progressPercent } = getLevelProgress(profile.totalXp);
  const next = nextHunterRank(profile.level);

  return (
    <SystemWindow tone="blue" title="Status" bodyClassName="p-5 pt-4">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onEditProfile}
          aria-label="Editar perfil e avatar"
          className="relative w-16 h-16 rounded-lg bg-surface2 border border-accent/40 flex items-center justify-center text-3xl shrink-0"
        >
          <span aria-hidden="true">{avatarOf(profile)}</span>
          <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-md bg-accent text-onaccent flex items-center justify-center border-2 border-surface">
            <Pencil className="w-3 h-3" />
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="t-label">Nome</div>
          <h2 className="text-xl font-bold text-ink truncate leading-tight mt-1">{profile.name}</h2>
        </div>
        <div className="text-right shrink-0">
          <div className="t-label">Nível</div>
          <div className="t-num text-[44px] mt-1 sys-glow">{currentLevel}</div>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 mt-5">
        <div className="rounded-md border border-arcane/40 bg-arcane/5 px-3 py-2.5 min-w-0">
          <dt className="t-label !text-arcane">Classe</dt>
          <dd className="text-[15px] font-bold text-ink mt-1.5 truncate">{hunterClass.name}</dd>
        </div>
        <div className="rounded-md border border-line px-3 py-2.5 flex items-center gap-2.5 min-w-0" style={{ borderColor: `${rank.titleColor}66` }}>
          <RankBadge letter={rank.badge} color={rank.titleColor} />
          <div className="min-w-0">
            <dt className="t-label">Rank</dt>
            <dd className="text-[13px] font-bold text-ink mt-1 truncate">{rank.reading}</dd>
          </div>
        </div>
      </dl>
      <p className="text-[12.5px] text-ink2 mt-2.5 leading-snug">{hunterClass.tagline}</p>

      <Bar value={progressPercent} className="mt-5" />
      <div className="flex justify-between mt-2 text-[12.5px] text-ink2 tabular">
        <span>
          {currentLevelXp} / {nextLevelXpThreshold} XP
        </span>
        <span>{next ? `Rank ${theme.ranks[next.id].badge} no nível ${next.minLevel}` : 'Rank máximo'}</span>
      </div>

      <hr className="sys-rule my-5" />

      <div className="grid grid-cols-2 gap-x-6 gap-y-3.5">
        {STAT_ORDER.map((id) => {
          const pillar = theme.pillars[id];
          const xp = profile.pillarXp[id] || 0;
          const points = statPoints(xp);
          return (
            <div key={id} className="min-w-0" title={pillar.description}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-black tracking-[0.14em]" style={{ color: pillarColor(id) }}>
                  {STAT_ABBR[id]}
                </span>
                <span className="t-num text-[22px] text-ink">{points}</span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-ink3">
                <span className="truncate">{pillar.name}</span>
                <span className="tabular shrink-0">{xp % 100}/100</span>
              </div>
              <Bar value={xp % 100} color={pillarColor(id)} className="mt-1.5" />
            </div>
          );
        })}
        <div className="min-w-0 flex flex-col justify-center rounded-md border border-dashed border-accent/25 px-3 py-2">
          <div className="text-[11px] text-ink3 leading-snug">+1 ponto a cada 100 XP no atributo. Força rende +50% de XP.</div>
        </div>
      </div>
    </SystemWindow>
  );
};

/** Habilidades do caçador: liberadas pelo rank, com efeito real no jogo. */
export const SkillsPanel: React.FC<{ level: number }> = ({ level }) => {
  const { theme } = useTheme();
  return (
    <SystemWindow tone="purple" title="Habilidades" bodyClassName="p-4 pt-3">
      <ul className="divide-y divide-arcane/15">
        {HUNTER_SKILLS.map((skill) => {
          const unlocked = isSkillUnlocked(skill, level);
          const rank = theme.ranks[skill.unlockRank];
          return (
            <li key={skill.id} className={`flex items-start gap-3 py-3 ${unlocked ? '' : 'opacity-55'}`}>
              <span
                className={`mt-0.5 w-8 h-8 shrink-0 rounded-md border flex items-center justify-center text-[11px] font-black ${
                  unlocked ? 'border-arcane text-arcane bg-arcane/10 shadow-[0_0_10px_-2px_rgb(var(--arcane)/calc(0.9*var(--glow)))]' : 'border-line text-ink3'
                }`}
                aria-hidden="true"
              >
                {unlocked ? (skill.kind === 'Classe' ? 'CL' : 'P') : <Lock className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[14px] font-bold text-ink">[{skill.name}]</span>
                  <span className="text-[11px] text-ink3 shrink-0">{unlocked ? skill.kind : `Rank ${rank.badge}`}</span>
                </div>
                <div className={`text-[12.5px] font-semibold mt-0.5 ${unlocked ? 'text-arcane' : 'text-ink2'}`}>{skill.effect}</div>
                <div className="text-[12px] text-ink2 mt-0.5 leading-snug">{skill.description}</div>
              </div>
            </li>
          );
        })}
      </ul>
      {level < CLASS_AWAKEN_LEVEL && (
        <p className="text-[12px] text-ink2 mt-1 leading-snug">
          A classe desperta no nível {CLASS_AWAKEN_LEVEL} (Rank D), a partir do atributo que você mais treinar.
        </p>
      )}
    </SystemWindow>
  );
};

/** Quais ranks de missão o caçador pode aceitar agora. */
export const MissionAccessPanel: React.FC<{ level: number }> = ({ level }) => {
  const { theme } = useTheme();
  const risk = riskUnlockLevel(level);
  return (
    <SystemWindow tone="blue" title="Acesso a missões" bodyClassName="p-4 pt-3">
      <div className="grid grid-cols-6 gap-2">
        {MISSION_RANK_ORDER.map((r) => {
          const access = getMissionAccess(level, r);
          const info = theme.missionRanks[r];
          return (
            <div key={r} className="flex flex-col items-center gap-1.5" title={access.reason}>
              <span className={access.access === 'locked' ? 'opacity-35' : ''}>
                <RankBadge letter={r} color={access.access === 'locked' ? '#60759A' : info.color} />
              </span>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  access.access === 'open' ? 'text-ok' : access.access === 'risk' ? 'text-warn' : 'text-ink3'
                }`}
              >
                {access.access === 'open' ? 'Livre' : access.access === 'risk' ? 'Risco' : 'Bloq.'}
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-[12px] text-ink2 mt-3.5 leading-snug">
        Você aceita missões até um rank acima do seu. Dois ranks acima são <span className="text-warn font-semibold">missões de risco</span>
        {risk !== null ? `, liberadas a partir do nível ${risk}.` : '.'} Suba de rank com XP para liberar o resto.
      </p>
    </SystemWindow>
  );
};
