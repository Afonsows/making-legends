// Portão C — planos, teste grátis e o que o plano grátis libera.
// Regras puras. Quem decide de verdade é o servidor (public.my_entitlement e
// public.quote_plan); aqui o app só repete a conta para funcionar offline e sem conta.

export type Access = 'full' | 'paid' | 'trial' | 'free';

/** Chave geral e limites, lidos de public.app_config */
export interface BillingConfig {
  billingEnabled: boolean;
  billingStartedAt: string | null;
  trialDays: number;
  freeMissions: number;
  freeChallenges: number;
}

/** O acesso da pessoa logada, como o servidor calculou (public.my_entitlement) */
export interface Entitlement {
  access: Access;
  plan: string | null;
  lifetime: boolean;
  courtesy: boolean;
  periodEnd: string | null;
  trialEndsAt: string | null;
  checkedAt: string;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  periodDays: number | null;
  campaignOnly: boolean;
  maxInstallments: number;
  sort: number;
}

export interface Campaign {
  id: string;
  title: string;
  percentOff: number;
  planIds: string[];
  enablesLifetime: boolean;
  endsAt: string;
}

/** O que o plano grátis não tem (ou tem com limite) */
export type PremiumFeature =
  | 'missions'
  | 'challenges'
  | 'board'
  | 'dungeons'
  | 'journal'
  | 'meditation'
  | 'books'
  | 'nutrition'
  | 'workout'
  | 'seallock';

export const DEFAULT_LIMITS = { freeMissions: 5, freeChallenges: 1, trialDays: 7 };

/** Ferramentas do Arsenal que o plano grátis mantém */
export const FREE_TOOLS = ['body', 'pomodoro'] as const;

const TOOL_FEATURE: Record<string, PremiumFeature> = {
  nutrition: 'nutrition',
  books: 'books',
  meditation: 'meditation',
  seallock: 'seallock',
  workout: 'workout',
  journal: 'journal',
};

/** Recurso pago de uma ferramenta do Arsenal (null = grátis) */
export const toolFeature = (toolId: string): PremiumFeature | null => TOOL_FEATURE[toolId] ?? null;

/** Por que a tela de planos abriu */
export const FEATURE_REASON: Record<PremiumFeature, string> = {
  missions: 'O plano grátis tem até {n} missões ativas.',
  challenges: 'O plano grátis tem {n} desafio por vez.',
  board: 'Os quadros de operação fazem parte do plano completo.',
  dungeons: 'O portão da semana e os chefes fazem parte do plano completo.',
  journal: 'O Diário do Caçador faz parte do plano completo.',
  meditation: 'A trilha de meditação faz parte do plano completo.',
  books: 'A biblioteca de grimórios faz parte do plano completo.',
  nutrition: 'O Diário de Nutrição faz parte do plano completo.',
  workout: 'O Registro de Treinamento faz parte do plano completo.',
  seallock: 'O Selo de Bloqueio faz parte do plano completo.',
};

/** O que o plano completo libera (lista da tela de planos e da página de vendas) */
export const PREMIUM_PERKS = [
  'Missões e desafios sem limite',
  'Quadros de operação para projetos de 7 a 365 dias',
  'Portão da semana e chefes que levam dano do seu XP',
  'Arsenal completo: nutrição, treino, selo de foco e meditação',
  'Diário do Caçador com ditado por voz',
  'Biblioteca de grimórios',
];

/** O que fica no plano grátis para sempre */
export const FREE_PERKS = [
  'Até 5 missões e 1 desafio por vez',
  'XP, níveis, sequência e escudo',
  'Rank por atributo, do E ao S',
  'Diário do Corpo (água e sono) e Pomodoro',
];

const DAY = 86400000;

/** Teste grátis: a partir do início (cadastro ou primeiro uso) ou do dia em que a cobrança foi ligada */
export function trialEnd(startIso: string | null | undefined, config: Pick<BillingConfig, 'billingStartedAt' | 'trialDays'>): string | null {
  const start = Math.max(Date.parse(startIso || '') || 0, Date.parse(config.billingStartedAt || '') || 0);
  if (!start) return null;
  return new Date(start + config.trialDays * DAY).toISOString();
}

export interface AccessState {
  access: Access;
  billingEnabled: boolean;
  /** Fim do teste (ou null) */
  trialEndsAt: string | null;
  /** Dias inteiros que faltam do teste, arredondado para cima (0 = acabou) */
  trialDaysLeft: number | null;
  periodEnd: string | null;
  plan: string | null;
  lifetime: boolean;
  limits: { missions: number; challenges: number };
}

/**
 * Acesso que vale agora.
 * - Cobrança desligada (ou configuração ainda não lida): tudo liberado.
 * - Logado: o que o servidor disse, conferindo de novo as datas (o app pode ter ficado aberto dias).
 * - Sem conta: teste de N dias a partir do primeiro uso neste aparelho, depois o plano grátis.
 */
