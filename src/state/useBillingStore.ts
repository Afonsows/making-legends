import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '../services/supabase';
import type { BillingConfig, Campaign, Entitlement, Plan, PremiumFeature } from '../core/billing';

/** Preço calculado pelo servidor (public.quote_plan) */
export interface Quote {
  ok: boolean;
  error?: string;
  plan?: string;
  name?: string;
  priceCents?: number;
  listCents?: number;
  percentOff?: number;
  campaignTitle?: string | null;
  endsAt?: string | null;
  coupon?: 'ok' | 'invalido' | 'outro_plano' | null;
}

export type CheckoutResult = { url: string } | { error: string };

interface BillingState {
  config: BillingConfig | null;
  plans: Plan[];
  campaign: Campaign | null;
  entitlement: Entitlement | null;
  /** Conta logada (o acesso do servidor só vale para ela) */
  userId: string | null;
  loadedAt: string | null;
  paywall: { open: boolean; feature: PremiumFeature | null };

  setUser: (id: string | null) => void;
  refresh: () => Promise<void>;
  refreshEntitlement: () => Promise<Entitlement | null>;
  openPaywall: (feature?: PremiumFeature | null) => void;
  closePaywall: () => void;
  quote: (plan: string, coupon?: string) => Promise<Quote>;
  startCheckout: (plan: string, coupon?: string) => Promise<CheckoutResult>;
}

type Row = Record<string, unknown>;
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown) => (typeof v === 'string' ? v : null);

const toConfig = (r: Row): BillingConfig => ({
  billingEnabled: r.billing_enabled === true,
  billingStartedAt: str(r.billing_started_at),
  trialDays: num(r.trial_days, 7),
  freeMissions: num(r.free_missions, 5),
  freeChallenges: num(r.free_challenges, 1),
});

const toPlan = (r: Row): Plan => ({
  id: String(r.id),
  name: String(r.name),
  description: String(r.description ?? ''),
  priceCents: num(r.price_cents, 0),
  periodDays: typeof r.period_days === 'number' ? r.period_days : null,
  campaignOnly: r.campaign_only === true,
  maxInstallments: num(r.max_installments, 1),
  sort: num(r.sort, 0),
});

const toCampaign = (r: Row): Campaign => ({
  id: String(r.id),
  title: String(r.title),
  percentOff: num(r.percent_off, 0),
  planIds: Array.isArray(r.plan_ids) ? (r.plan_ids as string[]) : [],
  enablesLifetime: r.enables_lifetime === true,
  endsAt: String(r.ends_at),
});

const toEntitlement = (r: Row): Entitlement | null => {
  if (r.ok !== true) return null;
  const access = r.access;
  return {
    access: access === 'paid' || access === 'trial' || access === 'free' ? access : 'full',
    plan: str(r.plan),
    lifetime: r.lifetime === true,
    courtesy: r.courtesy === true,
    periodEnd: str(r.period_end),
    trialEndsAt: str(r.trial_ends_at),
    checkedAt: new Date().toISOString(),
  };
};

/** Mensagem para cada erro da função de checkout */
export const CHECKOUT_ERRORS: Record<string, string> = {
  sem_login: 'Entre na sua conta para assinar.',
  cobranca_desligada: 'As assinaturas ainda não abriram. Seu acesso continua completo.',
  nao_configurado: 'O pagamento ainda está sendo configurado. Tente de novo mais tarde.',
  fora_de_campanha: 'O vitalício só aparece em campanhas.',
  plano: 'Esse plano não está disponível agora.',
  mercadopago: 'O Mercado Pago não respondeu. Tente de novo em alguns minutos.',
  rede: 'Sem conexão. Confira a internet e tente de novo.',
};

/**
 * Planos, campanha aberta e o acesso da conta. A configuração e os planos são públicos;
 * o acesso vem de public.my_entitlement. Tudo fica guardado para funcionar offline.
 */
