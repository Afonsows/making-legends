import React, { useState } from 'react';
import { Mission } from '../../core/types';
import { useTheme } from '../../theme/ThemeContext';
import { getDefaultRyoReward } from '../../core/ryoEngine';
import { missionGrantKey } from '../../state/useHabitStore';
import { useUserStore } from '../../state/useUserStore';
import { useMissionRankStatus } from '../../state/rankSelectors';
import { RANK_RULES } from '../../core/ranks';
import { getTodayString } from '../../core/dateUtils';
import { sceneForMission, templateForMission } from '../../core/missionTemplates';
import { PHYSICAL_PILLAR, PHYSICAL_XP_BONUS_PCT } from '../../core/xpEngine';
import { CheckButton, RankBadge, Sheet, pillarColor } from '../ui/kit';
import { MissionScene } from './MissionScene';
import { tipForMission } from '../../core/tips';
import { ArrowDown, ArrowUp, Check, ChevronRight, LifeBuoy, Pencil, Trash2 } from 'lucide-react';
import { StuckHabitSheet } from './StuckHabitSheet';

interface MissionCardProps {
  mission: Mission;
  onToggle: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  /** Pergunta de confirmação antes de excluir/retirar. */
  deleteConfirm?: string;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  isDragging?: boolean;
}

export const TIME_LABEL: Record<Mission['timeOfDay'], string> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
  evening: 'Noite',
  anytime: 'Livre',
};

/**
 * Linha de missão: cena animada, título e recompensa. Marcar é um toque na caixa;
 * tocar na linha abre a janela da missão (cena grande, instruções e ficha).
 */