export function effectiveAccess(input: {
  config: BillingConfig | null;
  entitlement: Entitlement | null;
  loggedIn: boolean;
  localStart?: string | null;
  now: Date;
}): AccessState {
  const { config, entitlement, loggedIn, now } = input;
  const limits = {
    missions: config?.freeMissions ?? DEFAULT_LIMITS.freeMissions,
    challenges: config?.freeChallenges ?? DEFAULT_LIMITS.freeChallenges,
  };
  const base = { billingEnabled: Boolean(config?.billingEnabled), limits, periodEnd: null, plan: null, lifetime: false };
  if (!config?.billingEnabled) return { ...base, access: 'full', trialEndsAt: null, trialDaysLeft: null };

  const t = now.getTime();
  const daysLeft = (end: string | null) => (end ? Math.max(0, Math.ceil((Date.parse(end) - t) / DAY)) : null);

  if (loggedIn && entitlement) {
    const paid = entitlement.access === 'paid' && (entitlement.lifetime || !entitlement.periodEnd || Date.parse(entitlement.periodEnd) > t);
    const trialEndsAt = entitlement.trialEndsAt;
    if (paid) {
      return { ...base, access: 'paid', trialEndsAt, trialDaysLeft: null, periodEnd: entitlement.periodEnd, plan: entitlement.plan, lifetime: entitlement.lifetime };
    }
    if (entitlement.access === 'full') return { ...base, access: 'full', trialEndsAt: null, trialDaysLeft: null };
    const inTrial = Boolean(trialEndsAt && Date.parse(trialEndsAt) > t);
    return { ...base, access: inTrial ? 'trial' : 'free', trialEndsAt, trialDaysLeft: daysLeft(trialEndsAt) };
  }

  // Sem conta (ou logado sem resposta do servidor ainda): teste a partir do primeiro uso
  const trialEndsAt = trialEnd(input.localStart || now.toISOString(), config);
  const inTrial = Boolean(trialEndsAt && Date.parse(trialEndsAt) > t);
  return { ...base, access: inTrial ? 'trial' : 'free', trialEndsAt, trialDaysLeft: daysLeft(trialEndsAt) };
}

export const hasFullAccess = (access: Access): boolean => access !== 'free';

/** Se o recurso está liberado, com as contagens atuais para os que têm limite */
export function isAllowed(feature: PremiumFeature, state: Pick<AccessState, 'access' | 'limits'>, usage: { missions: number; challenges: number }): boolean {
  if (hasFullAccess(state.access)) return true;
  if (feature === 'missions') return usage.missions < state.limits.missions;
  if (feature === 'challenges') return usage.challenges < state.limits.challenges;
  return false;
}

export const reasonText = (feature: PremiumFeature, limits: { missions: number; challenges: number }): string =>
  FEATURE_REASON[feature].replace('{n}', String(feature === 'missions' ? limits.missions : limits.challenges));

/** R$ 14,90 */
export const formatBRL = (cents: number): string =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).replace(/ /g, ' ');

/** Preço por mês de um plano (null = vitalício ou mensal) */
export function monthlyEquivalent(priceCents: number, periodDays: number | null): number | null {
  if (!periodDays || periodDays < 60) return null;
  // 365 dias = 12 meses (R$ 89,90 → R$ 7,49)
  return Math.round(priceCents / Math.round(periodDays / 30.4375));
}

/** Custo por dia (página de vendas), arredondado para cima no centavo: nunca promete menos do que custa */
export function perDayCents(priceCents: number, periodDays: number | null): number | null {
  if (!periodDays || periodDays <= 0) return null;
  return Math.ceil(priceCents / periodDays);
}

/** Preço com a campanha aplicada (mesma conta do servidor) */
export function campaignPrice(plan: Plan, campaign: Campaign | null): { cents: number; percentOff: number } {
  if (!campaign || !campaign.planIds.includes(plan.id)) return { cents: plan.priceCents, percentOff: 0 };
  return { cents: Math.max(100, Math.round((plan.priceCents * (100 - campaign.percentOff)) / 100)), percentOff: campaign.percentOff };
}

/** Planos que aparecem agora: o vitalício só com campanha que o libera */
export function visiblePlans(plans: Plan[], campaign: Campaign | null): Plan[] {
  return plans
    .filter((p) => !p.campaignOnly || Boolean(campaign?.enablesLifetime && campaign.planIds.includes(p.id)))
    .sort((a, b) => a.sort - b.sort);
}

/** "até 05/01/2027" */
export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Texto curto do acesso atual, para Ajustes */
export function accessLabel(s: AccessState): string {
  if (s.access === 'full') return 'Acesso completo';
  if (s.access === 'paid') return s.lifetime ? 'Plano vitalício' : `Plano ${s.plan === 'anual' ? 'anual' : 'mensal'}${s.periodEnd ? ` até ${formatDate(s.periodEnd)}` : ''}`;
  if (s.access === 'trial') return `Teste grátis: ${s.trialDaysLeft === 1 ? 'falta 1 dia' : `faltam ${s.trialDaysLeft} dias`}`;
  return 'Plano grátis';
}
