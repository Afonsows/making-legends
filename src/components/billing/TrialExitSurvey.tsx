import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Sheet } from '../ui/kit';
import { supabase } from '../../services/supabase';
import { useAccessState } from '../../state/billingSelectors';
import { useBillingStore } from '../../state/useBillingStore';
import { EXIT_REASONS } from '../../core/metrics';

const key = (uid: string) => `ml-exit-survey:${uid}`;
const readDone = (uid: string): boolean => {
  try {
    return Boolean(localStorage.getItem(key(uid)));
  } catch {
    return true;
  }
};
const markDone = (uid: string, how: 'enviado' | 'dispensado') => {
  try {
    localStorage.setItem(key(uid), how);
  } catch {
    /* modo privado */
  }
};

/**
 * Uma pergunta, uma vez só: quando o teste grátis acaba e a conta cai no plano grátis.
 * A resposta vai para public.feedback (uma por conta) e aparece no Painel do Sistema.
 */
export const TrialExitSurvey: React.FC<{ userId: string | null }> = ({ userId }) => {
  const state = useAccessState();
  const paywallOpen = useBillingStore((s) => s.paywall.open);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [phase, setPhase] = useState<'ask' | 'sending' | 'done' | 'error'>('ask');

  const trialOver = state.billingEnabled && state.access === 'free' && Boolean(state.trialEndsAt && Date.parse(state.trialEndsAt) <= Date.now());

  useEffect(() => {
    if (!userId || !trialOver || paywallOpen || readDone(userId)) return;
    let stop = false;
    const t = setTimeout(async () => {
      // Já respondeu em outro aparelho?
      const { data } = await supabase.from('feedback').select('id').eq('kind', 'fim_do_teste').limit(1);
      if (stop) return;
      if (data && data.length > 0) return markDone(userId, 'enviado');
      setOpen(true);
    }, 2500);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [userId, trialOver, paywallOpen]);

  if (!userId || !open) return null;

  const dismiss = () => {
    if (phase !== 'done') markDone(userId, 'dispensado');
    setOpen(false);
  };

  const send = async () => {
    if (!reason) return;
    setPhase('sending');
    const { error } = await supabase
      .from('feedback')
      .insert({ user_id: userId, kind: 'fim_do_teste', reason, comment: comment.trim().slice(0, 500) || null });
    // 23505: já existe uma resposta desta conta
    if (error && error.code !== '23505') return setPhase('error');
    markDone(userId, 'enviado');
    setPhase('done');
  };

  return (
    <Sheet
      isOpen={open}
      onClose={dismiss}
      title={phase === 'done' ? 'Obrigado' : 'O que faltou para assinar?'}
      subtitle={phase === 'done' ? undefined : 'Seu acesso completo acabou e a conta seguiu no plano grátis. Uma resposta rápida ajuda a melhorar o app.'}
      zIndex={112}
      footer={
        phase === 'done' ? (
          <button type="button" onClick={() => setOpen(false)} className="btn btn-primary w-full">
            Continuar
          </button>
        ) : (
          <div className="flex gap-2">
            <button type="button" onClick={dismiss} className="btn btn-ghost flex-1">
              Agora não
            </button>
            <button type="button" onClick={() => void send()} disabled={!reason || phase === 'sending'} className="btn btn-primary flex-1">
              {phase === 'sending' ? 'Enviando...' : 'Enviar'}
            </button>
          </div>
        )
      }
    >
      {phase === 'done' ? (
        <p className="text-[15px] text-ink flex gap-2.5 items-start pt-1">
          <CheckCircle2 className="w-5 h-5 text-ok shrink-0 mt-0.5" aria-hidden="true" />
          Resposta recebida. Tudo o que você criou continua no app, e os planos ficam em Ajustes → Plano.
        </p>
      ) : (
        <div className="space-y-4 pt-1">
          <fieldset className="space-y-2">
            <legend className="sr-only">Motivo</legend>
            {EXIT_REASONS.map((r) => (
              <label
                key={r.id}
                className={`flex items-center gap-3 min-h-[2.75rem] px-3.5 rounded-lg border cursor-pointer ${
                  reason === r.id ? 'border-accent bg-accent/10' : 'border-line'
                }`}
              >
                <input type="radio" name="motivo" value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} className="accent-[rgb(var(--accent))]" />
                <span className="text-[14.5px] text-ink">{r.label}</span>
              </label>
            ))}
          </fieldset>
          <label className="block">
            <span className="text-[13px] text-ink2">Quer contar mais? (opcional)</span>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, 500))}
              rows={3}
              className="field !h-auto py-3 w-full mt-1.5 leading-relaxed resize-none"
              placeholder="O que faria você assinar?"
            />
          </label>
          {phase === 'error' && <p className="text-[13.5px] text-danger">Não consegui enviar. Confira a internet e tente de novo.</p>}
          <p className="text-[12px] text-ink3">A resposta fica ligada à sua conta e serve só para melhorar o app.</p>
        </div>
      )}
    </Sheet>
  );
};
