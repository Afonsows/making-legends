import React, { useState, useEffect } from 'react';
import { useToolStore, bookSummariesList, TOOL_LIMITS, TOOL_REWARDS } from '../../state/useToolStore';
import { useUserStore } from '../../state/useUserStore';
import { useTheme } from '../../theme/ThemeContext';
import { soundFx } from '../../utils/audio';
import { getTodayString } from '../../core/dateUtils';
import {
  Utensils,
  Timer,
  BookOpen,
  Wind,
  Lock,
  Dumbbell,
  Moon,
  Droplet,
  Plus,
  Play,
  Pause,
  RotateCcw,
  Check,
  Sparkles,
  ChevronRight,
  Flame,
  NotebookPen
} from 'lucide-react';
import { MindfulnessTrack } from './MindfulnessTrack';
import { JournalTool } from './JournalTool';
import { Segmented } from '../ui/kit';
import { usePremiumGate } from '../../state/billingSelectors';
import { useBillingStore } from '../../state/useBillingStore';
import { reasonText, toolFeature } from '../../core/billing';

type ActiveTool = 'nutrition' | 'pomodoro' | 'books' | 'meditation' | 'seallock' | 'workout' | 'body' | 'journal' | null;

const TOOL_SHORT_LABEL: Record<string, string> = {
  nutrition: 'Nutrição',
  pomodoro: 'Foco',
  books: 'Leituras',
  meditation: 'Meditação',
  seallock: 'Bloqueio',
  workout: 'Treino',
  body: 'Corpo',
  journal: 'Diário',
};

