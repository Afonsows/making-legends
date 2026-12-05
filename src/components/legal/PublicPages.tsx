import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, AlertCircle, Swords, Flame, Crown, Sparkles } from 'lucide-react';
import { supabase } from '../../services/supabase';
import { LEGAL_UPDATED_LABEL, LegalSection, PRIVACY_SECTIONS, TERMS_SECTIONS } from './legalTexts';
import { SalesPage } from '../billing/SalesPage';

/** Páginas públicas (sem login): /privacidade, /termos, /lista-de-espera e /planos. */
export const PUBLIC_PATHS = ['/privacidade', '/termos', '/lista-de-espera', '/planos'] as const;
export type PublicPath = (typeof PUBLIC_PATHS)[number];

export const publicPathOf = (pathname: string): PublicPath | null => {
  const clean = pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  return (PUBLIC_PATHS as readonly string[]).includes(clean) ? (clean as PublicPath) : null;
};

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-bg text-ink">
    <header className="max-w-2xl mx-auto px-5 pt-6 pb-2 flex items-center justify-between">
      <a href="/" className="flex items-center gap-2 text-ink no-underline">
        <img src="/logo.png" alt="" className="w-8 h-8 rounded-md" />
        <span className="font-bold tracking-wide">Making Legends</span>
      </a>
      <a href="/" className="text-[13px] text-ink2 hover:text-ink inline-flex items-center gap-1">
        <ArrowLeft className="w-4 h-4" /> Abrir o app
      </a>
    </header>
    <main className="max-w-2xl mx-auto px-5 pb-16">{children}</main>
    <footer className="max-w-2xl mx-auto px-5 pb-10 text-[12px] text-ink3 flex gap-4 flex-wrap">
      <a href="/privacidade" className="hover:text-ink">Privacidade</a>
      <a href="/termos" className="hover:text-ink">Termos de uso</a>
      <a href="/planos" className="hover:text-ink">Planos</a>
      <a href="/lista-de-espera" className="hover:text-ink">Lista de espera</a>
    </footer>
  </div>
);

const LegalDoc: React.FC<{ title: string; intro: string; sections: LegalSection[] }> = ({ title, intro, sections }) => (
  <article className="pt-6 space-y-6">
    <div>
      <h1 className="t-title text-[30px] text-ink">{title}</h1>
      <p className="text-[13px] text-ink3 mt-2">Versão preliminar · atualizada em {LEGAL_UPDATED_LABEL}</p>
      <p className="text-[15px] text-ink2 mt-3 leading-relaxed">{intro}</p>
    </div>
    {sections.map((s) => (
      <section key={s.title} className="space-y-2">
        <h2 className="text-[17px] font-bold text-ink">{s.title}</h2>
        {s.paragraphs.map((p) => (
          <p key={p.slice(0, 40)} className="text-[15px] text-ink2 leading-relaxed">
            {p}
          </p>
        ))}
      </section>
    ))}
  </article>
);

