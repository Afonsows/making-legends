import React from 'react';
import { useUserStore, ToastKind } from '../../state/useUserStore';
import { X } from 'lucide-react';
import { SystemTone } from './kit';
import { SystemFrame } from './SystemFrame';

/** Cada tipo de aviso vira uma janela do Sistema com a cor do seu significado. */
const KIND: Record<ToastKind, { tone: SystemTone; header: string }> = {
  success: { tone: 'blue', header: 'Notificação' },
  reward: { tone: 'gold', header: 'Recompensa' },
  shield: { tone: 'purple', header: 'Habilidade ativada' },
  card: { tone: 'purple', header: 'Notificação' },
  info: { tone: 'blue', header: 'Notificação' },
  warning: { tone: 'red', header: 'Alerta' },
};

/** Avisos do Sistema (sequência, escudo, recompensas, novos registros...). */
export const ToastHost: React.FC = () => {
  const { toasts, dismissToast } = useUserStore();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-host z-[120] flex flex-col items-center gap-3 px-4 pointer-events-none" aria-live="polite">
      {toasts.map((toast) => {
        const kind = KIND[toast.kind] || KIND.info;
        return (
          <div
            key={toast.id}
            role="status"
            className={`sys-window sys-${kind.tone} animate-sys-open pointer-events-auto w-full max-w-md px-4 pt-3 pb-3.5`}
          >
            <div className="sys-bg" aria-hidden="true" />
            <SystemFrame />
            <div className="flex items-center gap-2.5">
              <span className="sys-bang" aria-hidden="true">!</span>
              <span className="sys-title !text-[11px] flex-1">{kind.header}</span>
              <button onClick={() => dismissToast(toast.id)} className="icon-btn !w-8 !h-8 -mr-2 -my-1" aria-label="Fechar aviso">
                <X className="w-4 h-4" />
              </button>
            </div>
            <hr className="sys-rule my-2.5" />
            <div className="text-[15px] font-bold text-ink leading-snug">{toast.title}</div>
            {toast.message && <p className="text-[13px] text-ink2 mt-1 leading-snug">{toast.message}</p>}
          </div>
        );
      })}
    </div>
  );
};
