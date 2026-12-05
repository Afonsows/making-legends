import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useUserStore } from '../../state/useUserStore';
import { HEALTH_CONSENT_TEXT, LEGAL_VERSION } from './legalTexts';
import { SystemFrame } from '../ui/SystemFrame';

export interface ConsentState {
  terms: boolean;
  health: boolean;
}

/** As duas caixas do cadastro: termos/privacidade e, em separado, dados de saúde. */
export const ConsentChecks: React.FC<{ value: ConsentState; onChange: (v: ConsentState) => void; compact?: boolean }> = ({ value, onChange, compact }) => (
  <div className={`space-y-2.5 ${compact ? 'text-[11px]' : 'text-xs'} text-slate-300`}>
    <label className="flex gap-2.5 items-start">
      <input type="checkbox" checked={value.terms} onChange={(e) => onChange({ ...value, terms: e.target.checked })} className="mt-0.5" />
      <span>
        Li e aceito os{' '}
        <a href="/termos" target="_blank" rel="noopener" className="text-shinobi-gold underline">
          Termos de uso
        </a>{' '}
        e a{' '}
        <a href="/privacidade" target="_blank" rel="noopener" className="text-shinobi-gold underline">
          Política de Privacidade
        </a>
        .
      </span>
    </label>
    <label className="flex gap-2.5 items-start p-2.5 rounded-lg border border-shinobi-gold/40 bg-shinobi-gold/5">
      <input type="checkbox" checked={value.health} onChange={(e) => onChange({ ...value, health: e.target.checked })} className="mt-0.5" />
      <span>
        <b className="text-shinobi-gold">Dados de saúde.</b> {HEALTH_CONSENT_TEXT}
      </span>
    </label>
  </div>
);

export const consentMissing = (v: ConsentState): string | null =>
  !v.terms
    ? 'Aceite os Termos de uso e a Política de Privacidade para criar a conta.'
    : !v.health
    ? 'Para guardar o jogo na nuvem, autorize o uso dos dados de saúde (sem conta, nada sai do aparelho).'
    : null;

/**
 * Quem já tem conta e ainda não aceitou a versão atual dos textos vê este
 * pedido uma vez. "Agora não" fecha até a próxima abertura do app.
 */
export const ConsentUpdateModal: React.FC<{ visible: boolean }> = ({ visible }) => {
  const consents = useUserStore((s) => s.profile.consents);
  const recordConsents = useUserStore((s) => s.recordConsents);
  const [dismissed, setDismissed] = useState(false);
  const [value, setValue] = useState<ConsentState>({ terms: false, health: false });
  const [error, setError] = useState<string | null>(null);

  const upToDate = consents?.terms?.version === LEGAL_VERSION && consents?.health?.version === LEGAL_VERSION;
  if (!visible || upToDate || dismissed) return null;

  const accept = () => {
    const missing = consentMissing(value);
    if (missing) {
      setError(missing);
      return;
    }
    recordConsents({ terms: true, health: true }, LEGAL_VERSION);
  };

  return (
    <div className="modal-overlay z-[110] bg-black/80">
      <div className="sys-window sys-blue w-full max-w-md p-6 space-y-4 my-auto">
        <div className="sys-bg" aria-hidden="true" />
        <SystemFrame />
        <div className="flex items-center gap-2 font-bold text-ink">
          <ShieldCheck className="w-5 h-5 text-accent" /> Privacidade e termos
        </div>
        <p className="text-xs text-ink2">
          O app ganhou Termos de uso e uma Política de Privacidade. Como a sua conta guarda dados de saúde (avaliação, sono, medidas), precisamos do seu aceite para continuar guardando na nuvem.
        </p>
        <ConsentChecks value={value} onChange={setValue} />
        {error && <p className="text-xs text-danger">{error}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={() => setDismissed(true)} className="btn flex-1">
            Agora não
          </button>
          <button type="button" onClick={accept} className="btn btn-primary flex-1">
            Aceitar e continuar
          </button>
        </div>
      </div>
    </div>
  );
};
