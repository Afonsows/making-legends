import React, { useEffect, useMemo } from 'react';
import { Check, Crown, Flame, Shield, Smartphone, Sparkles, Swords, Target } from 'lucide-react';
import { useBillingStore } from '../../state/useBillingStore';
import { FREE_PERKS, PREMIUM_PERKS, campaignPrice, formatBRL, formatDate, monthlyEquivalent, visiblePlans } from '../../core/billing';

const STEPS = [
  { icon: Target, title: 'Avaliação de Despertar', text: 'Em 2 minutos o Sistema mede onde você está e monta missões do seu rank, de E a S.' },
  { icon: Swords, title: 'Missões do dia', text: 'Cada missão cumprida vira XP no atributo certo e golpe no chefe da semana.' },
  { icon: Flame, title: 'Sequência e desafios', text: 'Desafios de 7 a 365 dias, escudo para os dias ruins e ranks que só sobem com prova.' },
];

const FAQ = [
  { q: 'Preciso de cartão para o teste grátis?', a: 'Não. Os 7 dias começam quando você cria a conta, sem pedir pagamento. Se não assinar, o app segue no plano grátis.' },
  { q: 'A assinatura renova sozinha?', a: 'Não. Cada plano é um pagamento único pelo Mercado Pago, sem cobrança automática. Quando estiver acabando, o app avisa.' },
  { q: 'Como posso pagar?', a: 'Pix ou cartão de crédito, pelo Mercado Pago. O anual pode ser parcelado em até 6 vezes no cartão.' },
  { q: 'E se eu não gostar?', a: 'Garantia de 7 dias: peça a devolução nesse prazo e você recebe todo o valor de volta.' },
  { q: 'O que acontece quando o plano acaba?', a: 'A conta volta para o plano grátis e nada é apagado. O que você criou continua lá.' },
  { q: 'Funciona no iPhone e no Android?', a: 'Sim. Abra o site no celular e adicione à tela de início: o app abre em tela cheia, funciona sem internet e sincroniza entre aparelhos.' },
];

