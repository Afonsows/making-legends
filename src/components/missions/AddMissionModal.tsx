import React, { useState, useEffect } from 'react';
import { Mission, TimeOfDay } from '../../core/types';
import { PillarId, MissionRank } from '../../theme/types';
import { useTheme } from '../../theme/ThemeContext';
import { useUserStore } from '../../state/useUserStore';
import {
  ATTRIBUTE_LABEL,
  QUEST_CATALOG,
  RANK_LETTERS,
  RANK_RULES,
  questAccess,
  questActivity,
  questRankFor,
  questTitle,
  rankIdx,
  tierLabel,
} from '../../core/ranks';
import { TemplatePicker } from './TemplatePicker';
import { X, Sparkles, Plus, Edit3 } from 'lucide-react';
import { SystemFrame } from '../ui/SystemFrame';

interface AddMissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Devolve o id da missão criada (para gravar a especificação do catálogo). */
  onSave: (data: Omit<Mission, 'id' | 'isCompletedToday' | 'completedDates' | 'order' | 'createdAt'>) => string | void;
  initialData?: Mission | null;
}

export const AddMissionModal: React.FC<AddMissionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
}) => {
  const { theme, getPillar, getMissionRankInfo } = useTheme();

  const [title, setTitle] = useState(initialData?.title || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [pillarId, setPillarId] = useState<PillarId>(initialData?.pillarId || 'taijutsu');
  // Ranks 2.0: cada atributo tem o seu rank
  const attrRanks = useUserStore((s) => s.profile.attributeRanks);
  const existingSpec = useUserStore((s) => (initialData ? s.profile.questSpecs?.[initialData.id] : undefined));
  const setQuestSpec = useUserStore((s) => s.setQuestSpec);
  const attrRank: MissionRank = attrRanks?.[pillarId] || 'E';
  const [rank, setRank] = useState<MissionRank>(() => initialData?.rank || 'E');
  /** Missão livre vale até o rank do atributo; uma já existente acima continua (paga como o rank do atributo). */
  const isRankSelectable = (r: MissionRank) => r === initialData?.rank || rankIdx(r) <= rankIdx(attrRank);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(initialData?.timeOfDay || 'morning');

  // Catálogo: atividade + quantidade → rank da missão
  const startsCatalog = initialData ? Boolean(existingSpec && questActivity(existingSpec.activityId)) : true;
  const [mode, setMode] = useState<'catalog' | 'free'>(startsCatalog ? 'catalog' : 'free');
  const [activityId, setActivityId] = useState<string>(existingSpec?.activityId || '');
  const [amount, setAmount] = useState<string>(existingSpec?.amount !== undefined ? String(existingSpec.amount) : '');
  const activity = questActivity(activityId);
  const amountNum = amount === '' ? undefined : Number(amount.replace(',', '.'));
  const catalogRank = activity ? questRankFor(activity.id, amountNum) : null;
  const catalogAccess = catalogRank ? questAccess(attrRank, catalogRank, true) : null;
  const pickActivity = (id: string) => {
    const a = questActivity(id);
    setActivityId(id);
    if (!a) return;
    if (a.tiers) {
      // Sugere a medida do rank do atributo (ou a mais próxima abaixo)
      let suggestion: number | null = null;
      for (let i = rankIdx(attrRank); i >= 0 && suggestion === null; i--) suggestion = a.tiers[i] ?? null;
      if (suggestion === null) suggestion = a.tiers.find((t) => t !== null) ?? null;
      setAmount(suggestion !== null ? String(suggestion) : '');
    } else setAmount('');
  };

  // Sincroniza o formulário sempre que o modal abre ou initialData muda
  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || '');
      setDescription(initialData.description || '');
      setPillarId(initialData.pillarId || 'taijutsu');
      setRank(initialData.rank || 'D');
      setTimeOfDay(initialData.timeOfDay || 'morning');
    } else {
      setTitle('');
      setDescription('');
      setPillarId('taijutsu');
      setRank('E');
      setTimeOfDay('morning');
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const effectiveRank: MissionRank = mode === 'catalog' ? catalogRank || 'E' : rank;
  const currentRankInfo = theme.missionRanks[effectiveRank] || theme.missionRanks.D;
  const catalogReady = Boolean(activity && catalogRank && catalogAccess && catalogAccess.access !== 'locked');
  const canSave = mode === 'catalog' ? catalogReady : Boolean(title.trim());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    const finalTitle = mode === 'catalog' ? (title.trim() && title.trim() !== questTitle(existingSpec?.activityId || '', existingSpec?.amount) ? title.trim() : questTitle(activityId, amountNum)) : title.trim();
    const spec = mode === 'catalog' ? { activityId, ...(amountNum !== undefined ? { amount: amountNum } : {}) } : null;
    // Na edição, a especificação vai antes: a recompensa de hoje é refeita com o rank novo
    if (initialData && (spec || existingSpec)) setQuestSpec(initialData.id, spec);

    const result = onSave({
      title: finalTitle,
      description: description.trim() || (mode === 'catalog' && activity ? `${activity.label} · missão de Rank ${effectiveRank} do catálogo` : undefined),
      pillarId: mode === 'catalog' && activity ? activity.pillarId : pillarId,
      rank: effectiveRank,
      xpReward: currentRankInfo.xpReward,
      ryoReward: currentRankInfo.ryoReward,
      timeOfDay,
      isCustom: initialData ? (initialData.isCustom ?? true) : true,
    });
    if (!initialData && spec && typeof result === 'string') setQuestSpec(result, spec);

    onClose();
  };

  const ranksList: MissionRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
  const pillarsList: PillarId[] = ['taijutsu', 'ninjutsu', 'chakra', 'espirito', 'genjutsu'];

  return (
    <div className="modal-overlay z-[100] bg-black/85 animate-in fade-in duration-200">
      <div className="sys-window sys-blue w-full max-w-lg flex flex-col modal-panel my-auto z-[101]">
<div className="sys-bg" aria-hidden="true" />
<SystemFrame />

        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-shinobi-border bg-shinobi-bg/60">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-shinobi-crimson/20 border border-shinobi-crimson/40 flex items-center justify-center text-shinobi-crimson">
              {initialData ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </div>
            <h3 className="font-cinzel font-bold text-slate-100 text-base">
              {initialData ? 'Editar missão' : 'Nova missão'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>        {/* Formulário com Scroll Interno */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {/* Catálogo ou missão livre */}
          <div className="grid grid-cols-2 gap-2">
            {([
              ['catalog', 'Catálogo', 'O rank sai da medida. Sobe de rank.'],
              ['free', 'Livre', `Vale até o rank do atributo. ${RANK_RULES.prFree} PR.`],
            ] as const).map(([id, label, hint]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`p-2.5 rounded-xl border text-left transition-all ${mode === id ? 'border-shinobi-gold bg-slate-950' : 'border-slate-800 bg-slate-950/60 text-slate-400'}`}
              >
                <div className={`text-xs font-bold ${mode === id ? 'text-shinobi-gold' : ''}`}>{label}</div>
                <div className="text-[10.5px] text-slate-400 mt-0.5 leading-snug">{hint}</div>
              </button>
            ))}
          </div>

          {/* Seleção de Pilar */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1.5">
              Atributo treinado
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {pillarsList.map((pId) => {
                const pillar = getPillar(pId);
                const isSelected = pillarId === pId;
                return (
                  <button
                    key={pId}
                    type="button"
                    onClick={() => {
                      setPillarId(pId);
                      if (activity && activity.pillarId !== pId) setActivityId('');
                    }}
                    className={`p-2 rounded-xl border text-xs flex items-center gap-1.5 transition-all text-left ${
                      isSelected
                        ? 'border-opacity-100 bg-slate-950 font-bold'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                    }`}
                    style={{
                      borderColor: isSelected ? pillar.color : undefined,
                      color: isSelected ? pillar.color : undefined,
                    }}
                  >
                    <span>{pillar.badgeIcon}</span>
                    <span className="truncate">{pillar.name}</span>
                    <span className="ml-auto text-[10px] font-mono opacity-80">{attrRanks?.[pId] || 'E'}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              {ATTRIBUTE_LABEL[pillarId]}: Rank {attrRank}. Missões do seu rank dão {RANK_RULES.prOwn} PR; um rank acima é desafio (1 por semana); dois acima, bloqueada.
            </p>
          </div>

          {mode === 'catalog' ? (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-200 mb-1.5">Atividade</label>
                <div className="flex flex-wrap gap-1.5">
                  {QUEST_CATALOG.filter((q) => q.pillarId === pillarId).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => pickActivity(q.id)}
                      className={`chip !h-8 ${activityId === q.id ? 'chip-on' : ''}`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              {activity && (
                <>
                  {activity.unit && (
                    <label className="block">
                      <span className="block text-xs font-bold text-slate-200 mb-1">Quanto ({activity.unit})</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step={activity.step || 1}
                        min={0}
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-shinobi-crimson"
                      />
                    </label>
                  )}
                  {/* Régua: a medida mínima de cada rank e o acesso do atributo */}
                  <div className="grid grid-cols-6 gap-1.5">
                    {RANK_LETTERS.map((r) => {
                      const label = tierLabel(activity, r);
                      const acc = questAccess(attrRank, r, true).access;
                      const info = getMissionRankInfo(r);
                      const isCurrent = catalogRank === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          disabled={!label || !activity.tiers}
                          onClick={() => activity.tiers?.[rankIdx(r)] != null && setAmount(String(activity.tiers[rankIdx(r)]))}
                          className={`rounded-lg border py-1.5 text-center transition-all disabled:opacity-25 ${isCurrent ? 'bg-slate-950 scale-105' : 'border-slate-800 bg-slate-950/60'}`}
                          style={{ borderColor: isCurrent ? info.color : undefined }}
                        >
                          <div className="text-xs font-mono font-bold" style={{ color: info.color }}>
                            {r}
                            {acc === 'locked' ? ' 🔒' : acc === 'challenge' ? ' ⚔️' : ''}
                          </div>
                          <div className="text-[9.5px] text-slate-400 tabular truncate px-0.5">{label || '—'}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div
                    className={`text-[11.5px] leading-snug p-2.5 rounded-lg border ${
                      !catalogRank
                        ? 'border-slate-700 text-slate-400'
                        : catalogAccess?.access === 'locked'
                          ? 'border-rose-500/50 text-rose-300'
                          : catalogAccess?.access === 'challenge'
                            ? 'border-amber-400/60 text-amber-200'
                            : 'border-emerald-500/40 text-emerald-200'
                    }`}
                  >
                    {!catalogRank
                      ? 'Abaixo do mínimo do Rank E para esta atividade.'
                      : `${questTitle(activity.id, amountNum)} · Rank ${catalogRank}. ${
                          catalogAccess?.access === 'challenge'
                            ? `Desafio de rank: ${RANK_RULES.prChallenge} PR, +${RANK_RULES.challengeXpBonusPct}% de XP e +${RANK_RULES.challengeRyoBonusPct}% de Ouro, 1 por semana. Fica fora da meta do dia.`
                            : catalogAccess?.access === 'locked'
                              ? catalogAccess.reason + '.'
                              : `${rankIdx(catalogRank) === rankIdx(attrRank) ? RANK_RULES.prOwn : RANK_RULES.prBelow} PR por dia feito.`
                        }`}
                  </div>
                </>
              )}

              <label className="block">
                <span className="block text-xs font-bold text-slate-200 mb-1">Nome (opcional)</span>
                <input
                  type="text"
                  placeholder={activity ? questTitle(activity.id, amountNum) : 'Escolha uma atividade'}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-shinobi-crimson transition-colors"
                />
              </label>
            </div>
          ) : (
            <>
          {/* Modelos prontos (só ao criar) */}
          {!initialData && (
            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1.5">Modelos prontos</label>
              <TemplatePicker
                selectedTitle={title}
                onPick={(t) => {
                  setTitle(t.title);
                  setDescription(t.description);
                  setPillarId(t.pillarId);
                  const cap = attrRanks?.[t.pillarId] || 'E';
                  setRank(rankIdx(t.rank) > rankIdx(cap) ? cap : t.rank);
                  setTimeOfDay(t.timeOfDay);
                }}
              />
            </div>
          )}

          {/* Título da Missão */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1">
              Nome da Missão / Hábito *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Treino de Força, 20 páginas de leitura, 45min Deep Work..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-shinobi-crimson transition-colors"
            />
          </div>

          {/* Seleção de Rank / Dificuldade */}
          <div>
            <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
              <label className="block text-xs font-bold text-slate-200">
                Esforço (rank)
              </label>
              <div className="flex items-center gap-2 text-xs font-mono font-bold">
                <span style={{ color: currentRankInfo.color }}>
                  +{currentRankInfo.xpReward} XP
                </span>
                <span className="text-amber-300">
                  🪙 +{currentRankInfo.ryoReward} Ouro
                </span>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {ranksList.map((r) => {
                const rInfo = getMissionRankInfo(r);
                const isSelected = rank === r;
                const selectable = isRankSelectable(r);
                return (
                  <button
                    key={r}
                    type="button"
                    disabled={!selectable}
                    aria-label={`Rank ${r}${selectable ? '' : ' — bloqueado'}`}
                    onClick={() => setRank(r)}
                    className={`py-2 rounded-lg text-xs font-mono font-bold border transition-all disabled:opacity-30 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'border-opacity-100 bg-slate-950 scale-105'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                    }`}
                    style={{
                      borderColor: isSelected ? rInfo.color : undefined,
                      color: isSelected ? rInfo.color : undefined,
                    }}
                  >
                    {selectable ? r : `${r} 🔒`}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] mt-2 leading-snug text-slate-400">
              {rankIdx(rank) > rankIdx(attrRank)
                ? `Acima do seu Rank ${attrRank} neste atributo: paga como Rank ${attrRank}. Para subir de rank, use o catálogo.`
                : `Missão livre vale até o Rank ${attrRank} deste atributo e dá ${RANK_RULES.prFree} PR. Para subir de rank, use o catálogo.`}
            </p>
          </div>
            </>
          )}

          {/* Descrição Opcional */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1">
              Instruções de Execução (Opcional)
            </label>
            <textarea
              rows={2}
              placeholder="Detalhes específicos para não abrir margem para desculpas..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-shinobi-crimson transition-colors resize-none"
            />
          </div>

          {/* Horário do Dia */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1.5">
              Janela de Horário Recomendada
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'morning', label: 'Manhã', icon: '🌅' },
                { id: 'afternoon', label: 'Tarde', icon: '☀️' },
                { id: 'evening', label: 'Noite', icon: '🌙' },
                { id: 'anytime', label: 'Livre', icon: '⚡' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTimeOfDay(t.id as TimeOfDay)}
                  className={`py-2 px-1 rounded-xl text-xs flex flex-col sm:flex-row items-center justify-center gap-1 border transition-all ${
                    timeOfDay === t.id
                      ? 'border-shinobi-gold bg-slate-950 text-shinobi-gold font-bold '
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>{t.icon}</span>
                  <span className="text-[11px]">{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer com Botões de Ação Fixos */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-950 flex items-center justify-end gap-3 flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-slate-400 hover:text-slate-200 rounded-xl transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSave}
            className="disabled:opacity-40 px-5 py-2.5 bg-shinobi-crimson text-onaccent text-xs font-bold rounded-xl hover:opacity-95 transition-all flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{initialData ? 'Salvar Alterações' : 'Aceitar missão'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
