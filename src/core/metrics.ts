// Portão B — painel de métricas (só o dono). Os números vêm de public.admin_metrics;
// aqui ficam só a leitura do JSON e a régua que decide o app nativo.

export interface RetentionWindow {
  /** Contas que já passaram da janela inteira */
  eligible: number;
  /** Dessas, quantas usaram o app dentro da janela */
  kept: number;
}

export interface Metrics {
  generatedAt: string;
  billingEnabled: boolean;
  billingStartedAt: string | null;
  accounts: number;
  onboarded: number;
  withActiveDay: number;
  withDoneDay: number;
  with7DoneDays: number;
  activeToday: number;
  active7d: number;
  active30d: number;
  avgStreakActive: number;
  bestStreak: number;
  retention: { d1: RetentionWindow; d7: RetentionWindow; d30: RetentionWindow };
  signupsByWeek: { week: string; n: number }[];
  inTrial: number;
  trialEnded: number;
  trialEndedPaid: number;
  payingNow: number;
  payingByPlan: Record<string, number>;
  revenueCents: number;
  revenue30dCents: number;
  paymentsApproved: number;
  refunds: number;
  waitlist: number;
  waitlist7d: number;
  waitlistSources: Record<string, number>;
  exitReasons: Record<string, number>;
  exitComments: { reason: string; comment: string; at: string }[];
}

type Row = Record<string, unknown>;
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0);
const s = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const rec = (v: unknown): Record<string, number> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v as Row).map(([k, x]) => [k, n(x)]));
};
const win = (v: unknown): RetentionWindow => {
  const r = (v && typeof v === 'object' ? v : {}) as Row;
  return { eligible: n(r.eligible), kept: n(r.kept) };
};

/** Lê o JSON de admin_metrics (null = sem permissão ou resposta estranha) */
export function parseMetrics(raw: unknown): Metrics | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Row;
  if (r.ok !== true) return null;
  const ret = (r.retention && typeof r.retention === 'object' ? r.retention : {}) as Row;
  return {
    generatedAt: s(r.generated_at) ?? new Date().toISOString(),
    billingEnabled: r.billing_enabled === true,
    billingStartedAt: s(r.billing_started_at),
    accounts: n(r.accounts),
    onboarded: n(r.onboarded),
    withActiveDay: n(r.with_active_day),
    withDoneDay: n(r.with_done_day),
    with7DoneDays: n(r.with_7_done_days),
    activeToday: n(r.active_today),
    active7d: n(r.active_7d),
    active30d: n(r.active_30d),
    avgStreakActive: n(r.avg_streak_active),
    bestStreak: n(r.best_streak),
    retention: { d1: win(ret.d1), d7: win(ret.d7), d30: win(ret.d30) },
    signupsByWeek: Array.isArray(r.signups_by_week)
      ? (r.signups_by_week as Row[]).map((w) => ({ week: String(w.week ?? ''), n: n(w.n) }))
      : [],
    inTrial: n(r.in_trial),
    trialEnded: n(r.trial_ended),
    trialEndedPaid: n(r.trial_ended_paid),
    payingNow: n(r.paying_now),
    payingByPlan: rec(r.paying_by_plan),
    revenueCents: n(r.revenue_cents),
    revenue30dCents: n(r.revenue_30d_cents),
    paymentsApproved: n(r.payments_approved),
    refunds: n(r.refunds),
    waitlist: n(r.waitlist),
    waitlist7d: n(r.waitlist_7d),
    waitlistSources: rec(r.waitlist_sources),
    exitReasons: rec(r.exit_reasons),
    exitComments: Array.isArray(r.exit_comments)
      ? (r.exit_comments as Row[]).map((c) => ({ reason: String(c.reason ?? ''), comment: String(c.comment ?? ''), at: String(c.at ?? '') }))
      : [],
  };
}

/** Porcentagem inteira (null quando não há base) */
export const pct = (part: number, whole: number): number | null => (whole > 0 ? Math.round((part / whole) * 100) : null);

export const pctLabel = (p: number | null): string => (p === null ? '—' : `${p}%`);

/**
 * Régua do Portão B (sugestão, ajustável aqui): depois de 60 dias de vendas abertas
 * e 300 cadastros, 10% ou mais ainda usando na semana do dia 30 e 3% ou mais pagando.
 */
export const REGUA = { days: 60, signups: 300, d30Pct: 10, payingPct: 3 } as const;

export type GoalState = 'sem_dados' | 'abaixo' | 'na_meta';

export interface ReguaResult {
  d30: { pct: number | null; state: GoalState };
  paying: { pct: number | null; state: GoalState };
  /** Dias desde que a cobrança abriu (null = ainda fechada) */
  daysOpen: number | null;
  signups: number;
  /** cedo = ainda sem tempo ou cadastros; passou = bateu as duas metas; abaixo = não bateu */
  verdict: 'cedo' | 'passou' | 'abaixo';
}

/** A meta é conferida no valor exato (2,8% não vira 3% por arredondamento) */
const goal = (part: number, whole: number, target: number): GoalState =>
  whole <= 0 ? 'sem_dados' : (part / whole) * 100 >= target ? 'na_meta' : 'abaixo';

export function evaluateRegua(m: Metrics, now: Date = new Date()): ReguaResult {
  const d30 = pct(m.retention.d30.kept, m.retention.d30.eligible);
  const paying = pct(m.payingNow, m.accounts);
  const start = m.billingEnabled && m.billingStartedAt ? Date.parse(m.billingStartedAt) : NaN;
  const daysOpen = Number.isFinite(start) ? Math.max(0, Math.floor((now.getTime() - start) / 86400000)) : null;
  const res = {
    d30: { pct: d30, state: goal(m.retention.d30.kept, m.retention.d30.eligible, REGUA.d30Pct) },
    paying: { pct: paying, state: goal(m.payingNow, m.accounts, REGUA.payingPct) },
    daysOpen,
    signups: m.accounts,
  };
  const early = daysOpen === null || daysOpen < REGUA.days || m.accounts < REGUA.signups;
  const verdict = early ? 'cedo' : res.d30.state === 'na_meta' && res.paying.state === 'na_meta' ? 'passou' : 'abaixo';
  return { ...res, verdict };
}

/** Motivos da pergunta de quem termina o teste sem assinar (mesma lista do banco) */
export const EXIT_REASONS: { id: string; label: string }[] = [
  { id: 'preco', label: 'O preço não cabe agora' },
  { id: 'pouco_uso', label: 'Usei pouco o app' },
  { id: 'faltou_recurso', label: 'Faltou algo que eu precisava' },
  { id: 'dificil', label: 'Achei difícil de usar' },
  { id: 'outro_app', label: 'Uso outro app' },
  { id: 'so_testando', label: 'Só estava conhecendo' },
  { id: 'outro', label: 'Outro motivo' },
];

export const exitReasonLabel = (id: string): string => EXIT_REASONS.find((r) => r.id === id)?.label ?? id;

/** "12/10" a partir de "2026-10-12" */
export const shortDay = (iso: string): string => {
  const [, m, d] = iso.slice(0, 10).split('-');
  return d && m ? `${d}/${m}` : iso;
};
