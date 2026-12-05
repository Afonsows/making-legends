import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Mic, MicOff, NotebookPen, Trash2 } from 'lucide-react';
import { useUserStore } from '../../state/useUserStore';
import { getTodayString } from '../../core/dateUtils';
import { JOURNAL_MAX_CHARS, MOODS, journalList, journalPrompt } from '../../core/journal';
import type { JournalEntry } from '../../core/types';

/* Ditado: Web Speech API (Chrome, Edge, Safari). Sem suporte, o botão some. */
interface SpeechResultLike {
  isFinal: boolean;
  0: { transcript: string };
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<SpeechResultLike> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechCtor = new () => SpeechRecognitionLike;

const speechCtor = (): SpeechCtor | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

const dateLabel = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
};

export const JournalTool: React.FC = () => {
  const today = getTodayString();
  const journal = useUserStore((s) => s.profile.journal);
  const saveJournalEntry = useUserStore((s) => s.saveJournalEntry);

  const [date, setDate] = useState(today);
  const current: JournalEntry | undefined = journal?.[date] && !journal[date].deleted ? journal[date] : undefined;
  const [text, setText] = useState(current?.text || '');
  const [mood, setMood] = useState<JournalEntry['mood']>(current?.mood);
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const Ctor = useMemo(speechCtor, []);

  // Trocar de dia carrega o registro daquele dia
  useEffect(() => {
    const entry = journal?.[date] && !journal[date].deleted ? journal[date] : undefined;
    setText(entry?.text || '');
    setMood(entry?.mood);
    setSavedAt(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  useEffect(() => () => recRef.current?.stop(), []);

  const dirty = text !== (current?.text || '') || mood !== current?.mood;
  const entries = journalList(journal);

  const save = () => {
    saveJournalEntry(date, text, mood);
    setSavedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
  };

  const toggleDictation = () => {
    if (!Ctor) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    setSpeechError(null);
    const rec = new Ctor();
    rec.lang = 'pt-BR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let finalText = '';
      let partial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else partial += r[0].transcript;
      }
      if (finalText) {
        setText((t) => {
          const sep = t && !/\s$/.test(t) ? ' ' : '';
          return (t + sep + finalText.trim()).slice(0, JOURNAL_MAX_CHARS);
        });
      }
      setInterim(partial);
    };
    rec.onerror = (e) => {
      setSpeechError(
        e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? 'O microfone foi bloqueado. Libere nas permissões do navegador.'
          : e.error === 'no-speech'
            ? 'Não ouvi nada. Toque de novo e fale perto do microfone.'
            : 'O ditado parou. Tente de novo.'
      );
    };
    rec.onend = () => {
      setListening(false);
      setInterim('');
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setSpeechError('Não deu para iniciar o ditado neste aparelho.');
    }
  };

  const remove = (d: string) => {
    if (!window.confirm(`Apagar o registro de ${dateLabel(d)}?`)) return;
    saveJournalEntry(d, '', undefined);
    if (d === date) {
      setText('');
      setMood(undefined);
    }
  };

  return (
    <div className="space-y-4">
      <div className="sys-window sys-blue p-5 space-y-4">
        <div className="sys-bg" aria-hidden="true" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-ink">
            <NotebookPen className="w-5 h-5 text-accent" /> Diário do Caçador
          </div>
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="field !w-auto !h-9 !py-0 text-[13px]"
            aria-label="Dia do registro"
          />
        </div>

        <div>
          <div className="t-label mb-2">Como foi o dia?</div>
          <div className="flex gap-1.5">
            {MOODS.map((m) => (
              <button
                key={m.value}
                type="button"
                title={m.label}
                aria-label={m.label}
                aria-pressed={mood === m.value}
                onClick={() => setMood(mood === m.value ? undefined : m.value)}
                className={`flex-1 h-11 rounded-md border text-xl transition-colors ${mood === m.value ? 'border-accent bg-accent/10' : 'border-line opacity-60 hover:opacity-100'}`}
              >
                {m.emoji}
              </button>
            ))}
          </div>
        </div>

        <p className="text-[13px] text-ink2">
          <span className="text-accent font-semibold">Pergunta do dia:</span> {journalPrompt(date)}
        </p>

        <div className="relative">
          <textarea
            value={interim ? `${text}${text && !/\s$/.test(text) ? ' ' : ''}${interim}` : text}
            onChange={(e) => !listening && setText(e.target.value.slice(0, JOURNAL_MAX_CHARS))}
            readOnly={listening}
            rows={7}
            placeholder={Ctor ? 'Escreva ou toque no microfone para ditar...' : 'Escreva aqui...'}
            className="field !h-auto py-3 leading-relaxed resize-y"
          />
          <div className="flex items-center justify-between mt-1.5 text-[11.5px] text-ink3">
            <span>{listening ? 'Ouvindo... toque de novo para parar' : `${text.length}/${JOURNAL_MAX_CHARS}`}</span>
            {savedAt && !dirty && (
              <span className="text-ok inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Salvo às {savedAt}
              </span>
            )}
          </div>
        </div>
        {speechError && <p className="text-[12.5px] text-danger">{speechError}</p>}

        <div className="flex gap-2">
          {Ctor && (
            <button
              type="button"
              onClick={toggleDictation}
              className={`btn ${listening ? 'btn-gold' : ''}`}
              aria-label={listening ? 'Parar o ditado' : 'Ditar'}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {listening ? 'Parar' : 'Ditar'}
            </button>
          )}
          <button type="button" onClick={save} disabled={!dirty || listening} className="btn btn-primary flex-1 disabled:opacity-50">
            Salvar registro
          </button>
        </div>
        <p className="text-[11.5px] text-ink3">
          Fica neste aparelho e, com conta, na nuvem (coberto pela autorização de dados de saúde). Só você vê.
        </p>
      </div>

      {entries.length > 0 && (
        <div className="space-y-2">
          <div className="t-label">Registros</div>
          {entries.map((e) => (
            <div key={e.date} className={`rounded-md border p-3 flex gap-3 ${e.date === date ? 'border-accent/60' : 'border-line'}`}>
              <button type="button" onClick={() => setDate(e.date)} className="flex-1 min-w-0 text-left">
                <div className="text-[12.5px] font-semibold text-ink flex items-center gap-1.5">
                  {e.mood && <span>{MOODS.find((m) => m.value === e.mood)?.emoji}</span>}
                  {dateLabel(e.date)}
                </div>
                {e.text && <p className="text-[13px] text-ink2 mt-1 line-clamp-2">{e.text}</p>}
              </button>
              <button type="button" onClick={() => remove(e.date)} className="icon-btn !w-8 !h-8 shrink-0" aria-label={`Apagar o registro de ${dateLabel(e.date)}`}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
