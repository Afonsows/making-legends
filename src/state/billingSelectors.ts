import { useCallback, useMemo } from 'react';
import { AccessState, PremiumFeature, effectiveAccess, isAllowed } from '../core/billing';
import { looseMissions } from '../core/challenges';
import { useBillingStore } from './useBillingStore';
import { useChallengeContext, useChallengeViews } from './challengeSelectors';
import { useUserStore } from './useUserStore';

/** Acesso que vale agora (cobrança desligada = tudo liberado) */
export function useAccessState(): AccessState {
  const config = useBillingStore((s) => s.config);
  const entitlement = useBillingStore((s) => s.entitlement);
  const userId = useBillingStore((s) => s.userId);
  const createdAt = useUserStore((s) => s.profile.createdAt);
  // A hora entra na conta para o fim do teste valer sem reabrir o app
  const hour = new Date().toISOString().slice(0, 13);
  return useMemo(
    () => effectiveAccess({ config, entitlement, loggedIn: Boolean(userId), localStart: createdAt, now: new Date() }),
    [config, entitlement, userId, createdAt, hour],
  );
}

/** Missões ativas (avulsas e dos desafios em andamento) e desafios em andamento */
export function useUsageCounts(): { missions: number; challenges: number } {
  const { open } = useChallengeViews();
  const { ctx } = useChallengeContext();
  return useMemo(() => {
    const loose = looseMissions(ctx.missions, ctx.links).length;
    const inChallenges = open.reduce((n, v) => n + v.habits.length, 0);
    return { missions: loose + inChallenges, challenges: open.length };
  }, [open, ctx]);
}

/**
 * Portão do plano grátis: `guard('missions', abrir)` faz a ação se estiver liberada,
 * ou abre a tela de planos com o motivo.
 */
export function usePremiumGate() {
  const state = useAccessState();
  const usage = useUsageCounts();
  const openPaywall = useBillingStore((s) => s.openPaywall);
  const allowed = useCallback((feature: PremiumFeature) => isAllowed(feature, state, usage), [state, usage]);
  const guard = useCallback(
    (feature: PremiumFeature, action: () => void) => {
      if (allowed(feature)) action();
      else openPaywall(feature);
    },
    [allowed, openPaywall],
  );
  const locked = useCallback((feature: PremiumFeature) => !allowed(feature), [allowed]);
  return { state, usage, allowed, guard, locked };
}