export const useBillingStore = create<BillingState>()(
  persist(
    (set, get) => ({
      config: null,
      plans: [],
      campaign: null,
      entitlement: null,
      userId: null,
      loadedAt: null,
      paywall: { open: false, feature: null },

      setUser: (id) => {
        if (get().userId === id) return;
        set({ userId: id, entitlement: null });
        if (id) void get().refreshEntitlement();
      },

      refresh: async () => {
        try {
          const [cfg, plans, camp] = await Promise.all([
            supabase.from('app_config').select('*').eq('id', 1).maybeSingle(),
            supabase.from('plans').select('*').order('sort'),
            supabase.from('campaigns').select('id,title,percent_off,plan_ids,enables_lifetime,ends_at').order('percent_off', { ascending: false }).limit(1),
          ]);
          if (cfg.error && plans.error) return; // offline: fica o que estava guardado
          set({
            config: cfg.data ? toConfig(cfg.data as Row) : get().config,
            plans: plans.data ? (plans.data as Row[]).map(toPlan) : get().plans,
            campaign: camp.data && camp.data[0] ? toCampaign(camp.data[0] as Row) : camp.error ? get().campaign : null,
            loadedAt: new Date().toISOString(),
          });
        } catch {
          /* offline */
        }
        if (get().userId) await get().refreshEntitlement();
      },

      refreshEntitlement: async () => {
        const uid = get().userId;
        if (!uid) return null;
        try {
          const { data, error } = await supabase.rpc('my_entitlement');
          if (error || !data) return get().entitlement;
          const ent = toEntitlement(data as Row);
          if (get().userId === uid) set({ entitlement: ent });
          return ent;
        } catch {
          return get().entitlement;
        }
      },

      openPaywall: (feature = null) => set({ paywall: { open: true, feature } }),
      closePaywall: () => set({ paywall: { open: false, feature: null } }),

      quote: async (plan, coupon) => {
        try {
          const { data, error } = await supabase.rpc('quote_plan', { p_plan: plan, p_coupon: coupon?.trim() || null });
          if (error || !data) return { ok: false, error: 'rede' };
          const r = data as Row;
          return {
            ok: r.ok === true,
            error: str(r.error) ?? undefined,
            plan: str(r.plan) ?? undefined,
            name: str(r.name) ?? undefined,
            priceCents: num(r.price_cents, 0),
            listCents: num(r.list_cents, 0),
            percentOff: num(r.percent_off, 0),
            campaignTitle: str(r.campaign_title),
            endsAt: str(r.ends_at),
            coupon: (str(r.coupon) as Quote['coupon']) ?? null,
          };
        } catch {
          return { ok: false, error: 'rede' };
        }
      },

      startCheckout: async (plan, coupon) => {
        try {
          const { data, error } = await supabase.functions.invoke('checkout', { body: { plan, coupon: coupon?.trim() || undefined } });
          if (data && typeof (data as Row).url === 'string') return { url: (data as Row).url as string };
          // Erro da função: o corpo traz o código
          let code = 'mercadopago';
          const ctx = (error as { context?: Response } | null)?.context;
          if (ctx && typeof ctx.json === 'function') {
            const body = (await ctx.json().catch(() => null)) as Row | null;
            if (body && typeof body.error === 'string') code = body.error;
          } else if (data && typeof (data as Row).error === 'string') code = (data as Row).error as string;
          return { error: code };
        } catch {
          return { error: 'rede' };
        }
      },
    }),
    {
      name: 'ml-billing',
      version: 1,
      partialize: (s) => ({ config: s.config, plans: s.plans, campaign: s.campaign, entitlement: s.entitlement, userId: s.userId, loadedAt: s.loadedAt }),
    },
  ),
);

// Só no ambiente de desenvolvimento: permite simular a cobrança ligada pelo console
if (import.meta.env.DEV) (window as unknown as { __billing?: typeof useBillingStore }).__billing = useBillingStore;