const WaitlistPage: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setState('error');
      setError('Digite um e-mail válido.');
      return;
    }
    if (!consent) {
      setState('error');
      setError('Marque a autorização para entrar na lista.');
      return;
    }
    setState('sending');
    const source = new URLSearchParams(window.location.search).get('origem') || document.referrer || 'direto';
    const { error: err } = await supabase
      .from('waitlist')
      .insert({ email: email.trim().toLowerCase(), name: name.trim() || null, consent: true, source: source.slice(0, 120) });
    // E-mail repetido também conta como "já está na lista"
    if (!err || err.code === '23505') {
      setState('done');
      return;
    }
    setState('error');
    setError('Não deu para salvar agora. Tente de novo em alguns minutos.');
  };

  const perks = [
    { icon: Swords, text: 'Missões do seu rank, de E a S, com chefes que levam dano do seu XP' },
    { icon: Flame, text: 'Sequência com escudo, desafios de 7 a 365 dias e quadros de operação' },
    { icon: Crown, text: 'Rank por atributo: Força, Agilidade, Vitalidade, Inteligência e Percepção' },
  ];

  return (
    <div className="pt-8 space-y-8">
      <div className="space-y-3">
        <div className="t-label text-accent">Beta fechado · vagas limitadas</div>
        <h1 className="t-title text-[34px] leading-tight text-ink">Você foi escolhido pelo Sistema.</h1>
        <p className="text-[16px] text-ink2 leading-relaxed">
          Making Legends transforma hábitos em um jogo de caçador: cumpra as missões do dia, suba de rank e derrote os chefes que representam o que te trava. Entre na lista para receber um convite do beta.
        </p>
      </div>
      <ul className="space-y-2.5">
        {perks.map((p) => (
          <li key={p.text} className="flex gap-3 text-[15px] text-ink">
            <p.icon className="w-5 h-5 text-accent shrink-0 mt-0.5" />
            {p.text}
          </li>
        ))}
      </ul>

      {state === 'done' ? (
        <div className="sys-window sys-green p-5 space-y-2">
          <div className="sys-bg" aria-hidden="true" />
          <div className="flex items-center gap-2 text-ok font-bold">
            <CheckCircle2 className="w-5 h-5" /> Você está na lista
          </div>
          <p className="text-[14px] text-ink2">Quando abrir a sua vaga, o convite chega em {email.trim()}. Até lá, o app já funciona neste aparelho sem conta.</p>
          <a href="/" className="btn btn-solid inline-flex mt-2">
            <Sparkles className="w-4 h-4" /> Experimentar agora
          </a>
        </div>
      ) : (
        <form onSubmit={submit} className="sys-window sys-blue p-5 space-y-3">
          <div className="sys-bg" aria-hidden="true" />
          <label className="block space-y-1">
            <span className="text-[13px] font-semibold text-ink2">Nome de caçador (opcional)</span>
            <input value={name} onChange={(e) => setName(e.target.value)} className="field" autoComplete="nickname" maxLength={60} />
          </label>
          <label className="block space-y-1">
            <span className="text-[13px] font-semibold text-ink2">E-mail</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required className="field" autoComplete="email" />
          </label>
          <label className="flex gap-2.5 items-start text-[13px] text-ink2">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            <span>
              Autorizo o uso do meu e-mail para o convite e avisos do beta, conforme a{' '}
              <a href="/privacidade" className="text-accent underline">
                Política de Privacidade
              </a>
              . Posso pedir para sair a qualquer momento.
            </span>
          </label>
          {state === 'error' && (
            <p className="text-[13px] text-danger flex gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {error}
            </p>
          )}
          <button type="submit" disabled={state === 'sending'} className="btn btn-solid w-full disabled:opacity-50">
            {state === 'sending' ? 'Enviando...' : 'Entrar na lista de espera'}
          </button>
        </form>
      )}
    </div>
  );
};

export const PublicPage: React.FC<{ path: PublicPath }> = ({ path }) => {
  React.useEffect(() => {
    document.title =
      path === '/privacidade'
        ? 'Privacidade · Making Legends'
        : path === '/termos'
          ? 'Termos de uso · Making Legends'
          : path === '/planos'
            ? 'Planos · Making Legends'
            : 'Lista de espera · Making Legends';
  }, [path]);
  return (
    <Shell>
      {path === '/privacidade' && (
        <LegalDoc
          title="Política de Privacidade"
          intro="Em resumo: o app usa os seus dados só para o jogo funcionar, os de saúde só com a sua autorização, nada é vendido, e você pode baixar ou apagar tudo pelo próprio app."
          sections={PRIVACY_SECTIONS}
        />
      )}
      {path === '/termos' && (
        <LegalDoc
          title="Termos de uso"
          intro="As regras para usar o Making Legends. O app é um jogo de hábitos e não substitui orientação de profissionais de saúde."
          sections={TERMS_SECTIONS}
        />
      )}
      {path === '/lista-de-espera' && <WaitlistPage />}
      {path === '/planos' && <SalesPage />}
    </Shell>
  );
};
