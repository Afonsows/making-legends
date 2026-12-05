import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Check, AlertCircle } from 'lucide-react';
import {
  ASSESSMENT_QUESTIONS,
  ASSESSMENT_GROUP_LABEL,
  AssessmentAnswers,
  AssessmentResult,
  BodyData,
  Gender,
  bmiOf,
  isAssessmentComplete,
  optionsOf,
  scoreAssessment,
  starterQuests,
} from '../../core/assessment';
import { ATTRIBUTES, ATTRIBUTE_LABEL, RANK_RULES, hunterRankLetter } from '../../core/ranks';
import { systemTheme } from '../../theme/system.theme';
import { RankBadge, pillarColor } from '../ui/kit';
import { soundFx } from '../../utils/audio';

export interface AssessmentOutcome {
  answers: AssessmentAnswers;
  body: BodyData;
  result: AssessmentResult;
  gender: Gender;
}

const rankColor = (letter: string) => systemTheme.missionRanks[letter as 'E']?.color;

/**
 * Avaliação de Despertar: 19 perguntas, uma por tela, e o resultado com o
 * rank de cada atributo. Usada no cadastro e para quem já joga (uma vez).
 */
export const AwakeningAssessment: React.FC<{
  initialGender?: Gender;
  /** Pergunta o sexo antes (a escala de flexões muda). */
  askGender?: boolean;
  initial?: { answers?: AssessmentAnswers; body?: BodyData };
  onComplete: (outcome: AssessmentOutcome) => void;
  onCancel?: () => void;
  /** Texto do botão final (ex.: "Continuar para o cadastro"). */
  finishLabel?: string;
}> = ({ initialGender = 'male', askGender = false, initial, onComplete, onCancel, finishLabel = 'Confirmar meus ranks' }) => {
  const [gender, setGender] = useState<Gender>(initialGender);
  const [answers, setAnswers] = useState<AssessmentAnswers>(initial?.answers || {});
  const [body, setBody] = useState<BodyData>(initial?.body || {});
  const steps = useMemo(() => [...(askGender ? ['gender'] : []), ...ASSESSMENT_QUESTIONS.map((q) => q.id), 'result'], [askGender]);
  const [index, setIndex] = useState(0);
  const stepId = steps[index];
  const question = ASSESSMENT_QUESTIONS.find((q) => q.id === stepId);
  const questionNumber = question ? ASSESSMENT_QUESTIONS.indexOf(question) + 1 : 0;
  const result = useMemo(() => scoreAssessment(answers, body, gender), [answers, body, gender]);
  const bmi = bmiOf(body);

  const canAdvance =
    stepId === 'gender' ? true : stepId === 'result' ? isAssessmentComplete(answers, body) : question?.kind === 'body' ? bmi !== null : Boolean(answers[stepId]);

  const go = (delta: number) => {
    soundFx.playButtonClick();
    setIndex((i) => Math.max(0, Math.min(steps.length - 1, i + delta)));
  };

  const choose = (questionId: string, optionId: string) => {
    setAnswers((a) => ({ ...a, [questionId]: optionId }));
    soundFx.playButtonClick();
    // Avança sozinho nas perguntas de escolha
    setTimeout(() => setIndex((i) => (steps[i] === questionId ? Math.min(steps.length - 1, i + 1) : i)), 180);
  };

  const pct = Math.round((Math.min(index, steps.length - 1) / (steps.length - 1)) * 100);

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] font-mono text-ink3">
          <span>
            {stepId === 'result' ? 'Resultado' : stepId === 'gender' ? 'Antes de começar' : `Pergunta ${questionNumber} de ${ASSESSMENT_QUESTIONS.length}`}
            {question && <> · <span style={{ color: question.group === 'body' ? undefined : pillarColor(question.group) }}>{ASSESSMENT_GROUP_LABEL[question.group]}</span></>}
          </span>
          <span className="text-gold">{pct}%</span>
        </div>
        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div className="h-full bg-accent transition-all duration-300 rounded-full" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {stepId === 'gender' && (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-ink">Você é caçador ou caçadora?</h3>
          <p className="text-xs text-ink3">Algumas medidas, como as flexões, têm escala própria.</p>
          <div className="grid grid-cols-2 gap-2">
            {(['male', 'female'] as Gender[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                className={`py-3 rounded-xl border text-sm font-semibold transition-all ${
                  gender === g ? 'border-gold bg-gold/10 text-gold' : 'border-line text-ink2 hover:border-slate-500'
                }`}
              >
                {g === 'male' ? '🧍‍♂️ Caçador' : '🧍‍♀️ Caçadora'}
              </button>
            ))}
          </div>
        </div>
      )}

      {question && question.kind === 'choice' && (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-ink leading-snug">{question.text}</h3>
          {question.hint && <p className="text-xs text-ink3">{question.hint}</p>}
          <div className="space-y-2">
            {optionsOf(question, gender).map((opt) => {
              const selected = answers[question.id] === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => choose(question.id, opt.id)}
                  className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all text-sm ${
                    selected ? 'border-gold bg-gold/10 text-ink font-semibold' : 'border-line text-ink2 hover:border-slate-500'
                  }`}
                >
                  <span>{opt.label}</span>
                  {selected && <Check className="w-4 h-4 text-gold shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {question && question.kind === 'body' && (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-ink">{question.text}</h3>
          {question.hint && <p className="text-xs text-ink3">{question.hint}</p>}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-semibold text-ink2">Altura (cm)</span>
              <input
                type="number"
                inputMode="numeric"
                min={100}
                max={250}
                placeholder="175"
                value={body.heightCm ?? ''}
                onChange={(e) => setBody((b) => ({ ...b, heightCm: e.target.value ? Number(e.target.value) : undefined }))}
                className="w-full bg-shinobi-bg border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-gold"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-semibold text-ink2">Peso (kg)</span>
              <input
                type="number"
                inputMode="decimal"
                min={25}
                max={350}
                placeholder="70"
                value={body.weightKg ?? ''}
                onChange={(e) => setBody((b) => ({ ...b, weightKg: e.target.value ? Number(e.target.value) : undefined }))}
                className="w-full bg-shinobi-bg border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-gold"
              />
            </label>
          </div>
          {bmi !== null && <p className="text-xs text-ink3">IMC: <b className="text-ink">{bmi.toLocaleString('pt-BR')}</b></p>}
        </div>
      )}

      {stepId === 'result' && (
        <AssessmentResultView result={result} complete={isAssessmentComplete(answers, body)} />
      )}

      <div className="pt-3 flex items-center justify-between gap-3 border-t border-line">
        {index > 0 ? (
          <button type="button" onClick={() => go(-1)} className="text-xs text-ink3 hover:text-ink flex items-center gap-1">
            <ChevronLeft className="w-3.5 h-3.5" /> Voltar
          </button>
        ) : onCancel ? (
          <button type="button" onClick={onCancel} className="text-xs text-ink3 hover:text-ink">
            Agora não
          </button>
        ) : (
          <span />
        )}
        {stepId === 'result' ? (
          <button
            type="button"
            disabled={!canAdvance}
            onClick={() => {
              soundFx.playChallengeStart();
              onComplete({ answers, body, result, gender });
            }}
            className="btn btn-gold disabled:opacity-40"
          >
            {finishLabel}
          </button>
        ) : (
          <button type="button" disabled={!canAdvance} onClick={() => go(1)} className="btn btn-primary disabled:opacity-40 flex items-center gap-1">
            Próximo <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

/** Resultado: o rank de cada atributo, o rank de caçador e as primeiras missões. */
export const AssessmentResultView: React.FC<{ result: AssessmentResult; complete?: boolean }> = ({ result, complete = true }) => {
  const hunter = hunterRankLetter(result.ranks);
  const quests = starterQuests(result.ranks);
  return (
    <div className="space-y-4">
      {!complete && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/50 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> Falta responder alguma pergunta. Volte e complete.
        </div>
      )}
      <div className="text-center space-y-2">
        <div className="t-label">Seu rank de caçador</div>
        <div className="flex justify-center">
          <RankBadge letter={hunter} color={rankColor(hunter)} size="lg" />
        </div>
        <p className="text-xs text-ink3 max-w-xs mx-auto">
          É o rank que pelo menos 3 dos 5 atributos alcançaram. A avaliação vai até o C: B, A e S só se conquistam jogando.
        </p>
      </div>
      <ul className="space-y-2">
        {ATTRIBUTES.map((p) => (
          <li key={p} className="flex items-center gap-3 p-2.5 rounded-xl border border-line">
            <RankBadge letter={result.ranks[p]} color={rankColor(result.ranks[p])} size="sm" />
            <span className="text-sm font-semibold text-ink flex-1" style={{ color: pillarColor(p) }}>
              {ATTRIBUTE_LABEL[p]}
            </span>
            <span className="text-xs font-mono text-ink3 tabular">{result.scores[p]} pts</span>
          </li>
        ))}
      </ul>
      {result.notes.length > 0 && (
        <ul className="space-y-1.5 text-xs text-ink2">
          {result.notes.map((n) => (
            <li key={n} className="flex gap-2">
              <span className="text-gold">•</span>
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="sys-window sys-blue p-3.5">
        <div className="sys-bg" aria-hidden="true" />
        <div className="t-label">Primeiras missões do seu rank</div>
        <ul className="mt-2 space-y-1.5">
          {quests.map((q) => (
            <li key={q.pillarId} className="flex items-center gap-2 text-sm text-ink">
              <RankBadge letter={q.rank} color={rankColor(q.rank)} size="sm" />
              <span>{q.title}</span>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-ink3 mt-2">
          Para subir: missões do seu rank dão {RANK_RULES.prOwn} Pontos de Rank; um desafio um rank acima dá {RANK_RULES.prChallenge} (1 por semana em
          cada atributo). Dia não cumprido custa 1/5 do XP das missões que faltaram.
        </p>
      </div>
    </div>
  );
};
