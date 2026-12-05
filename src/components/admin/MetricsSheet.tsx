import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Hourglass, RefreshCw } from 'lucide-react';
import { Bar, Sheet } from '../ui/kit';
import { useAdminStore } from '../../state/useAdminStore';
import { formatBRL } from '../../core/billing';
import { GoalState, Metrics, REGUA, evaluateRegua, exitReasonLabel, pct, pctLabel, shortDay } from '../../core/metrics';

const num = (v: number) => v.toLocaleString('pt-BR');

const STATE_COLOR: Record<GoalState, string> = {
  na_meta: 'rgb(var(--ok))',
  abaixo: 'rgb(var(--gold))',
  sem_dados: 'rgb(var(--ink3))',
};
const STATE_TEXT: Record<GoalState, string> = { na_meta: 'Na meta', abaixo: 'Abaixo da meta', sem_dados: 'Sem dados ainda' };

const Section: React.FC<{ title: string; note?: string; children: React.ReactNode }> = ({ title, note, children }) => (
  <section className="space-y-3">
    <div>
      <h3 className="text-[16px] font-bold text-ink">{title}</h3>
      {note && <p className="text-[12.5px] text-ink3 mt-0.5">{note}</p>}
    </div>
    {children}
  </section>
);

/** Medidor de uma meta da régua: a escala vai até o dobro da meta, com a meta marcada no meio */
const GoalMeter: React.FC<{ label: string; value: number | null; target: number; state: GoalState; detail: string }> = ({ label, value, target, state, detail }) => (
  <div>
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-[14px] font-semibold text-ink">{label}</span>
      <span className="t-num text-[18px] text-ink">{pctLabel(value)}</span>
    </div>
    <Bar value={value === null ? 0 : (value / (target * 2)) * 100} color={STATE_COLOR[state]} marker={50} className="mt-2" />
    <div className="flex justify-between gap-2 mt-1.5 text-[12.5px] text-ink2">
      <span>
        {STATE_TEXT[state]} · meta {target}%
      </span>
      <span className="tabular">{detail}</span>
    </div>
  </div>
);

const ReguaCard: React.FC<{ m: Metrics }> = ({ m }) => {
  const r = evaluateRegua(m);
  const Icon = r.verdict === 'passou' ? CheckCircle2 : r.verdict === 'abaixo' ? AlertTriangle : Hourglass;
  const tone = r.verdict === 'passou' ? 'text-ok' : r.verdict === 'abaixo' ? 'text-gold' : 'text-accent';
  const verdict =
    r.verdict === 'passou'
      ? 'Régua batida: o Portão Nacional (app nativo) pode abrir.'
      : r.verdict === 'abaixo'
        ? 'Abaixo da régua: o app nativo ainda espera.'
        : 'Ainda cedo para decidir o app nativo.';
  return (
    <div className="card p-4 space-y-4">
      <p className={`flex gap-2 items-start text-[15px] font-semibold ${tone}`}>
        <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <span className="text-ink">{verdict}</span>
      </p>
      <GoalMeter
        label="Ainda usam na semana do dia 30"
        value={r.d30.pct}
        target={REGUA.d30Pct}
        state={r.d30.state}
        detail={`${num(m.retention.d30.kept)} de ${num(m.retention.d30.eligible)}`}
      />
      <GoalMeter label="Contas pagando" value={r.paying.pct} target={REGUA.payingPct} state={r.paying.state} detail={`${num(m.payingNow)} de ${num(m.accounts)}`} />
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div>
          <div className="text-[12.5px] text-ink2">Dias de vendas abertas</div>
          <div className="t-num text-[16px] text-ink">
            {r.daysOpen === null ? 'fechadas' : `${num(r.daysOpen)} de ${REGUA.days}`}
          </div>
          <Bar value={r.daysOpen === null ? 0 : (r.daysOpen / REGUA.days) * 100} className="mt-1.5" />
        </div>
        <div>
          <div className="text-[12.5px] text-ink2">Cadastros</div>
          <div className="t-num text-[16px] text-ink">
            {num(r.signups)} de {REGUA.signups}
          </div>
          <Bar value={(r.signups / REGUA.signups) * 100} className="mt-1.5" />
        </div>
      </div>
    </div>
  );
};