/** /planos: página de vendas, com preços e campanha lidos do banco */
export const SalesPage: React.FC = () => {
  const { config, plans, campaign, refresh } = useBillingStore();
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const open = Boolean(config?.billingEnabled);
  const visible = useMemo(() => visiblePlans(plans, campaign), [plans, campaign]);

  return (
    <div className="pt-8 space-y-12">
      <section className="space-y-4">
        <div className="t-label text-accent">{open ? 'Making Legends · plano completo' : 'Making Legends · lançamento em breve'}</div>
        <h1 className="t-title text-[34px] leading-tight text-ink">Seus hábitos viram um jogo de caçador.</h1>
        <p className="text-[16px] text-ink2 leading-relaxed">
          Missões do seu rank, chefes que levam dano do seu XP e uma sequência que você não quer quebrar. O Sistema mostra a evolução de cada atributo, do Rank E ao S.
        </p>
        <div className="flex flex-wrap gap-2.5">
          {open ? (
            <>
              <a href="/" className="btn btn-solid">
                <Sparkles className="w-4 h-4" /> Começar 7 dias grátis
              </a>
              <a href="/?planos=1" className="btn btn-ghost">
                Já tenho conta: assinar
              </a>
            </>
          ) : (
            <>
              <a href="/lista-de-espera?origem=planos" className="btn btn-solid">
                Entrar na lista de espera
              </a>
              <a href="/" className="btn btn-ghost">
                Experimentar agora
              </a>
            </>
          )}
        </div>
        {open && <p className="text-[13px] text-ink3">Sem cartão no teste. Depois dele, o plano grátis continua para sempre.</p>}
      </section>

      <section className="space-y-3">
        <h2 className="text-[20px] font-bold text-ink">Como funciona</h2>
        <ol className="space-y-2.5">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card p-4 flex gap-3">
              <s.icon className="w-5 h-5 text-accent shrink-0 mt-0.5" />
              <span>
                <span className="block text-[15px] font-semibold text-ink">
                  {i + 1}. {s.title}
                </span>
                <span className="block text-[14px] text-ink2 mt-0.5">{s.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className="text-[20px] font-bold text-ink">Grátis ou completo</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="card p-4">
            <div className="text-[15px] font-bold text-ink">Plano grátis</div>
            <div className="text-[13px] text-ink3 mb-2">para sempre</div>
            <ul className="space-y-1.5">
              {FREE_PERKS.map((p) => (
                <li key={p} className="flex gap-2 text-[14px] text-ink2">
                  <Check className="w-4 h-4 text-ink3 shrink-0 mt-0.5" /> {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="sys-window sys-gold p-4">
            <div className="sys-bg" aria-hidden="true" />
            <div className="text-[15px] font-bold text-gold flex items-center gap-1.5">
              <Crown className="w-4 h-4" /> Plano completo
            </div>
            <div className="text-[13px] text-ink3 mb-2">tudo do grátis, mais</div>
            <ul className="space-y-1.5">
              {PREMIUM_PERKS.map((p) => (
                <li key={p} className="flex gap-2 text-[14px] text-ink">
                  <Check className="w-4 h-4 text-ok shrink-0 mt-0.5" /> {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="precos">
        <h2 id="precos" className="text-[20px] font-bold text-ink">
          Preços
        </h2>
        {campaign && (
          <div className="sys-window sys-gold px-4 py-3">
            <div className="sys-bg" aria-hidden="true" />
            <div className="text-[15px] font-bold text-gold">
              {campaign.title}
              {campaign.percentOff > 0 ? ` · ${campaign.percentOff}% de desconto` : ''}
            </div>
            <div className="text-[13px] text-ink2">Até {formatDate(campaign.endsAt)}.</div>
          </div>
        )}
        {visible.length === 0 ? (
          <p className="text-[14px] text-ink2">Carregando os preços...</p>
        ) : (
          <div className="grid sm:grid-cols-3 gap-3">
            {visible.map((p) => {
              const { cents } = campaignPrice(p, campaign);
              const monthly = monthlyEquivalent(cents, p.periodDays);
              return (
                <div key={p.id} className={`card p-4 ${p.id === 'anual' ? 'border-accent' : ''}`}>
                  <div className="text-[15px] font-bold text-ink">{p.name}</div>
                  <div className="text-[12.5px] text-ink3">
                    {p.periodDays === null ? 'pague uma vez, use para sempre' : p.periodDays >= 365 ? '12 meses' : `${p.periodDays} dias`}
                  </div>
                  <div className="mt-3">
                    {cents < p.priceCents && <div className="text-[12.5px] text-ink3 line-through tabular">{formatBRL(p.priceCents)}</div>}
                    <div className="text-[24px] font-bold text-ink tabular">{formatBRL(cents)}</div>
                    {monthly && <div className="text-[13px] text-ink2 tabular">sai {formatBRL(monthly)} por mês</div>}
                    {p.maxInstallments > 1 && <div className="text-[12.5px] text-ink3">ou em até {p.maxInstallments}x no cartão</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <p className="text-[13px] text-ink3">Pix ou cartão pelo Mercado Pago. Pagamento único, sem renovação automática.</p>
        <div className="card p-4 flex gap-3">
          <Shield className="w-5 h-5 text-ok shrink-0 mt-0.5" />
          <p className="text-[14px] text-ink2">
            <span className="font-semibold text-ink">Garantia de 7 dias.</span> Se não for para você, peça a devolução em até 7 dias e recebe todo o valor de volta.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-[20px] font-bold text-ink">Perguntas frequentes</h2>
        <div className="space-y-2">
          {FAQ.map((f) => (
            <details key={f.q} className="card p-4">
              <summary className="text-[15px] font-semibold text-ink cursor-pointer">{f.q}</summary>
              <p className="text-[14px] text-ink2 mt-2 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="card p-5 text-center space-y-3">
        <Smartphone className="w-6 h-6 text-accent mx-auto" />
        <p className="text-[16px] font-semibold text-ink">O Sistema está esperando o seu primeiro dia.</p>
        <a href={open ? '/' : '/lista-de-espera?origem=planos'} className="btn btn-solid inline-flex">
          {open ? 'Começar 7 dias grátis' : 'Entrar na lista de espera'}
        </a>
      </section>
    </div>
  );
};