export const ToolsHub: React.FC = () => {
  const {
    nutritionLogs,
    currentCalorieTarget,
    currentProteinTarget,
    addMeal,
    setNutritionTargets,
    pomodoroSessionsCompletedToday,
    pomodoro,
    setPomodoroPreset,
    startPomodoro,
    pausePomodoro,
    resetPomodoro,
    completePomodoroIfDue,
    countRewardedToday,
    meditationMinutesToday,
    logMeditationSession,
    sealLockActive,
    sealEndsAt,
    setSealLock,
    completeSealIfDue,
    bodyJournal,
    addWaterGlass,
    removeWaterGlass,
    logSleep,
    trainingLogs,
    addTrainingLog
  } = useToolStore();

  const { pushToast } = useUserStore();
  const { theme } = useTheme();

  const gate = usePremiumGate();
  const toolLocked = (id: string | null) => {
    const feature = id ? toolFeature(id) : null;
    return feature !== null && gate.locked(feature);
  };
  // No plano grátis o Arsenal abre numa ferramenta liberada
  const [activeTool, setActiveTool] = useState<ActiveTool>(() => (toolLocked('nutrition') ? 'body' : 'nutrition'));
  const activeLocked = toolLocked(activeTool);
  const lockedFeature = activeLocked && activeTool ? toolFeature(activeTool) : null;
  // Ferramenta paga no plano grátis: nada do conteúdo dela aparece
  const shownTool: ActiveTool | null = activeLocked ? null : activeTool;
  const openPaywall = useBillingStore((s) => s.openPaywall);

  // Pomodoro guardado na store com horário de término: não se perde ao trocar de aba
  const [, setTick] = useState(0);
  const isPomoRunning = pomodoro.endsAt !== null;
  const pomoMode = pomodoro.mode;
  const pomoSeconds = isPomoRunning
    ? Math.max(0, Math.ceil(((pomodoro.endsAt || 0) - Date.now()) / 1000))
    : pomodoro.remainingSeconds;
  const sealSeconds = sealLockActive && sealEndsAt
    ? Math.max(0, Math.ceil((sealEndsAt - Date.now()) / 1000))
    : 0;

  // Estado Meditação
  const [breathPhase, setBreathPhase] = useState<'Inspire' | 'Segure' | 'Expire' | 'Vazio'>('Inspire');
  const [breathSeconds, setBreathSeconds] = useState(4);
  const [isMeditating, setIsMeditating] = useState(false);
  const [meditationElapsed, setMeditationElapsed] = useState(0);
  const [meditationMode, setMeditationMode] = useState<'mindful' | 'box'>('mindful');

  // Formulário de Refeição
  const [mealName, setMealName] = useState('');
  const [mealCals, setMealCals] = useState('');
  const [mealProtein, setMealProtein] = useState('');

  // Formulário de Treino
  const [exerciseName, setExerciseName] = useState('');
  const [exerciseCategory, setExerciseCategory] = useState<'forca' | 'resistencia' | 'mobilidade' | 'artes_marciais'>('forca');
  const [exerciseSets, setExerciseSets] = useState('3');
  const [exerciseReps, setExerciseReps] = useState('12 repetições');

  // Formulário de Sono
  const [sleepHours, setSleepHours] = useState(7.5);
  const [sleepQuality, setSleepQuality] = useState<1 | 2 | 3 | 4 | 5>(4);

  const todayStr = getTodayString();
  const todayNutri = nutritionLogs[todayStr] || {
    caloriesConsumed: 0,
    proteinGrams: 0,
    meals: []
  };
  const todayBody = bodyJournal[todayStr] || {
    waterGlasses: 0,
    sleepHours: 0,
    sleepQuality: 3,
    sleepLogged: false
  };

  // Timer Pomodoro: re-renderiza a cada segundo e conclui a sessão quando o tempo acaba
  useEffect(() => {
    if (!isPomoRunning) return;
    const interval = setInterval(() => {
      const result = completePomodoroIfDue();
      if (result.completed) {
        soundFx.playZenBell();
        if (result.mode === 'work') {
          pushToast({
            kind: result.rewarded ? 'reward' : 'info',
            title: 'Sessão de foco concluída!',
            message: result.rewarded ? 'XP de Percepção recebido. Hora de um descanso de 5 minutos.' : 'Limite diário de recompensas de foco atingido — mas o treino continua valendo!',
          });
        }
      }
      setTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isPomoRunning]);

  // Sessão de desintoxicação: continua contando mesmo ao trocar de tela e só
  // recompensa quando a janela inteira de foco termina.
  useEffect(() => {
    if (!sealLockActive) return;
    const interval = setInterval(() => {
      const result = completeSealIfDue();
      if (result.completed) {
        soundFx.playZenBell();
        pushToast({
          kind: result.rewarded ? 'reward' : 'info',
          title: 'Sessão de foco concluída',
          message: result.rewarded ? `+${TOOL_REWARDS.seal.xp} XP e +${TOOL_REWARDS.seal.ryo} Ouro pela desintoxicação.` : 'A sessão foi concluída; a recompensa vale uma vez ao dia.',
        });
      }
      setTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [sealLockActive, sealEndsAt, completeSealIfDue, pushToast]);

  // Meditação 4-4-4-4 Effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isMeditating) {
      interval = setInterval(() => {
        setMeditationElapsed((prev) => prev + 1);
        setBreathSeconds((prev) => {
          if (prev <= 1) {
            // Ciclo 4x4
            setBreathPhase((current) => {
              if (current === 'Inspire') return 'Segure';
              if (current === 'Segure') return 'Expire';
              if (current === 'Expire') return 'Vazio';
              return 'Inspire';
            });
            return 4;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isMeditating]);

  const notifyReward = (rewarded: boolean, text: string) => {
    if (rewarded) soundFx.playMissionComplete();
    else soundFx.playButtonClick();
    if (!rewarded) pushToast({ kind: 'info', title: 'Registrado!', message: text });
  };

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealName.trim()) return;
    const { rewarded } = addMeal({
      name: mealName.trim(),
      calories: parseInt(mealCals, 10) || 0,
      protein: parseInt(mealProtein, 10) || 0,
      time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    });
    notifyReward(rewarded, `Refeição salva. A recompensa vale para as ${TOOL_LIMITS.mealsRewarded} primeiras do dia.`);
    setMealName('');
    setMealCals('');
    setMealProtein('');
  };

  const handleAddWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!exerciseName.trim()) return;
    const { rewarded } = addTrainingLog({
      exerciseName: exerciseName.trim(),
      category: exerciseCategory,
      sets: parseInt(exerciseSets, 10) || 3,
      repsOrMinutes: exerciseReps,
      rpeIntensity: 8,
    });
    notifyReward(rewarded, `Treino salvo. A recompensa vale para os ${TOOL_LIMITS.workoutsRewarded} primeiros registros do dia.`);
    setExerciseName('');
  };

  const handleSaveSleep = () => {
    const { rewarded } = logSleep(sleepHours, sleepQuality);
    notifyReward(rewarded, 'Sono atualizado. A recompensa do registro de sono é diária.');
  };

  const mealsRewarded = countRewardedToday(`tool:meal:${todayStr}`);
  const workoutsRewarded = countRewardedToday(`tool:workout:${todayStr}`);

  const toolsList: { id: ActiveTool; name: string; icon: React.ComponentType<{ className?: string }>; color: string; desc: string }[] = [
    { id: 'nutrition', name: 'Diário de Nutrição', icon: Utensils, color: '#FF1341', desc: 'Controle de calorias e proteínas (VIT)' },
    { id: 'pomodoro', name: 'Técnica de Concentração', icon: Timer, color: '#8b5cf6', desc: 'Timer Pomodoro de foco profundo (PER)' },
    { id: 'books', name: 'Grimórios de Conhecimento', icon: BookOpen, color: '#06b6d4', desc: 'Resumos práticos de alta performance' },
    { id: 'meditation', name: 'Meditação', icon: Wind, color: '#18F689', desc: 'Trilha Atenção Plena (8 semanas) e respiração 4-4-4-4' },
    { id: 'seallock', name: 'Selo de Bloqueio', icon: Lock, color: '#eab308', desc: 'Compromisso de foco e desintoxicação digital' },
    { id: 'workout', name: 'Registro de Treinamento', icon: Dumbbell, color: '#FF1341', desc: 'Registro de séries e exercícios de Força' },
    { id: 'body', name: 'Diário do Corpo', icon: Droplet, color: '#38bdf8', desc: 'Rastreador de hidratação e qualidade de sono' },
    { id: 'journal', name: 'Diário do Caçador', icon: NotebookPen, color: '#38bdf8', desc: 'Registro do dia com humor e ditado por voz' },
  ];

  return (
    <div className="pb-nav pt-2 px-4 space-y-5">
      {/* Seletor de ferramenta: uma linha rolável */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4">
        {toolsList.map((tool) => {
          const Icon = tool.icon;
          const isSelected = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActiveTool(tool.id)}
              title={tool.name}
              className={`chip !h-9 !px-3.5 ${isSelected ? 'chip-on' : ''}`}
            >
              <Icon className="w-4 h-4" />
              {(tool.id && TOOL_SHORT_LABEL[tool.id]) || tool.name}
              {toolLocked(tool.id) && <Lock className="w-3 h-3 text-ink3" aria-label="plano completo" />}
            </button>
          );
        })}
      </div>

      {/* Conteúdo da Ferramenta Ativa */}
      {lockedFeature && (
        <div className="card p-5 space-y-3">
          <p className="text-[15px] font-semibold text-ink flex items-center gap-2">
            <Lock className="w-4 h-4 text-gold" /> {toolsList.find((t) => t.id === activeTool)?.name}
          </p>
          <p className="text-[13.5px] text-ink2">{toolsList.find((t) => t.id === activeTool)?.desc}. {reasonText(lockedFeature, gate.state.limits)}</p>
          <button type="button" onClick={() => openPaywall(lockedFeature)} className="btn btn-primary btn-sm">
            Ver planos
          </button>
        </div>
      )}

      {shownTool === 'journal' && <JournalTool />}

      {/* 1. DIÁRIO DE NUTRIÇÃO */}
      {shownTool === 'nutrition' && (
        <div className="bg-slate-900 border border-slate-700/80 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Utensils className="w-5 h-5 text-rose-500" />
              <h3 className="font-cinzel text-base font-bold text-slate-100">
                Diário de Nutrição do Guerreiro
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-400">
              Hoje: {todayNutri.caloriesConsumed} / {currentCalorieTarget} kcal
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Medidores de Calorias e Proteína */}
            <div className="bg-shinobi-bg p-4 rounded-xl border border-shinobi-border space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300 font-semibold">Calorias Consumidas</span>
                  <span className="font-mono text-rose-400 font-bold">{todayNutri.caloriesConsumed} / {currentCalorieTarget} kcal</span>
                </div>
                <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-500 rounded-full transition-all"
                    style={{ width: `${Math.min(100, (todayNutri.caloriesConsumed / currentCalorieTarget) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300 font-semibold">Proteína Forjada</span>
                  <span className="font-mono text-shinobi-gold font-bold">{todayNutri.proteinGrams} / {currentProteinTarget}g</span>
                </div>
                <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-shinobi-gold rounded-full transition-all"
                    style={{ width: `${Math.min(100, (todayNutri.proteinGrams / currentProteinTarget) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Adicionar Refeição */}
            <form onSubmit={handleAddMeal} className="bg-shinobi-bg p-4 rounded-xl border border-shinobi-border space-y-2.5">
              <h4 className="text-xs font-bold text-slate-200">Registrar Refeição Rápida</h4>
              <input
                type="text"
                placeholder="Ex: Ovos, frango com arroz, shake de proteína..."
                value={mealName}
                onChange={(e) => setMealName(e.target.value)}
                className="w-full bg-shinobi-card border border-shinobi-border rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Calorias (kcal)"
                  value={mealCals}
                  onChange={(e) => setMealCals(e.target.value)}
                  className="bg-shinobi-card border border-shinobi-border rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                />
                <input
                  type="number"
                  placeholder="Proteína (g)"
                  value={mealProtein}
                  onChange={(e) => setMealProtein(e.target.value)}
                  className="bg-shinobi-card border border-shinobi-border rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-rose-600 hover:bg-rose-500 text-onaccent text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Adicionar Refeição (+{TOOL_REWARDS.meal.xp} XP • {mealsRewarded}/{TOOL_LIMITS.mealsRewarded} hoje)
              </button>
            </form>
          </div>

          {/* Lista de Refeições */}
          {todayNutri.meals.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-slate-300">Refeições de Hoje</h4>
              {todayNutri.meals.map((meal, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-shinobi-bg border border-shinobi-border text-xs">
                  <span className="font-semibold text-slate-200">{meal.name}</span>
                  <div className="flex items-center gap-3 font-mono text-slate-400">
                    <span>{meal.calories} kcal</span>
                    <span className="text-shinobi-gold">{meal.protein}g prot</span>
                    <span className="text-[10px] text-slate-500">{meal.time}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. TÉCNICA DE CONCENTRAÇÃO (POMODORO) */}
      {shownTool === 'pomodoro' && (
        <div className="bg-shinobi-card rounded-2xl border border-shinobi-border p-6 text-center space-y-6">
          <div className="flex items-center justify-center gap-2">
            <Timer className="w-6 h-6 text-purple-400" />
            <h3 className="font-cinzel text-lg font-bold text-slate-100">
              Técnica de Concentração (Pomodoro)
            </h3>
          </div>

          <div className="flex justify-center gap-2">
            <button
              onClick={() => setPomodoroPreset('work', 25)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                pomoMode === 'work' && pomodoro.durationMinutes === 25
                  ? 'bg-purple-600 text-onaccent '
                  : 'bg-shinobi-bg border border-shinobi-border text-slate-400'
              }`}
            >
              Foco 25min
            </button>
            <button
              onClick={() => setPomodoroPreset('work', 50)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                pomoMode === 'work' && pomodoro.durationMinutes === 50
                  ? 'bg-purple-600 text-onaccent '
                  : 'bg-shinobi-bg border border-shinobi-border text-slate-400'
              }`}
            >
              Foco Mestre 50min
            </button>
            <button
              onClick={() => setPomodoroPreset('break', 5)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                pomoMode === 'break'
                  ? 'bg-emerald-600 text-onaccent '
                  : 'bg-shinobi-bg border border-shinobi-border text-slate-400'
              }`}
            >
              Descanso 5min
            </button>
          </div>

          {/* Relógio Gigante */}
          <div className="relative inline-flex items-center justify-center">
            <div className="w-56 h-56 rounded-full bg-shinobi-bg border-4 border-purple-500/40 flex flex-col items-center justify-center ">
              <span className="font-mono text-5xl font-bold tracking-tight text-slate-100">
                {String(Math.floor(pomoSeconds / 60)).padStart(2, '0')}:
                {String(pomoSeconds % 60).padStart(2, '0')}
              </span>
              <span className="text-xs text-purple-400 font-mono mt-1 uppercase tracking-widest">
                {pomoMode === 'work' ? 'Sessão de Foco' : 'Descanso Zen'}
              </span>
            </div>
          </div>

          {/* Controles do Timer */}
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => {
                soundFx.playZenBell();
                if (isPomoRunning) pausePomodoro();
                else startPomodoro();
              }}
              className="px-6 py-3 bg-purple-600 hover:bg-purple-500 text-onaccent font-bold text-sm rounded-xl transition-all flex items-center gap-2"
            >
              {isPomoRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPomoRunning ? 'Pausar Foco' : 'Iniciar Foco'}
            </button>
            <button
              onClick={resetPomodoro}
              className="p-3 bg-shinobi-bg border border-shinobi-border text-slate-400 hover:text-white rounded-xl transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="text-xs text-slate-400 font-mono">
            Sessões de foco hoje: <span className="font-bold text-shinobi-gold">{pomodoroSessionsCompletedToday}</span> • 25 min = +{Math.round(25 * TOOL_REWARDS.pomodoroPerMinute.xp)} XP Percepção (até {TOOL_LIMITS.pomodoroSessions} sessões/dia)
          </div>
        </div>
      )}

      {/* 3. PERGAMINHOS DE CONHECIMENTO */}
      {shownTool === 'books' && (
        <div className="bg-shinobi-card rounded-2xl border border-shinobi-border p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-shinobi-border pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-cyan-400" />
              <h3 className="font-cinzel text-base font-bold text-slate-100">
                Grimórios de Conhecimento (resumos)
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {bookSummariesList.length} Obras Sintetizadas
            </span>
          </div>

          <div className="space-y-4">
            {bookSummariesList.map((book) => (
              <div key={book.id} className="bg-shinobi-bg border border-shinobi-border p-4 rounded-xl space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{book.coverEmoji}</span>
                    <div>
                      <h4 className="font-bold text-slate-100 text-sm">{book.title}</h4>
                      <p className="text-xs text-slate-400">Por {book.author} • {book.readTime}</p>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-300 italic bg-shinobi-card/60 p-2.5 rounded-lg border border-shinobi-border/60">
                  💡 Tese Central: {book.coreThesis}
                </p>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-cyan-400 uppercase font-mono">Técnicas práticas para executar:</div>
                  {book.keyJutsus.map((jutsu, jIdx) => (
                    <div key={jIdx} className="bg-shinobi-card p-2.5 rounded-lg border border-shinobi-border/80 text-xs">
                      <div className="font-bold text-slate-200">{jutsu.rule}</div>
                      <div className="text-slate-400 text-[11px] mt-0.5">{jutsu.explanation}</div>
                      <div className="text-emerald-400 font-semibold text-[11px] mt-1 flex items-center gap-1">
                        <span>⚡ Ação Imediata:</span> {jutsu.actionableStep}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. MEDITAÇÃO */}
      {shownTool === 'meditation' && (
        <div className="space-y-4">
          <Segmented
            options={[
              { id: 'mindful', label: 'Atenção Plena (8 semanas)' },
              { id: 'box', label: 'Respiração 4-4-4-4' },
            ]}
            value={meditationMode}
            onChange={setMeditationMode}
          />
          {meditationMode === 'mindful' && <MindfulnessTrack />}
        {meditationMode === 'box' && (
        <div className="bg-shinobi-card rounded-2xl border border-shinobi-border p-6 text-center space-y-6">
          <div className="flex items-center justify-center gap-2">
            <Wind className="w-6 h-6 text-emerald-400" />
            <h3 className="font-cinzel text-lg font-bold text-slate-100">
              Meditação (respiração 4-4-4-4)
            </h3>
          </div>

          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Respiração quadrada para acalmar o sistema nervoso: 4s inspire, 4s segure, 4s expire, 4s vazio.
          </p>

          {/* Animação Circular de Respiração */}
          <div className="relative inline-flex items-center justify-center">
            <div className={`w-52 h-52 rounded-full border-4 flex flex-col items-center justify-center transition-all duration-1000 ${
              breathPhase === 'Inspire'
                ? 'scale-110 border-emerald-400 bg-emerald-950/30 '
                : breathPhase === 'Segure'
                ? 'scale-110 border-amber-400 bg-amber-950/30 '
                : breathPhase === 'Expire'
                ? 'scale-90 border-cyan-400 bg-cyan-950/30 '
                : 'scale-85 border-slate-600 bg-slate-900'
            }`}>
              <span className="font-cinzel text-2xl font-bold text-slate-100">{breathPhase}</span>
              <span className="font-mono text-4xl font-bold text-slate-200 mt-1">{breathSeconds}s</span>
            </div>
          </div>

          {/* Controles de Meditação */}
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => {
                soundFx.playZenBell();
                setIsMeditating(!isMeditating);
              }}
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-onaccent font-bold text-sm rounded-xl transition-all flex items-center gap-2"
            >
              {isMeditating ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isMeditating ? 'Pausar Respiração' : 'Iniciar Respiração Guiada'}
            </button>

            {meditationElapsed > 60 && (
              <button
                onClick={() => {
                  const minutes = Math.floor(meditationElapsed / 60);
                  const { rewardedMinutes } = logMeditationSession(minutes);
                  soundFx.playZenBell();
                  pushToast({
                    kind: rewardedMinutes > 0 ? 'reward' : 'info',
                    title: `Meditação de ${minutes} min concluída`,
                    message: rewardedMinutes > 0
                      ? `+${rewardedMinutes * TOOL_REWARDS.meditationPerMinute.xp} XP de Percepção.`
                      : `Você já atingiu o limite de ${TOOL_LIMITS.meditationMinutes} min recompensados hoje.`,
                  });
                  setMeditationElapsed(0);
                  setIsMeditating(false);
                }}
                className="px-4 py-3 bg-shinobi-gold text-shinobi-bg font-bold text-xs rounded-xl transition-all"
              >
                Concluir Sessão ({Math.floor(meditationElapsed / 60)} min)
              </button>
            )}
          </div>
        </div>
        )}
        </div>
      )}

      {/* 5. SELO DE BLOQUEIO (APP LOCK / SCREEN TIME) */}
      {shownTool === 'seallock' && (
        <div className="bg-shinobi-card rounded-2xl border border-shinobi-border p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-amber-500/20 border border-amber-500 mx-auto flex items-center justify-center text-2xl ">
            <Lock className="w-8 h-8 text-amber-400" />
          </div>

          <h3 className="font-cinzel text-lg font-bold text-slate-100">
            Sessão de Foco & Desintoxicação Digital
          </h3>
          <p className="text-xs text-slate-300 max-w-md mx-auto">
            Inicie uma sessão de 60 minutos com contagem regressiva e recompensa somente ao final. O app não tem permissão para bloquear outros aplicativos: ative o Não Perturbe e o bloqueio de apps do seu aparelho antes de começar.
          </p>

          <div className="bg-shinobi-bg p-4 rounded-xl border border-shinobi-border max-w-md mx-auto text-left space-y-2 text-xs">
            <div className="flex items-center gap-2 text-slate-200">
              <Check className="w-4 h-4 text-shinobi-jade" /> Modo Não Perturbe ativado no smartphone
            </div>
            <div className="flex items-center gap-2 text-slate-200">
              <Check className="w-4 h-4 text-shinobi-jade" /> Aparelho guardado fora do campo de visão
            </div>
            <div className="flex items-center gap-2 text-slate-200">
              <Check className="w-4 h-4 text-shinobi-jade" /> Compromisso de não abrir redes sociais até as 18h
            </div>
          </div>

          {sealLockActive && (
            <div className="font-mono text-3xl font-bold text-shinobi-gold" aria-live="polite">
              {String(Math.floor(sealSeconds / 60)).padStart(2, '0')}:{String(sealSeconds % 60).padStart(2, '0')}
            </div>
          )}

          <button
            onClick={() => {
              setSealLock(!sealLockActive, 60);
              if (!sealLockActive) {
                soundFx.playShield();
                pushToast({ kind: 'info', title: 'Sessão iniciada', message: 'Mantenha o foco por 60 minutos. A recompensa é liberada somente ao concluir.' });
              }
            }}
            className={`px-6 py-3 font-bold text-xs rounded-xl transition-all ${
              sealLockActive
                ? 'bg-rose-600 text-onaccent'
                : 'bg-shinobi-gold text-shinobi-bg '
            }`}
          >
            {sealLockActive ? 'Encerrar Sessão sem Recompensa' : `Iniciar Sessão de Foco (60 min • +${TOOL_REWARDS.seal.xp} XP)`}
          </button>
        </div>
      )}

      {/* 6. REGISTRO DE TREINAMENTO (TAIJUTSU) */}
      {shownTool === 'workout' && (
        <div className="bg-shinobi-card rounded-2xl border border-shinobi-border p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-shinobi-border pb-3">
            <div className="flex items-center gap-2">
              <Dumbbell className="w-5 h-5 text-rose-500" />
              <h3 className="font-cinzel text-base font-bold text-slate-100">
                Registro de Treinamento (Força)
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {trainingLogs.length} Treinos Registrados
            </span>
          </div>

          {/* Formulário de Exercício */}
          <form onSubmit={handleAddWorkout} className="bg-shinobi-bg p-4 rounded-xl border border-shinobi-border space-y-3">
            <h4 className="text-xs font-bold text-slate-200">Registrar Série de Treino</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Nome do Exercício (ex: Barra Fixa, Agachamento, Corrida)..."
                value={exerciseName}
                onChange={(e) => setExerciseName(e.target.value)}
                className="bg-shinobi-card border border-shinobi-border rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              />
              <select
                value={exerciseCategory}
                onChange={(e) => setExerciseCategory(e.target.value as unknown as typeof exerciseCategory)}
                className="bg-shinobi-card border border-shinobi-border rounded-lg px-3 py-2 text-xs text-slate-100"
              >
                <option value="forca">Treino de Força / Calistenia</option>
                <option value="resistencia">Resistência / Corrida</option>
                <option value="mobilidade">Mobilidade & Alongamento</option>
                <option value="artes_marciais">Artes Marciais / Luta</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Séries (ex: 4)"
                value={exerciseSets}
                onChange={(e) => setExerciseSets(e.target.value)}
                className="bg-shinobi-card border border-shinobi-border rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              />
              <input
                type="text"
                placeholder="Reps ou Minutos (ex: 12 reps ou 30 min)"
                value={exerciseReps}
                onChange={(e) => setExerciseReps(e.target.value)}
                className="bg-shinobi-card border border-shinobi-border rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-onaccent font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Registrar Treino (+{Math.round(TOOL_REWARDS.workout.xp * 1.5)} XP de Força • {workoutsRewarded}/{TOOL_LIMITS.workoutsRewarded} hoje)
            </button>
          </form>

          {/* Histórico Recente de Treinos */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-300">Treinos Recentes</h4>
            {trainingLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="p-2.5 rounded-lg bg-shinobi-bg border border-shinobi-border flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-100">{log.exerciseName}</span>
                  <span className="text-[10px] text-slate-400 ml-2">({log.category.toUpperCase()})</span>
                </div>
                <div className="font-mono text-shinobi-gold">
                  {log.sets} séries × {log.repsOrMinutes}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. DIÁRIO DO CORPO (SONO & ÁGUA) */}
      {shownTool === 'body' && (
        <div className="bg-shinobi-card rounded-2xl border border-shinobi-border p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-shinobi-border pb-3">
            <div className="flex items-center gap-2">
              <Droplet className="w-5 h-5 text-cyan-400" />
              <h3 className="font-cinzel text-base font-bold text-slate-100">
                Diário do Corpo (Hidratação & Sono)
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Hidratação */}
            <div className="bg-shinobi-bg p-4 rounded-xl border border-shinobi-border space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Droplet className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-bold text-slate-200">Hidratação Diária</span>
                </div>
                <span className="font-mono text-cyan-400 font-bold text-xs">
                  {todayBody.waterGlasses * 250}ml / {TOOL_LIMITS.waterGoalGlasses * 250}ml {todayBody.waterGlasses >= TOOL_LIMITS.waterGoalGlasses ? '✓' : `(+${TOOL_REWARDS.water.xp} XP na meta)`}
                </span>
              </div>

              {/* Copos Visuais */}
              <div className="grid grid-cols-5 gap-2 py-2">
                {Array.from({ length: 10 }).map((_, idx) => {
                  const isFilled = idx < todayBody.waterGlasses;
                  return (
                    <button
                      key={idx}
                      onClick={() => (isFilled ? removeWaterGlass() : addWaterGlass())}
                      className={`p-2 rounded-lg border text-center transition-all ${
                        isFilled
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 '
                          : 'bg-slate-800/40 border-slate-700 text-slate-600'
                      }`}
                    >
                      💧
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-between gap-2">
                <button
                  onClick={addWaterGlass}
                  className="flex-1 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-onaccent text-xs font-bold rounded-lg transition-colors"
                >
                  +1 Copo (250ml)
                </button>
                <button
                  onClick={removeWaterGlass}
                  className="px-3 py-1.5 bg-slate-800 text-slate-400 text-xs rounded-lg hover:text-white"
                >
                  -1
                </button>
              </div>
            </div>

            {/* Sono */}
            <div className="bg-shinobi-bg p-4 rounded-xl border border-shinobi-border space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Moon className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-bold text-slate-200">Registro de Sono</span>
                </div>
                <span className="font-mono text-indigo-400 font-bold text-xs">
                  {todayBody.sleepLogged ? `${todayBody.sleepHours}h (${todayBody.sleepQuality}★)` : 'não registrado'}
                </span>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Horas Dormidas: {sleepHours}h
                </label>
                <input
                  type="range"
                  min="4"
                  max="11"
                  step="0.5"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(parseFloat(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Qualidade do Descanso:</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setSleepQuality(star as unknown as typeof sleepQuality)}
                      className={`flex-1 py-1 text-xs rounded border ${
                        sleepQuality >= star
                          ? 'border-indigo-400 bg-indigo-950/40 text-indigo-300'
                          : 'border-slate-800 text-slate-600'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleSaveSleep}
                className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-500 text-onaccent text-xs font-bold rounded-lg transition-colors"
              >
                {todayBody.sleepLogged ? 'Atualizar Registro de Sono' : `Salvar Sono (+${TOOL_REWARDS.sleep.xp} XP)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