export const MissionCard: React.FC<MissionCardProps> = ({
  mission,
  onToggle,
  onEdit,
  onDelete,
  deleteConfirm,
  onMoveUp,
  onMoveDown,
  canMoveUp = false,
  canMoveDown = false,
  draggable = false,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop,
  isDragging = false,
}) => {
  const { getPillar, getMissionRankInfo } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [isStuckOpen, setIsStuckOpen] = useState(false);

  const pillar = getPillar(mission.pillarId);
  // Ranks 2.0: o rank que vale (catálogo pela medida; livre, até o rank do atributo)
  const rankStatus = useMissionRankStatus(mission);
  const rankInfo = getMissionRankInfo(rankStatus.rank);
  const done = mission.isCompletedToday;
  const scene = sceneForMission(mission);
  const template = templateForMission(mission);
  const isPhysical = mission.pillarId === PHYSICAL_PILLAR;

  // Depois de concluída, mostra o valor realmente creditado (com bônus)
  const grant = useUserStore((s) => (done ? s.profile.grants?.[missionGrantKey(mission.id, getTodayString())] : undefined));
  const shownXp = grant ? grant.xp : rankStatus.xp;
  const shownRyo = grant ? grant.ryo : mission.ryoReward || rankInfo.ryoReward || getDefaultRyoReward(mission.rank);

  const handleDelete = () => {
    if (window.confirm(deleteConfirm || `Excluir o hábito "${mission.title}"?`)) {
      setIsOpen(false);
      onDelete?.();
    }
  };

  const description = mission.description || template?.description;
  const completedDays = useUserStore((s) => Object.values(s.profile.dayLog || {}).filter((d) => d.completed).length);
  const tip = isOpen ? tipForMission(mission.pillarId, completedDays, getTodayString()) : null;

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={onDrop}
      className={`transition-opacity ${isDragging ? 'opacity-40' : ''}`}
    >
      <div className="flex items-center gap-3 px-3.5 py-3 cursor-pointer select-none" onClick={() => setIsOpen(true)}>
        <CheckButton
          checked={done}
          label={done ? `Desmarcar ${mission.title}` : `Concluir ${mission.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
        />

        <div className={`scene-box w-14 h-11 shrink-0 ${done ? 'opacity-50' : ''}`} aria-hidden="true">
          <MissionScene scene={scene} done={done} compact />
        </div>

        <div className="min-w-0 flex-1">
          <div className={`text-[15px] font-semibold leading-snug ${done ? 'text-ink3 line-through' : 'text-ink'}`}>
            {mission.title}
          </div>
          <div className="flex items-center gap-1.5 mt-1 text-xs text-ink2">
            <RankBadge letter={rankStatus.rank} color={rankInfo.color} size="sm" className={done ? 'opacity-50' : ''} />
            <span className="font-bold tracking-wider shrink-0" style={{ color: pillarColor(mission.pillarId), opacity: done ? 0.5 : 1 }}>
              {pillar.categoryLabel}
            </span>
            {!done && rankStatus.tag !== 'open' ? (
              <span
                title={rankStatus.reason}
                className={`shrink-0 text-[10.5px] font-bold uppercase tracking-wider ${
                  rankStatus.tag === 'trial' ? 'text-gold' : rankStatus.tag === 'challenge' ? 'text-warn' : 'text-ink3'
                }`}
              >
                · {rankStatus.tag === 'trial' ? 'Prova' : rankStatus.tag === 'challenge' ? 'Desafio' : rankStatus.tag === 'used' ? 'Desafio usado' : 'Bloqueada'}
              </span>
            ) : (
              <span className="truncate">· {TIME_LABEL[mission.timeOfDay]}</span>
            )}
          </div>
        </div>

        <div className="shrink-0 text-right">
          <div className={`text-[13px] font-bold tabular ${done ? 'text-ok' : 'text-ink2'}`}>+{shownXp} XP</div>
          {isPhysical && !done && <div className="text-[10.5px] font-semibold text-gold">+{PHYSICAL_XP_BONUS_PCT}%</div>}
        </div>
        <ChevronRight className="w-4 h-4 shrink-0 text-ink3" aria-hidden="true" />
      </div>

      <Sheet isOpen={isOpen} onClose={() => setIsOpen(false)} title={mission.title} subtitle={`Missão Rank ${rankStatus.rank} · ${pillar.name}${rankStatus.isCatalog ? ' · catálogo' : ''}`}>
        <div className="space-y-4">
          {(rankStatus.tag !== 'open' || rankStatus.capped) && (
            <div
              className={`rounded-md border p-3 text-[12.5px] leading-snug ${
                rankStatus.tag === 'trial'
                  ? 'border-gold/60 bg-gold/5 text-gold'
                  : rankStatus.tag === 'challenge'
                    ? 'border-warn/60 bg-warn/5 text-ink'
                    : 'border-line text-ink2'
              }`}
            >
              {rankStatus.capped
                ? `Missão livre acima do seu rank neste atributo: paga como Rank ${rankStatus.rank}. Para subir, use uma missão do catálogo.`
                : rankStatus.tag === 'challenge'
                  ? `Desafio de rank: +${RANK_RULES.prChallenge} Pontos de Rank, bônus de XP e Ouro. Opcional: fica fora da meta do dia. 1 por semana neste atributo.`
                  : rankStatus.reason}
            </div>
          )}
          <div className="scene-box">
            <MissionScene scene={scene} done={done} />
            {done && (
              <span className="absolute top-2 right-2 chip !h-6 !text-ok !border-ok/60 bg-black/40">
                <Check className="w-3.5 h-3.5" /> Concluída hoje
              </span>
            )}
          </div>

          <div className="rounded-md border border-accent/30 bg-accent/[0.04] p-4 space-y-3">
            <div className="t-label !text-accent">Instruções</div>
            {description && <p className="text-[14px] text-ink leading-relaxed">{description}</p>}
            {template && template.steps.length > 0 && (
              <ol className="space-y-1.5 text-[13.5px] text-ink2 list-decimal pl-5">
                {template.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            )}
            {template && template.specs.length > 0 && (
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1">
                {template.specs.map((spec) => (
                  <li key={spec.label} className="text-[13px]">
                    <span className="text-ink3">{spec.label}: </span>
                    <span className="font-bold text-ink">{spec.value}</span>
                  </li>
                ))}
              </ul>
            )}
            {template?.tip && <p className="text-[12.5px] text-ink2 border-t border-accent/15 pt-2.5">Dica: {template.tip}</p>}
            {!description && !template && (
              <p className="text-[13px] text-ink2">Sem instruções. Use "Editar" para descrever como cumprir esta missão.</p>
            )}
          </div>

          {tip && (
            <div className="rounded-md border border-arcane/40 bg-arcane/5 p-3.5">
              <div className="t-label !text-arcane">Dica do Sistema · {tip.title}</div>
              <p className="text-[13px] text-ink mt-1.5 leading-relaxed">{tip.wisdom}</p>
              <p className="text-[12.5px] text-ink2 mt-1.5">Ação: {tip.actionTip}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
            <span className="inline-flex items-center gap-1.5">
              <RankBadge letter={rankStatus.rank} color={rankInfo.color} size="sm" />
              <span className="text-ink2">{rankInfo.recommendedTime}</span>
            </span>
            <span className="font-bold text-accent tabular">
              +{shownXp} XP{isPhysical && !done ? ` (+${PHYSICAL_XP_BONUS_PCT}% de Força)` : ''}
            </span>
            <span className="font-bold text-gold tabular">+{shownRyo} Ouro</span>
            <span className="text-ink3">{TIME_LABEL[mission.timeOfDay]}</span>
          </div>

          <button
            type="button"
            className={`btn w-full ${done ? 'btn-ghost' : rankStatus.tag === 'trial' ? 'btn-gold' : 'btn-primary'}`}
            onClick={onToggle}
            disabled={!done && (rankStatus.tag === 'locked' || rankStatus.tag === 'used')}
          >
            {done ? 'Desmarcar missão' : rankStatus.tag === 'trial' ? 'Concluir a Missão de Prova' : rankStatus.tag === 'challenge' ? 'Concluir o desafio' : 'Concluir missão'}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm w-full"
            onClick={() => {
              setIsOpen(false);
              setIsStuckOpen(true);
            }}
          >
            <LifeBuoy className="w-4 h-4" />
            Travei neste hábito
          </button>

          {(onEdit || onDelete || onMoveUp || onMoveDown) && (
            <div className="flex items-center gap-2">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onEdit();
                  }}
                  className="btn btn-ghost btn-sm"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar
                </button>
              )}
              {onDelete && (
                <button type="button" onClick={handleDelete} className="btn btn-ghost btn-sm">
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </button>
              )}
              {(onMoveUp || onMoveDown) && (
                <div className="flex items-center gap-1 ml-auto">
                  <button type="button" onClick={onMoveUp} disabled={!canMoveUp} className="icon-btn !w-9 !h-9 border border-line disabled:opacity-30" aria-label="Mover para cima">
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={onMoveDown} disabled={!canMoveDown} className="icon-btn !w-9 !h-9 border border-line disabled:opacity-30" aria-label="Mover para baixo">
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </Sheet>
      {isStuckOpen && <StuckHabitSheet mission={mission} isOpen={isStuckOpen} onClose={() => setIsStuckOpen(false)} />}
    </div>
  );
};
