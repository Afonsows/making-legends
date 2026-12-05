import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, Crown, Loader2, LogIn, Tag } from 'lucide-react';
import { Sheet } from '../ui/kit';
import { useBillingStore, CHECKOUT_ERRORS, Quote } from '../../state/useBillingStore';
import { useAccessState, useUsageCounts } from '../../state/billingSelectors';
import {
  PREMIUM_PERKS,
  campaignPrice,
  formatBRL,
  formatDate,
  monthlyEquivalent,
  reasonText,
  visiblePlans,
} from '../../core/billing';

/**
 * Tela de planos: abre quando o plano grátis chega no limite (com o motivo)
 * ou pelos Ajustes. O pagamento é feito no Mercado Pago (Pix ou cartão).
 */
export const PaywallSheet: React.FC<{ isLoggedIn: boolean; onOpenAuth: () => void }> = ({ isLoggedIn, onOpenAuth }) => {
  const { paywall, closePaywall, plans, campaign, quote, startCheckout } = useBillingStore();
  const state = useAccessState();
  const usage = useUsageCounts();
  const visible = useMemo(() => visiblePlans(plans, campaign), [plans, campaign]);

  const [selected, setSelected] = useState<string>('anual');
  const [couponOpen, setCouponOpen] = useState(false);
  const [coupon, setCoupon] = useState('');
  const [quoted, setQuoted] = useState<Quote | null>(null);
  const [busy, setBusy] = useState<'quote' | 'pay' | null>(null);
  const [error, setError] = useState('');

  // Ao abrir: plano anual (ou o primeiro que existir) e sem cupom
  useEffect(() => {
    if (!paywall.open) return;
    setSelected(visible.some((p) => p.id === 'anual') ? 'anual' : visible[0]?.id || 'mensal');
    setQuoted(null);
    setError('');
    // Recarrega preços e campanha ao abrir
    void useBillingStore.getState().refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paywall.open]);

  // Cupom aplicado vale para o plano em que foi conferido
  useEffect(() => setQuoted((q) => (q && q.plan === selected ? q : null)), [selected]);

  const plan = visible.find((p) => p.id === selected) || visible[0];
  const local = plan ? campaignPrice(plan, campaign) : null;
  const price = quoted?.ok && quoted.priceCents ? quoted.priceCents : local?.cents ?? 0;
  const off = quoted?.ok ? quoted.percentOff ?? 0 : local?.percentOff ?? 0;

  const applyCoupon = async () => {
    if (!plan || !coupon.trim()) return;
    setBusy('quote');
    setError('');
    const q = await quote(plan.id, coupon);
    setBusy(null);
    setQuoted(q);
    if (!q.ok) setError(CHECKOUT_ERRORS[q.error || ''] || 'Não deu para conferir o cupom agora.');
  };

  const pay = async () => {
    if (!plan) return;
    if (!isLoggedIn) {
      closePaywall();
      onOpenAuth();
      return;
    }
    setBusy('pay');
    setError('');
    const res = await startCheckout(plan.id, quoted?.coupon === 'ok' ? coupon : undefined);
    if ('url' in res) {
      window.location.href = res.url;
      return;
    }
    setBusy(null);
    setError(CHECKOUT_ERRORS[res.error] || 'Não deu para abrir o pagamento agora. Tente de novo.');
  };

  const couponNote =
    quoted?.coupon === 'ok'
      ? off > 0 && quoted.campaignTitle
        ? `Desconto aplicado: ${off}% (${quoted.campaignTitle})`
        : 'Cupom aplicado.'
      : quoted?.coupon === 'invalido'
        ? 'Cupom inválido ou vencido.'
        : quoted?.coupon === 'outro_plano'
          ? 'Esse cupom não vale para este plano.'
          : '';

  const subtitle = paywall.feature
    ? reasonText(paywall.feature, state.limits)
    : 'Desbloqueie o Sistema completo, sem limites.';

  return (
    <Sheet
      isOpen={paywall.open}
      onClose={closePaywall}
      title="Plano completo"
      subtitle={subtitle}
      zIndex={115}
      footer={
        state.billingEnabled ? (
          <div className="space-y-2">
            {error && (
              <p className="text-[13px] text-danger flex gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {error}
              </p>
            )}
            <button type="button" onClick={pay} disabled={!plan || busy !== null} className="btn btn-solid w-full disabled:opacity-60">
              {busy === 'pay' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Abrindo o Mercado Pago...
                </>
              ) : isLoggedIn ? (
                <>Pagar {formatBRL(price)} com Pix ou cartão</>
              ) : (
                <>
                  <LogIn className="w-4 h-4" /> Entrar ou criar conta para assinar
                </>
              )}
            </button>
            <p className="text-[11.5px] text-ink3 leading-snug text-center">
              Pagamento único, sem renovação automática. Garantia de 7 dias: se não gostar, devolvemos o valor.{' '}
              <a href="/termos" target="_blank" rel="noreferrer" className="underline">
                Termos
              </a>
            </p>
          </div>
        ) : undefined
      }
    >
      {!state.billingEnabled ? (
        <p className="text-[14px] text-ink2">As assinaturas ainda não abriram. Por enquanto, o seu acesso é completo.</p>
      ) : (
        <div className="space-y-4">
          {state.access === 'trial' && state.trialEndsAt && (
            <p className="text-[13px] text-ink2">
              Seu teste grátis vai até {formatDate(state.trialEndsAt)}. Depois dele, o app continua no plano grátis
              {usage.missions > state.limits.missions ? `, e as missões além de ${state.limits.missions} ficam como estão, sem novas` : ''}.
            </p>
          )}

          {campaign && (
            <div className="sys-window sys-gold px-4 py-3">
              <div className="sys-bg" aria-hidden="true" />
              <div className="flex items-center gap-2 text-[14px] font-bold text-gold">
                <Crown className="w-4 h-4" /> {campaign.title}
                {campaign.percentOff > 0 && <span className="ml-auto tabular">-{campaign.percentOff}%</span>}
              </div>
              <p className="text-[12.5px] text-ink2 mt-0.5">Até {formatDate(campaign.endsAt)}.</p>
            </div>
          )}

          <div role="radiogroup" aria-label="Escolha o plano" className="space-y-2">
            {visible.map((p) => {
              const cp = campaignPrice(p, campaign);
              const shown = quoted?.ok && quoted.plan === p.id && quoted.priceCents ? quoted.priceCents : cp.cents;
              const monthly = monthlyEquivalent(shown, p.periodDays);
              const active = p.id === plan?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelected(p.id)}
                  className={`w-full text-left rounded-lg border px-4 py-3 flex items-center gap-3 transition-colors ${
                    active ? 'border-accent bg-accent/10' : 'border-line bg-surface2'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 grid place-items-center shrink-0 ${active ? 'border-accent' : 'border-ink3'}`}
                    aria-hidden="true"
                  >
                    {active && <span className="w-2.5 h-2.5 rounded-full bg-accent" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 flex-wrap">
                      <span className="text-[15px] font-bold text-ink">{p.name}</span>
                      {p.id === 'anual' && <span className="text-[10.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border border-current text-gold">Mais vantajoso</span>}
                    </span>
                    <span className="block text-[12.5px] text-ink2">
                      {p.periodDays === null ? 'Pague uma vez, use para sempre' : p.periodDays >= 365 ? '12 meses' : `${p.periodDays} dias`}
                      {p.maxInstallments > 1 ? ` · até ${p.maxInstallments}x no cartão` : ''}
                    </span>
                  </span>
                  <span className="text-right shrink-0">
                    {shown < p.priceCents && <span className="block text-[11.5px] text-ink3 line-through tabular">{formatBRL(p.priceCents)}</span>}
                    <span className="block text-[16px] font-bold text-ink tabular">{formatBRL(shown)}</span>
                    {monthly && <span className="block text-[11.5px] text-ink2 tabular">{formatBRL(monthly)} por mês</span>}
                  </span>
                </button>
              );
            })}
          </div>

          {couponOpen ? (
            <div className="space-y-1.5">
              <div className="flex gap-2">
                <input
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                  placeholder="CUPOM"
                  className="field flex-1 uppercase"
                  maxLength={30}
                  aria-label="Cupom de desconto"
                />
                <button type="button" onClick={applyCoupon} disabled={busy !== null || !coupon.trim()} className="btn btn-ghost disabled:opacity-50">
                  {busy === 'quote' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Aplicar'}
                </button>
              </div>
              {couponNote && <p className={`text-[12.5px] ${quoted?.coupon === 'ok' ? 'text-ok' : 'text-danger'}`}>{couponNote}</p>}
            </div>
          ) : (
            <button type="button" onClick={() => setCouponOpen(true)} className="text-[13px] text-accent inline-flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" /> Tenho um cupom
            </button>
          )}

          <ul className="space-y-1.5 pt-1">
            {PREMIUM_PERKS.map((perk) => (
              <li key={perk} className="flex gap-2 text-[13.5px] text-ink">
                <Check className="w-4 h-4 text-ok shrink-0 mt-0.5" /> {perk}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
};
