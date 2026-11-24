import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ExternalLink, Lock, Pause, Play } from 'lucide-react';
import { useUserStore } from '../../state/useUserStore';
import { useToolStore, TOOL_REWARDS } from '../../state/useToolStore';
import { getTodayString } from '../../core/dateUtils';
import { MINDFULNESS_DAYS_TO_UNLOCK, currentMindfulnessWeek, mindfulnessProgress } from '../../core/mindfulness';
import { soundFx } from '../../utils/audio';
import { Bar, Ring, SystemWindow } from '../ui/kit';
import { MissionScene } from '../missions/MissionScene';

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.max(0, sec % 60)).padStart(2, '0')}`;

/**
 * Trilha "Atenção Plena": 8 semanas em sequência. Cada semana tem uma prática
 * principal; a próxima libera depois de 6 dias de prática.
 */
export const MindfulnessTrack: React.FC = () => {
  const avatarConfig = useUserStore((s) => s.profile.avatarConfig);
  const { logMindfulnessPractice, setMindfulnessAudio, pushToast } = useUserStore();
  const logMeditationSession = useToolStore((s) => s.logMeditationSession);
  const today = getTodayString();

  const progress = useMemo(() => mindfulnessProgress(avatarConfig.mindfulness, today), [avatarConfig.mindfulness, today]);
  const current = currentMindfulnessWeek(avatarConfig.mindfulness, today);
  const [selected, setSelected] = useState(current.week.week);
  const sel = progress.find((p) => p.week.week === selected) || current;
  const total = sel.week.minutes * 60;

  const [remaining, setRemaining] = useState(total);
  const [running, setRunning] = useState(false);
  const endsAt = useRef<number | null>(null);
  const [audioDraft, setAudioDraft] = useState(avatarConfig.mindfulnessAudio?.[String(selected)] || '');

  // Troca de semana: zera o timer e carrega o link salvo
  useEffect(() => {
    setRunning(false);
    endsAt.current = null;
    setRemaining(sel.week.minutes * 60);
    setAudioDraft(avatarConfig.mindfulnessAudio?.[String(selected)] || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const finish = (minutes: number) => {
    logMindfulnessPractice(sel.week.week);
    const { rewardedMinutes } = logMeditationSession(minutes);
    soundFx.playZenBell();
    const after = mindfulnessProgress(useUserStore.getState().profile.avatarConfig.mindfulness, today);
    const nowWeek = after.find((p) => p.week.week === sel.week.week);
    const unlockedNext = nowWeek?.completed && !sel.completed && sel.week.week < 8;
    pushToast({
      kind: unlockedNext ? 'card' : 'reward',
      title: unlockedNext ? `Semana ${sel.week.week + 1} liberada` : `Prática da semana ${sel.week.week} registrada`,
      message: unlockedNext
        ? `Você praticou ${MINDFULNESS_DAYS_TO_UNLOCK} dias. Próxima etapa: ${after[sel.week.week].week.title}.`
        : `${nowWeek?.daysDone ?? 0}/${MINDFULNESS_DAYS_TO_UNLOCK} dias${
            rewardedMinutes > 0 ? ` · +${rewardedMinutes * TOOL_REWARDS.meditationPerMinute.xp} XP de Percepção` : ''
          }.`,
    });
    setRunning(false);
    endsAt.current = null;
    setRemaining(total);
  };

  // Contagem regressiva (segue certa mesmo trocando de aba)
  useEffect(() => {
    if (!running) return;
    if (!endsAt.current) endsAt.current = Date.now() + remaining * 1000;
    const tick = setInterval(() => {
      const left = Math.max(0, Math.round(((endsAt.current || 0) - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        clearInterval(tick);
        finish(sel.week.minutes);
      }
    }, 500);
    return () => clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const elapsed = total - remaining;
  const steps = sel.week.guidance;
  const stepIndex = Math.min(steps.length - 1, Math.floor((elapsed / Math.max(1, total)) * steps.length));
  const savedAudio = avatarConfig.mindfulnessAudio?.[String(selected)];

  return (
    <div className="space-y-4 text-left">
      {/* Mapa da trilha */}
      <div className="grid grid-cols-4 gap-2">
        {progress.map((p) => (
          <button
            key={p.week.week}
            type="button"
            disabled={!p.unlocked}
            onClick={() => setSelected(p.week.week)}
            className={`rounded-md border px-2 py-2 text-left transition-colors disabled:opacity-40 ${
              selected === p.week.week ? 'border-accent bg-accent/10' : p.completed ? 'border-ok/50' : 'border-line'
            }`}
            aria-label={`Semana ${p.week.week}: ${p.week.title}${p.unlocked ? '' : ' (bloqueada)'}`}
          >
            <div className="flex items-center justify-between">
              <span className="t-label !text-[10px]">Sem. {p.week.week}</span>
              {p.completed ? <Check className="w-3.5 h-3.5 text-ok" /> : !p.unlocked && <Lock className="w-3 h-3 text-ink3" />}
            </div>
            <div className="text-[11px] font-bold text-ink mt-1 leading-tight line-clamp-2">{p.week.title}</div>
            {p.unlocked && !p.completed && <Bar value={(p.daysDone / MINDFULNESS_DAYS_TO_UNLOCK) * 100} className="mt-1.5" />}
          </button>
        ))}
      </div>

      <SystemWindow tone="purple" title={`Semana ${sel.week.week}`} bodyClassName="p-4 pt-3 space-y-4">
        <div>
          <h4 className="text-[16px] font-bold text-ink">{sel.week.practice}</h4>
          <p className="text-[12.5px] text-ink2 mt-1">
            {sel.week.minutes} min · {sel.week.timesPerDay}× ao dia · {sel.week.track} do livro · meta: {MINDFULNESS_DAYS_TO_UNLOCK} de 7 dias
          </p>
          <p className="text-[12.5px] mt-1.5">
            <span className="font-bold text-arcane tabular">
              {sel.daysDone}/{MINDFULNESS_DAYS_TO_UNLOCK} dias
            </span>
            <span className="text-ink3">{sel.doneToday ? ' · praticado hoje' : ''}</span>
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="scene-box w-28 h-24 shrink-0">
            <MissionScene scene="meditate" compact />
          </div>
          <Ring value={elapsed / Math.max(1, total)} size={92} stroke={6} color="rgb(var(--arcane))">
            <span className="t-num text-[20px] text-ink">{fmt(remaining)}</span>
          </Ring>
        </div>

        <ol className="space-y-1.5 text-[13px] list-decimal pl-5">
          {steps.map((step, i) => (
            <li key={step} className={running && i === stepIndex ? 'text-ink font-semibold' : 'text-ink2'}>
              {step}
            </li>
          ))}
        </ol>

        {sel.week.extras.length > 0 && (
          <div className="text-[12px] text-ink2">
            <span className="t-label !text-[10px]">Também nesta semana</span>
            <ul className="mt-1 space-y-0.5">
              {sel.week.extras.map((e) => (
                <li key={e}>• {e}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary flex-1"
            onClick={() => {
              soundFx.playZenBell();
              setRunning((r) => !r);
              if (running) endsAt.current = null;
            }}
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Pausar' : elapsed > 0 ? 'Continuar' : 'Começar prática guiada'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => finish(sel.week.minutes)}>
            Já pratiquei com o áudio
          </button>
        </div>

        {/* Áudio do livro: o caçador cola o link da faixa que ele usa */}
        <div className="space-y-1.5">
          <div className="t-label !text-[10px]">Áudio da {sel.week.track.toLowerCase()} (opcional)</div>
          <div className="flex gap-2">
            <input
              className="field flex-1 !min-h-[2.25rem] text-[13px]"
              placeholder="Cole aqui o link do áudio (YouTube, Spotify...)"
              value={audioDraft}
              onChange={(e) => setAudioDraft(e.target.value)}
              onBlur={() => audioDraft !== (savedAudio || '') && setMindfulnessAudio(sel.week.week, audioDraft)}
            />
            {savedAudio && /^https?:\/\//.test(savedAudio) && (
              <a href={savedAudio} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" aria-label="Abrir áudio">
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>
      </SystemWindow>
    </div>
  );
};
