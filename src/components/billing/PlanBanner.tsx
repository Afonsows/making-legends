import React from 'react';
import { Crown, Hourglass } from 'lucide-react';
import { usePremiumGate } from '../../state/billingSelectors';
import { useBillingStore } from '../../state/useBillingStore';
import { formatDate } from '../../core/billing';

/**
 * Faixa na tela Hoje: aparece só com a cobrança ligada, nos 3 últimos dias do teste
 * e no plano grátis (com o uso do limite).
 */
export const PlanBanner: React.FC = () => {
  const { state, usage } = usePremiumGate();
  const openPaywall = useBillingStore((s) => s.openPaywall);
  if (!state.billingEnabled) return null;

  if (state.access === 'trial' && state.trialDaysLeft !== null && state.trialDaysLeft <= 3 && state.trialEndsAt) {
    return (
      <button type="button" onClick={() => openPaywall(null)} className="card w-full px-4 py-3 flex items-center gap-3 text-left">
        <Hourglass className="w-5 h-5 text-gold shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-ink">
            Teste grátis: {state.trialDaysLeft <= 1 ? 'último dia' : `faltam ${state.trialDaysLeft} dias`}
          </span>
          <span className="block text-[12.5px] text-ink2">Vai até {formatDate(state.trialEndsAt)}. Depois, o app segue no plano grátis.</span>
        </span>
        <span className="text-[13px] font-semibold text-accent shrink-0">Ver planos</span>
      </button>
    );
  }

  if (state.access === 'free') {
    const m = Math.min(usage.missions, 99);
    return (
      <button type="button" onClick={() => openPaywall(null)} className="card w-full px-4 py-3 flex items-center gap-3 text-left">
        <Crown className="w-5 h-5 text-gold shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-ink">Plano grátis</span>
          <span className="block text-[12.5px] text-ink2 tabular">
            {m} de {state.limits.missions} missões · {usage.challenges} de {state.limits.challenges} desafio
          </span>
        </span>
        <span className="text-[13px] font-semibold text-accent shrink-0">Ver planos</span>
      </button>
    );
  }
  return null;
};
