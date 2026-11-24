import React, { useState } from 'react';
import { ChevronRight, Lock, Pencil } from 'lucide-react';
import { useUserStore } from '../../state/useUserStore';
import { UserProfile } from '../../core/types';
import { getLevelProgress } from '../../core/xpEngine';
import {
  CLASS_AWAKEN_LEVEL,
  HUNTER_SKILLS,
  MISSION_RANK_ORDER,
  STAT_ABBR,
  STAT_ORDER,
  CLASS_CHANGE_WINDOW_DAYS,
  CLASS_CHANGES_PER_WINDOW,
  classChangeStatus,
  getHunterClass,
  getMissionAccess,
  resolveHunterClass,
  selectableClasses,
  isSkillUnlocked,
  nextHunterRank,
  riskUnlockLevel,
  statPoints,
} from '../../core/hunter';
import { useTheme } from '../../theme/ThemeContext';
import { Bar, RankBadge, Sheet, SystemWindow, pillarColor } from '../ui/kit';
import { HunterAvatar } from '../ui/HunterLook';
import { useAchievements } from './Achievements';

/** Escolha do título (conquistas desbloqueadas) exibido sob o nome. */
const TitlePickerSheet: React.FC<{ isOpen: boolean; onClose: () => void; current?: string }> = ({ isOpen, onClose, current }) => {
  const achievements = useAchievements();
  const setAppearance = useUserStore((s) => s.setAppearance);
  const unlocked = achievements.filter((a) => a.unlocked);
  const locked = achievements.filter((a) => !a.unlocked).slice(0, 4);
  const pick = (id: string) => {
    setAppearance({ title: id });
    onClose();
  };
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="Título" subtitle="Cada conquista vira um título. Escolha o que aparece sob o seu nome.">
      {unlocked.length === 0 ? (
        <p className="text-[13px] text-ink2">Nenhum título ainda. Cumpra a meta do dia por 3 dias seguidos para ganhar o primeiro.</p>
      ) : (
        <ul className="space-y-2">
          {unlocked.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => pick(a.id)}
                className={`w-full text-left rounded-md border px-3.5 py-2.5 ${current === a.id ? 'border-gold bg-gold/10' : 'border-line hover:border-gold/60'}`}
              >
                <div className="text-[14px] font-bold text-gold">[{a.title}]</div>
                <div className="text-[12px] text-ink2 mt-0.5">{a.description}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
      {current && (
        <button type="button" className="btn btn-ghost btn-sm w-full mt-3" onClick={() => pick('')}>
          Não mostrar título
        </button>
      )}
      {locked.length > 0 && (
        <div className="mt-4">
          <div className="t-label">Próximos títulos</div>
          <ul className="mt-2 space-y-1 text-[12.5px] text-ink3">
            {locked.map((a) => (
              <li key={a.id}>
                [{a.title}] — {a.description} ({a.current}/{a.target})
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
};

/** Escolha da classe: lista com bônus, a sugerida pelo atributo e o limite de trocas. */
const ClassPickerSheet: React.FC<{ profile: UserProfile; isOpen: boolean; onClose: () => void }> = ({ profile, isOpen, onClose }) => {
  const { theme } = useTheme();
  const chooseHunterClass = useUserStore((s) => s.chooseHunterClass);
  const [error, setError] = useState<string | null>(null);
  const choice = profile.avatarConfig.classChoice || '';
  const current = resolveHunterClass(profile.level, profile.pillarXp, choice);
  const suggested = getHunterClass(profile.level, profile.pillarXp);
  const status = classChangeStatus(profile.avatarConfig.classChanges);
  const options = selectableClasses(profile.level);

  const pick = (id: string) => {
    if (id === choice) return onClose();
    const result = chooseHunterClass(id);
    if (!result.ok) return setError(result.reason || 'Não foi possível trocar agora.');
    setError(null);
    onClose();
  };

  const nextDate = status.nextAvailableAt
    ? new Date(status.nextAvailableAt).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
    : null;

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Classe"
      subtitle={`Você pode trocar ${CLASS_CHANGES_PER_WINDOW} vezes a cada ${CLASS_CHANGE_WINDOW_DAYS} dias. ${
        status.remaining > 0 ? `Trocas disponíveis agora: ${status.remaining}.` : `Próxima troca em ${nextDate}.`
      }`}
    >
      <ul className="space-y-2">
        {options.map((c) => {
          const isCurrent = c.id === current.id;
          const isSuggested = c.id === suggested.id;
          const stat = c.stat ? theme.pillars[c.stat] : null;
          return (
            <li key={c.id}>
              <button
                type="button"
                disabled={!isCurrent && status.remaining <= 0}
                onClick={() => pick(isSuggested && !choice ? '' : c.id)}
                className={`w-full text-left rounded-md border px-3.5 py-3 transition-colors disabled:opacity-40 ${
                  isCurrent ? 'border-arcane bg-arcane/10 shadow-[0_0_14px_-4px_rgb(var(--arcane)/calc(0.9*var(--glow)))]' : 'border-line hover:border-arcane/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-bold text-ink">{c.name}</span>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-arcane">
                    {isCurrent ? 'Atual' : isSuggested ? 'Sugerida' : ''}
                  </span>
                </div>
                <div className="text-[12.5px] font-semibold text-arcane mt-0.5">
                  +{c.bonusPct}% de XP {stat ? `em ${stat.name}` : 'em todos os atributos'}
                </div>
                <div className="text-[12px] text-ink2 mt-0.5 leading-snug">{c.tagline}</div>
              </button>
            </li>
          );
        })}
      </ul>
      {choice && (
        <button
          type="button"
          className="btn btn-ghost btn-sm w-full mt-3"
          disabled={status.remaining <= 0}
          onClick={() => pick('')}
        >
          Voltar à classe sugerida ({suggested.name})
        </button>
      )}
      {error && <p className="text-[12.5px] text-danger mt-3">{error}</p>}
      <p className="text-[12px] text-ink3 mt-3 leading-snug">
        A sugerida segue o atributo que você mais treina. Escolhendo uma classe, ela fica fixa até você trocar de novo.
      </p>
    </Sheet>
  );
};

/** Janela de status: nome, nível, classe, rank e os cinco atributos. */
export const StatusPanel: React.FC<{ profile: UserProfile; onEditProfile: () => void }> = ({ profile, onEditProfile }) => {
  const { theme, getRankByLevel } = useTheme();
  const rank = getRankByLevel(profile.level);
  const hunterClass = resolveHunterClass(profile.level, profile.pillarXp, profile.avatarConfig.classChoice);
  const [isClassOpen, setIsClassOpen] = useState(false);
  const [isTitleOpen, setIsTitleOpen] = useState(false);
  const achievements = useAchievements();
  const title = achievements.find((a) => a.id === profile.avatarConfig.title && a.unlocked);
  const canPickClass = profile.level >= CLASS_AWAKEN_LEVEL;
  const { currentLevel, currentLevelXp, nextLevelXpThreshold, progressPercent } = getLevelProgress(profile.totalXp);
  const next = nextHunterRank(profile.level);

  return (
    <SystemWindow tone="blue" title="Status" bodyClassName="p-5 pt-4">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onEditProfile}
          aria-label="Editar perfil e avatar"
          className="relative w-16 h-16 shrink-0"
        >
          <HunterAvatar size={64} profile={profile} />
          <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-md bg-accent text-onaccent flex items-center justify-center border-2 border-surface">
            <Pencil className="w-3 h-3" />
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="t-label">Nome</div>
          <h2 className="text-xl font-bold text-ink truncate leading-tight mt-1">{profile.name}</h2>
          <button type="button" onClick={() => setIsTitleOpen(true)} className="mt-1 text-[12.5px] font-bold text-gold truncate max-w-full text-left">
            {title ? `[${title.title}]` : achievements.some((a) => a.unlocked) ? 'Escolher título' : 'Sem título ainda'}
          </button>
          <TitlePickerSheet isOpen={isTitleOpen} onClose={() => setIsTitleOpen(false)} current={profile.avatarConfig.title} />
        </div>
        <div className="text-right shrink-0">
          <div className="t-label">Nível</div>
          <div className="t-num text-[44px] mt-1 sys-glow">{currentLevel}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-5">
        <button
          type="button"
          disabled={!canPickClass}
          onClick={() => setIsClassOpen(true)}
          className="text-left rounded-md border border-arcane/40 bg-arcane/5 px-3 py-2.5 min-w-0 hover:border-arcane disabled:hover:border-arcane/40"
          aria-label={canPickClass ? `Classe: ${hunterClass.name}. Trocar classe` : 'Classe ainda não despertou'}
        >
          <span className="t-label !text-arcane flex items-center justify-between">
            Classe {canPickClass && <ChevronRight className="w-3.5 h-3.5" />}
          </span>
          <span className="block text-[15px] font-bold text-ink mt-1.5 truncate">{hunterClass.name}</span>
        </button>
        <div className="rounded-md border border-line px-3 py-2.5 flex items-center gap-2.5 min-w-0" style={{ borderColor: `${rank.titleColor}66` }}>
          <RankBadge letter={rank.badge} color={rank.titleColor} />
          <div className="min-w-0">
            <div className="t-label">Rank</div>
            <div className="text-[13px] font-bold text-ink mt-1 truncate">{rank.reading}</div>
          </div>
        </div>
      </div>
      <p className="text-[12.5px] text-ink2 mt-2.5 leading-snug">
        {hunterClass.tagline}
        {canPickClass && !profile.avatarConfig.classChoice && ' (sugerida pelo seu atributo mais treinado — toque para escolher)'}
      </p>
      <ClassPickerSheet profile={profile} isOpen={isClassOpen} onClose={() => setIsClassOpen(false)} />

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