/** Cadastros por semana: colunas de uma série só, com leitura do valor ao tocar ou focar */
const SignupsChart: React.FC<{ weeks: Metrics['signupsByWeek'] }> = ({ weeks }) => {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...weeks.map((w) => w.n));
  const peak = weeks.reduce((best, w, i) => (w.n > weeks[best].n ? i : best), 0);
  const shown = active ?? weeks.length - 1;
  const cur = weeks[shown];
  if (weeks.length === 0) return <p className="text-[14px] text-ink2">Sem dados.</p>;
  return (
    <div className="card p-4">
      <p className="text-[13px] text-ink2 tabular" aria-live="polite">
        Semana de {shortDay(cur.week)}: <span className="font-semibold text-ink">{num(cur.n)}</span> {cur.n === 1 ? 'cadastro' : 'cadastros'}
      </p>
      <div className="relative h-32 mt-3 flex items-end gap-[2px] border-b border-line" onPointerLeave={() => setActive(null)}>
        {weeks.map((w, i) => {
          const h = (w.n / max) * 100;
          const label = i === weeks.length - 1 || (i === peak && w.n > 0);
          return (
            <button
              key={w.week}
              type="button"
              className="relative flex-1 h-full flex flex-col justify-end items-center outline-none group"
              aria-label={`Semana de ${shortDay(w.week)}: ${w.n} cadastros`}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(i)}
            >
              {label && <span className="text-[11.5px] font-semibold text-ink2 tabular mb-1">{w.n}</span>}
              <span
                className="block w-full max-w-[24px] rounded-t-[4px] transition-opacity group-focus-visible:ring-2 group-focus-visible:ring-accent"
                style={{
                  height: `${Math.max(w.n > 0 ? 4 : 0, h * 0.8)}%`,
                  background: 'rgb(var(--accent))',
                  opacity: active === null || active === i ? 1 : 0.45,
                }}
              />
            </button>
          );
        })}
      </div>
      <div className="flex gap-[2px] mt-1.5">
        {weeks.map((w, i) => (
          <span key={w.week} className="flex-1 text-center text-[11px] text-ink3 tabular">
            {(weeks.length - 1 - i) % 2 === 0 ? shortDay(w.week) : ''}
          </span>
        ))}
      </div>
      <details className="mt-3">
        <summary className="text-[13px] text-accent cursor-pointer">Ver em tabela</summary>
        <table className="w-full mt-2 text-[13px] tabular">
          <thead>
            <tr className="text-ink3 text-left">
              <th className="font-semibold py-1">Semana de</th>
              <th className="font-semibold py-1 text-right">Cadastros</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.week} className="border-t border-line">
                <td className="py-1 text-ink2">{shortDay(w.week)}</td>
                <td className="py-1 text-right text-ink">{num(w.n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
};

/** Lista de barras horizontais de uma série só (funil, motivos, origens) */
const BarList: React.FC<{ rows: { label: string; n: number; of?: number }[]; base: number }> = ({ rows, base }) => (
  <ul className="space-y-2.5">
    {rows.map((r) => {
      const p = pct(r.n, r.of ?? base);
      return (
        <li key={r.label}>
          <div className="flex justify-between gap-2 text-[13.5px]">
            <span className="text-ink2">{r.label}</span>
            <span className="tabular text-ink font-semibold">
              {num(r.n)}
              {p !== null && <span className="text-ink3 font-normal"> · {p}%</span>}
            </span>
          </div>
          <Bar value={base > 0 ? (r.n / base) * 100 : 0} color="rgb(var(--accent))" className="mt-1" />
        </li>
      );
    })}
  </ul>
);

/** Bloco de números: valor grande, rótulo inteiro embaixo (sem cortar) e um detalhe opcional */
const Tiles: React.FC<{ items: { label: string; value: React.ReactNode; suffix?: string; detail?: string; small?: boolean }[] }> = ({ items }) => (
  <div className="grid grid-cols-2 gap-x-4 gap-y-4 card p-4">
    {items.map((t) => (
      <div key={t.label} className="min-w-0">
        <div className={`t-num text-ink whitespace-nowrap ${t.small ? 'text-[16px] pt-1 pb-0.5' : 'text-[21px]'}`}>
          {t.value}
          {t.suffix && <span className="text-xs font-semibold text-ink3 ml-1">{t.suffix}</span>}
        </div>
        <div className="text-[12.5px] text-ink2 leading-snug mt-1">{t.label}</div>
        {t.detail && <div className="text-[12px] text-ink3 tabular">{t.detail}</div>}
      </div>
    ))}
  </div>
);

/** Painel do Sistema: só aparece para a conta do dono (tabela admins) */
export const MetricsSheet: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { metrics: m, loading, error, load } = useAdminStore();
  useEffect(() => {
    if (isOpen) void load();
  }, [isOpen, load]);

  const updated = useMemo(
    () => (m ? new Date(m.generatedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''),
    [m],
  );

  const ret = m?.retention;
  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Painel do Sistema"
      subtitle={m ? `Atualizado em ${updated}. Só você vê esta tela.` : 'Só você vê esta tela.'}
      zIndex={110}
    >
      <div className={`space-y-7 pt-1 transition-opacity ${loading && m ? 'opacity-60' : ''}`}>
        <div className="flex justify-end">
          <button type="button" onClick={() => void load()} className="btn btn-ghost" disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Atualizar
          </button>
        </div>
        {error && <p className="text-[14px] text-danger">{error}</p>}
        {!m && !error && <p className="text-[14px] text-ink2">Carregando os números...</p>}

        {m && ret && (
          <>
            <Section title="Régua do app nativo" note="Sugestão do roadmap: depois de 60 dias e 300 cadastros, 10% ainda usando no dia 30 e 3% pagando.">
              <ReguaCard m={m} />
            </Section>

            <Section title="Quem está usando" note="Usar = ganhar XP no dia. Quem usa sem conta não aparece.">
              <Tiles
                items={[
                  { label: 'Contas', value: num(m.accounts) },
                  { label: 'Usaram hoje', value: num(m.activeToday) },
                  { label: 'Últimos 7 dias', value: num(m.active7d) },
                  { label: 'Últimos 30 dias', value: num(m.active30d) },
                  { label: 'Sequência média de quem usa', value: m.avgStreakActive.toLocaleString('pt-BR'), suffix: 'dias' },
                  { label: 'Maior sequência', value: num(m.bestStreak), suffix: 'dias' },
                ]}
              />
            </Section>

            <Section title="Quem volta" note="Conta só quem já passou da janela inteira.">
              <Tiles
                items={[
                  { label: 'Voltaram no dia 1', value: pctLabel(pct(ret.d1.kept, ret.d1.eligible)), detail: `${num(ret.d1.kept)} de ${num(ret.d1.eligible)}` },
                  { label: 'Usaram entre os dias 7 e 13', value: pctLabel(pct(ret.d7.kept, ret.d7.eligible)), detail: `${num(ret.d7.kept)} de ${num(ret.d7.eligible)}` },
                  { label: 'Usaram entre os dias 30 e 36', value: pctLabel(pct(ret.d30.kept, ret.d30.eligible)), detail: `${num(ret.d30.kept)} de ${num(ret.d30.eligible)}` },
                ]}
              />
            </Section>

            <Section title="Cadastros por semana" note="Últimas 8 semanas. Toque numa coluna para ver o número.">
              <SignupsChart weeks={m.signupsByWeek} />
            </Section>

            <Section title="Do cadastro ao pagamento" note="Porcentagem sobre o total de contas.">
              <div className="card p-4">
                <BarList
                  base={m.accounts}
                  rows={[
                    { label: 'Contas', n: m.accounts },
                    { label: 'Fizeram a avaliação', n: m.onboarded },
                    { label: 'Ganharam XP em algum dia', n: m.withActiveDay },
                    { label: 'Cumpriram um dia inteiro', n: m.withDoneDay },
                    { label: 'Cumpriram 7 dias ou mais', n: m.with7DoneDays },
                    { label: 'Pagando agora', n: m.payingNow },
                  ]}
                />
              </div>
            </Section>

            <Section title="Teste grátis e dinheiro" note={m.billingEnabled ? undefined : 'A cobrança está desligada: o teste e as vendas ainda não começaram.'}>
              <Tiles
                items={[
                  { label: 'Em teste agora', value: num(m.inTrial) },
                  {
                    label: 'Pagaram depois do teste',
                    value: pctLabel(pct(m.trialEndedPaid, m.trialEnded)),
                    detail: `${num(m.trialEndedPaid)} de ${num(m.trialEnded)}`,
                  },
                  { label: 'Receita total', value: formatBRL(m.revenueCents), small: true },
                  { label: 'Receita dos últimos 30 dias', value: formatBRL(m.revenue30dCents), small: true },
                  { label: 'Pagamentos aprovados', value: num(m.paymentsApproved) },
                  { label: 'Devoluções e contestações', value: num(m.refunds) },
                ]}
              />
              {Object.keys(m.payingByPlan).length > 0 && (
                <div className="card p-4">
                  <BarList
                    base={m.payingNow}
                    rows={Object.entries(m.payingByPlan).map(([plan, n]) => ({ label: `Plano ${plan}`, n }))}
                  />
                </div>
              )}
            </Section>

            <Section title="Por que não assinaram" note="Resposta de quem terminou o teste sem assinar.">
              {Object.keys(m.exitReasons).length === 0 ? (
                <p className="text-[14px] text-ink2">Nenhuma resposta ainda.</p>
              ) : (
                <div className="card p-4 space-y-4">
                  <BarList
                    base={Object.values(m.exitReasons).reduce((a, b) => a + b, 0)}
                    rows={Object.entries(m.exitReasons)
                      .sort((a, b) => b[1] - a[1])
                      .map(([reason, n]) => ({ label: exitReasonLabel(reason), n }))}
                  />
                  {m.exitComments.length > 0 && (
                    <ul className="space-y-2 border-t border-line pt-3">
                      {m.exitComments.map((c) => (
                        <li key={c.at + c.comment} className="text-[13.5px] text-ink2">
                          “{c.comment}” <span className="text-ink3">· {exitReasonLabel(c.reason)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </Section>

            <Section title="Lista de espera">
              <Tiles
                items={[
                  { label: 'Inscritos', value: num(m.waitlist) },
                  { label: 'Últimos 7 dias', value: num(m.waitlist7d) },
                ]}
              />
              {Object.keys(m.waitlistSources).length > 0 && (
                <div className="card p-4">
                  <BarList base={m.waitlist} rows={Object.entries(m.waitlistSources).map(([src, n]) => ({ label: `Origem: ${src}`, n }))} />
                </div>
              )}
            </Section>

            <p className="text-[12.5px] text-ink3">Contas de administrador ficam fora de todos os números. Os dados vêm do próprio banco, sem rastreador de terceiros.</p>
          </>
        )}
      </div>
    </Sheet>
  );
};
