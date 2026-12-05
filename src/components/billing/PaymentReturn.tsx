import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import { Sheet } from '../ui/kit';
import { useBillingStore } from '../../state/useBillingStore';
import { formatDate } from '../../core/billing';

type Phase = 'checking' | 'done' | 'pending' | 'failed' | 'slow';

/** Lê ?pagamento=ok|pendente|falhou (volta do Mercado Pago) e tira da barra de endereço */
function readReturn(): 'ok' | 'pendente' | 'falhou' | null {
  const params = new URLSearchParams(window.location.search);
  const v = params.get('pagamento');
  if (v !== 'ok' && v !== 'pendente' && v !== 'falhou') return null;
  params.delete('pagamento');
  params.delete('checkout');
  ['collection_id', 'collection_status', 'payment_id', 'status', 'external_reference', 'payment_type', 'merchant_order_id', 'preference_id', 'site_id', 'processing_mode', 'merchant_account_id'].forEach((k) =>
    params.delete(k),
  );
  const rest = params.toString();
  window.history.replaceState(null, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
  return v;
}

/**
 * Volta do pagamento: confere no servidor até o plano aparecer (o webhook do
 * Mercado Pago costuma chegar em segundos; o Pix pode levar alguns minutos).
 */
export const PaymentReturn: React.FC = () => {
  const [ret] = useState(readReturn);
  const [phase, setPhase] = useState<Phase>(ret === 'falhou' ? 'failed' : 'checking');
  const [open, setOpen] = useState(ret !== null);
  const userId = useBillingStore((s) => s.userId);
  const entitlement = useBillingStore((s) => s.entitlement);
  const tries = useRef(0);

  useEffect(() => {
    if (!ret || ret === 'falhou' || !userId) return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      const ent = await useBillingStore.getState().refreshEntitlement();
      if (stop) return;
      if (ent?.access === 'paid') return setPhase('done');
      tries.current += 1;
      if (tries.current >= 30) return setPhase(ret === 'pendente' ? 'pending' : 'slow');
      setTimeout(tick, 3000);
    };
    void tick();
    return () => {
      stop = true;
    };
  }, [ret, userId]);

  if (!ret) return null;
  const close = () => setOpen(false);
  const until = entitlement?.lifetime ? 'para sempre' : entitlement?.periodEnd ? `até ${formatDate(entitlement.periodEnd)}` : '';

  return (
    <Sheet isOpen={open} onClose={close} title={phase === 'done' ? 'Plano liberado' : phase === 'failed' ? 'Pagamento não concluído' : 'Confirmando o pagamento'} zIndex={120}>
      <div className="space-y-4 pt-1">
        {phase === 'checking' && (
          <p className="text-[14px] text-ink2 flex gap-2.5 items-start">
            <Loader2 className="w-5 h-5 animate-spin text-accent shrink-0" />
            {ret === 'pendente' ? 'O Mercado Pago está processando. No Pix, a confirmação costuma levar poucos minutos.' : 'Recebendo a confirmação do Mercado Pago...'}
          </p>
        )}
        {phase === 'done' && (
          <p className="text-[15px] text-ink flex gap-2.5 items-start">
            <CheckCircle2 className="w-5 h-5 text-ok shrink-0 mt-0.5" />
            Pagamento confirmado. O plano completo está liberado {until} em todos os seus aparelhos.
          </p>
        )}
        {(phase === 'pending' || phase === 'slow') && (
          <p className="text-[14px] text-ink2 flex gap-2.5 items-start">
            <Clock className="w-5 h-5 text-gold shrink-0" />
            A confirmação ainda não chegou. Assim que o Mercado Pago aprovar, o plano é liberado sozinho. Pode fechar esta tela.
          </p>
        )}
        {phase === 'failed' && (
          <p className="text-[14px] text-ink2 flex gap-2.5 items-start">
            <XCircle className="w-5 h-5 text-danger shrink-0" />
            O pagamento não foi concluído e nada foi cobrado. Você pode tentar de novo com outra forma de pagamento.
          </p>
        )}
        {!userId && phase === 'checking' && <p className="text-[13px] text-ink3">Entre na mesma conta usada no pagamento para ver o plano.</p>}
        <div className="flex gap-2">
          {phase === 'failed' && (
            <button
              type="button"
              onClick={() => {
                close();
                useBillingStore.getState().openPaywall(null);
              }}
              className="btn btn-primary flex-1"
            >
              Tentar de novo
            </button>
          )}
          <button type="button" onClick={close} className="btn btn-ghost flex-1">
            {phase === 'done' ? 'Continuar' : 'Fechar'}
          </button>
        </div>
      </div>
    </Sheet>
  );
};
