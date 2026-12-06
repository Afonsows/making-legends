// /planos: página de vendas do Making Legends.
// A oferta segue o método do livro $100M Offers: resultado dos sonhos, obstáculos,
// cada obstáculo virando uma solução, a pilha de valor, bônus, garantias e escassez
// verdadeira (beta em levas). Preços, campanha e a chave da cobrança vêm do banco.
// Nada de depoimento ou número inventado: tudo o que a página promete existe no app.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  ChevronDown,
  Crown,
  Droplets,
  Dumbbell,
  Flame,
  InfinityIcon,
  LayoutGrid,
  Mic,
  RefreshCw,
  Shield,
  ShieldCheck,
  Swords,
  Target,
  Undo2,
  Archive,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { useBillingStore } from '../../state/useBillingStore';
import { campaignPrice, formatBRL, formatDate, monthlyEquivalent, perDayCents, visiblePlans, type Plan } from '../../core/billing';
import { joinWaitlist, WAITLIST_ERRORS } from '../../services/waitlist';
import { CountUp, ManaField, Reveal, Scramble, Typed, tiltHandlers, useCursorGlow, useInView, useReducedMotion, useScrollProgress } from './fx';
import { armSoundOnFirstGesture, savedSoundPref, setSound, sfxBuzz, sfxPing, sfxWhoosh, useSound } from './sfx';
import { HeroDemo } from './HeroDemo';
import './sales.css';

const INTRO_KEY = 'ml-sales-intro';
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&display=swap';

// ── Conteúdo ──

const WARNINGS = [
  'Dia 9. A empolgação acabou e ninguém percebeu.',
  'Um dia ruim. A sequência voltou para zero.',
  'Três semanas de esforço e nenhum sinal de que você evoluiu.',
  'Você esqueceu. De novo.',
  'O plano era pesado demais para durar.',
];

const LEVERS = [
  {
    name: 'O resultado que você quer',
    up: true,
    text: 'Cinco atributos mostram quem você está virando: Força, Agilidade, Vitalidade, Inteligência e Percepção.',
  },
  {
    name: 'A certeza de que vai chegar',
    up: true,
    text: 'O rank só sobe com Pontos de Rank, desafios e constância. Quando o Sistema diz que você subiu, você subiu.',
  },
  {
    name: 'O tempo até ver resultado',
    up: false,
    text: 'XP, Ouro e dano no chefe já na primeira missão marcada. A evolução aparece no primeiro dia, não no trigésimo.',
  },
  {
    name: 'O esforço para começar',
    up: false,
    text: 'Dezenove perguntas montam as suas cinco primeiras missões, uma por atributo, no rank em que você está.',
  },
];

const PAIRS = [
  { pain: 'Não sei por onde começar.', name: 'Avaliação de Despertar', fix: 'Dezenove perguntas medem cada atributo e sugerem cinco missões do seu tamanho.' },
  { pain: 'Começo pesado e largo.', name: 'Missões por rank', fix: 'Do Rank E, com menos de 5 minutos, ao Rank S, o desafio máximo. Você começa onde está.' },
  { pain: 'Um dia ruim derruba tudo.', name: 'Escudo de Tenacidade', fix: 'Um por semana. Se o dia termina sem a meta, o escudo segura a sua sequência sozinho.' },
  { pain: 'Fica chato depois de uma semana.', name: 'Masmorras e Portão da semana', fix: 'O XP de cada missão vira dano no chefe: Sentinela do Adiamento, Ilusionista da Rolagem Infinita e outros.' },
  { pain: 'Eu esqueço.', name: 'Lembretes com o app fechado', fix: 'Um aviso de manhã com as missões do dia e outro à noite, se a meta ainda não foi batida.' },
  { pain: 'Não vejo progresso.', name: 'Rank por atributo', fix: 'Cada atributo sobe sozinho, com Pontos de Rank, desafios e uma Missão de Prova no fim.' },
  { pain: 'Travei num hábito.', name: 'Travei neste hábito', fix: 'Diga o que está pegando e o Sistema sugere ajustes prontos para destravar.' },
  { pain: 'Meu objetivo é grande demais.', name: 'Desafios e quadros de operação', fix: 'Desafios de 7 a 365 dias, com fases e meta do dia, para projetos que levam meses.' },
];

const RANKS = [
  { l: 'E', c: '#9AA5B8', goal: 50, need: 'Onde todo caçador começa.', more: 'Cinco missões pagam XP por dia. O dia conta com metade da meta.' },
  { l: 'D', c: '#34D399', goal: 60, need: '200 Pontos de Rank e 2 desafios de rank.', more: 'A sua classe desperta e passa a dar XP extra no atributo dela.' },
  { l: 'C', c: '#22D3EE', goal: 70, need: '700 PR, 3 desafios e 60% de constância em 28 dias.', more: 'É o mais alto que a avaliação inicial pode te dar.' },
  { l: 'B', c: '#5B8CFF', goal: 75, need: '1.800 PR, 4 desafios e 70% de constância em 28 dias.', more: 'Daqui para cima, só jogando.' },
  { l: 'A', c: '#B07CFF', goal: 80, need: '4.500 PR, 5 desafios e 80% de constância em 56 dias.', more: 'Oito missões pagam XP por dia.' },
  { l: 'S', c: '#FFD23F', goal: 85, need: '10.000 PR, 6 desafios e 85% de constância em 84 dias.', more: 'Com os cinco atributos em S, você chega ao Nacional.' },
];

type Item = { icon: React.ElementType; name: string; text: string; bonus?: boolean };

const FREE_ITEMS: Item[] = [
  { icon: Target, name: 'Avaliação de Despertar', text: 'O seu rank em cada atributo e cinco missões para começar.' },
  { icon: Flame, name: 'Sequência e escudo', text: 'XP, níveis, sequência e um Escudo de Tenacidade por semana.' },
  { icon: Crown, name: 'Rank por atributo', text: 'Do E ao S, com Missões de Prova. O rank nunca cai.' },
  { icon: Bell, name: 'Lembretes', text: 'De manhã e à noite, mesmo com o app fechado.' },
  { icon: Droplets, name: 'Diário do Corpo e Pomodoro', text: 'Água, sono e blocos de foco.' },
  { icon: RefreshCw, name: 'Funciona sem internet', text: 'E sincroniza sozinho entre o celular e o computador.' },
];

const PAID_ITEMS: Item[] = [
  { icon: InfinityIcon, name: 'Missões e desafios sem limite', text: 'No grátis são 5 missões e 1 desafio por vez.' },
  { icon: LayoutGrid, name: 'Quadros de operação', text: 'Projetos de 7 a 365 dias, com seções, fases e meta do dia.' },
  { icon: Swords, name: 'Masmorras e Portão da semana', text: 'Chefes que levam dano do seu XP e pagam Ouro e relíquias.' },
  { icon: Dumbbell, name: 'Arsenal completo', text: 'Nutrição, treino, selo de foco e meditação guiada.' },
  { icon: Mic, name: 'Diário do Caçador', text: 'Humor do dia, pergunta do dia e ditado por voz.', bonus: true },
  { icon: BookOpen, name: 'Biblioteca de grimórios', text: 'Doze resumos de livros, escritos do zero.', bonus: true },
];

const PROMISES = [
  { icon: Shield, name: '7 dias grátis, sem cartão', text: 'Você usa tudo antes de pagar qualquer coisa.' },
  { icon: Undo2, name: 'Garantia de 7 dias', text: 'Pagou e não era para você? Peça a devolução em até 7 dias e receba todo o valor de volta.' },
  { icon: Wallet, name: 'Sem renovação automática', text: 'Cada plano é um pagamento único. Quando estiver acabando, o app avisa e você decide de novo.' },
  { icon: Archive, name: 'Nada é apagado', text: 'Se o plano acabar, a conta volta para o grátis com tudo o que você criou.' },
];

const FAQ = [
  { q: 'Preciso de cartão para o teste grátis?', a: 'Não. Os 7 dias começam quando você cria a conta, sem pedir pagamento. Se não assinar, o app segue no plano grátis.' },
  { q: 'A assinatura renova sozinha?', a: 'Não. Cada plano é um pagamento único pelo Mercado Pago, sem cobrança automática. Quando estiver acabando, o app avisa.' },
  { q: 'Como posso pagar?', a: 'Pix ou cartão de crédito, pelo Mercado Pago. O anual pode ser parcelado no cartão.' },
  { q: 'E se eu não gostar?', a: 'Garantia de 7 dias: peça a devolução nesse prazo e você recebe todo o valor de volta.' },
  { q: 'O que acontece quando o plano acaba?', a: 'A conta volta para o plano grátis e nada é apagado. O que você criou continua lá.' },
  { q: 'Funciona no iPhone e no Android?', a: 'Sim. Abra o site no celular e adicione à tela de início: o app abre em tela cheia, funciona sem internet e sincroniza entre aparelhos.' },
  { q: 'Preciso gostar de anime ou de jogo?', a: 'Não. O jogo é o jeito de enxergar o progresso. As missões são as suas: treino, sono, leitura, foco, o que você quiser construir.' },
];

// ── Peças ──

const Corners: React.FC = () => (
  <>
    <span className="win-corner tl" aria-hidden="true" />
    <span className="win-corner br" aria-hidden="true" />
  </>
);

/** Link de chamada: rola até a lista de espera quando o alvo é uma âncora */
const Cta: React.FC<{ href: string; kind?: 'gold' | 'ghost'; className?: string; children: React.ReactNode }> = ({ href, kind = 'gold', className = '', children }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLAnchorElement | null>(null);
  return (
    <a
      ref={ref}
      href={href}
      className={`cta cta-${kind} ${className}`}
      onClick={(e) => {
        if (!href.startsWith('#')) return;
        const el = document.querySelector(href);
        if (!el) return;
        e.preventDefault();
        el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        window.history.replaceState(null, '', href);
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse' || reduced || kind !== 'gold') return;
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--tx', `${((e.clientX - r.left) / r.width - 0.5) * 10}px`);
        e.currentTarget.style.setProperty('--ty', `${((e.clientY - r.top) / r.height - 0.5) * 8}px`);
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.setProperty('--tx', '0px');
        e.currentTarget.style.setProperty('--ty', '0px');
      }}
    >
      <span>{children}</span>
    </a>
  );
};

const SoundToggle: React.FC = () => {
  const on = useSound();
  return (
    <button type="button" className="sound" aria-pressed={on} onClick={() => setSound(!on)}>
      {on ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
      <span>{on ? 'Som ligado' : 'Som desligado'}</span>
    </button>
  );
};

const Intro: React.FC<{ onEnter: (sound: boolean) => void }> = ({ onEnter }) => {
  const [leaving, setLeaving] = useState(false);
  const first = useRef<HTMLButtonElement | null>(null);
  useEffect(() => first.current?.focus(), []);
  const go = (sound: boolean) => {
    if (leaving) return;
    setSound(sound);
    sfxWhoosh();
    setLeaving(true);
    window.setTimeout(() => onEnter(sound), 1050);
  };
  return (
    <div className={`intro ${leaving ? 'leaving' : ''}`} role="dialog" aria-modal="true" aria-labelledby="intro-t">
      <div className="intro-slit" aria-hidden="true" />
      <div className="intro-win win win-blue">
        <Corners />
        <div className="sys intro-head">[Sistema]</div>
        <p id="intro-t" className="intro-text">
          Um Portão se abriu na sua rotina.
          <br />
          Deseja entrar?
          <span className="caret blink" aria-hidden="true" />
        </p>
        <div className="intro-btns">
          <button ref={first} type="button" className="cta cta-gold" onClick={() => go(true)}>
            <span>
              <Volume2 size={17} aria-hidden="true" /> Entrar com som
            </span>
          </button>
          <button type="button" className="cta cta-ghost" onClick={() => go(false)}>
            <span>Entrar sem som</span>
          </button>
        </div>
        <p className="intro-note">Dá para ligar e desligar o som no topo da página.</p>
      </div>
    </div>
  );
};

const Warning: React.FC<{ text: string; i: number }> = ({ text, i }) => {
  const [ref, inView] = useInView<HTMLLIElement>({ margin: '0px 0px -25% 0px' });
  useEffect(() => {
    if (inView) sfxBuzz();
  }, [inView]);
  return (
    <li ref={ref} className={`warn ${inView ? 'in' : ''}`} style={{ ['--d' as string]: `${i * 40}ms` }}>
      <span className="sys warn-tag">[Aviso]</span>
      <Typed text={text} run={inView} speed={26} caret={false} />
    </li>
  );
};

const Levers: React.FC = () => {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.3 });
  return (
    <div ref={ref} className={`levers win win-blue ${inView ? 'in' : ''}`}>
      <Corners />
      <div className="sys levers-head">
        <Typed text="[Sistema] Janela de status: a sua chance de continuar" run={inView} speed={20} caret={false} />
      </div>
      <ul>
        {LEVERS.map((l, i) => (
          <li key={l.name} className={`lever ${l.up ? 'up' : 'down'}`} style={{ ['--d' as string]: `${300 + i * 220}ms` }}>
            <div className="lever-top">
              <span className="lever-name">{l.name}</span>
              <span className="lever-dir sys">{l.up ? '▲ mais' : '▼ menos'}</span>
            </div>
            <div className="lever-bar" aria-hidden="true">
              <i />
            </div>
            <p>{l.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
};

const RankClimb: React.FC = () => {
  const [idx, setIdx] = useState(0);
  const last = useRef(0);
  const ref = useScrollProgress<HTMLElement>('pinned', (p) => {
    const next = Math.min(RANKS.length - 1, Math.floor(p * RANKS.length * 0.999));
    if (next !== last.current) {
      if (next > last.current) sfxPing();
      last.current = next;
      setIdx(next);
    }
  });
  const r = RANKS[idx];
  return (
    <section ref={ref} className="ranks" aria-labelledby="ranks-t" style={{ ['--rc' as string]: r.c }}>
      <div className="ranks-stick">
        <div className="ranks-ring" aria-hidden="true" />
        <div className="ranks-copy">
          <h2 id="ranks-t">Do Rank E ao S, um atributo de cada vez.</h2>
          <p>
            Cada atributo tem o próprio rank. Para subir, você junta Pontos de Rank, vence desafios, mantém a constância e cumpre uma Missão de Prova. E o rank
            nunca cai.
          </p>
        </div>
        <div className="ranks-letter-wrap" aria-hidden="true">
          <span key={r.l} className="ranks-letter">
            {r.l}
          </span>
        </div>
        <ol className="ranks-rail" aria-label="Ranks">
          {RANKS.map((x, i) => (
            <li key={x.l} className={i <= idx ? 'on' : ''} style={{ ['--c' as string]: x.c }} aria-current={i === idx ? 'step' : undefined}>
              {x.l}
            </li>
          ))}
        </ol>
        <div className="ranks-panel win" key={`p-${r.l}`}>
          <Corners />
          <div className="sys ranks-panel-head">
            Rank {r.l} · meta do dia {r.goal}%
          </div>
          <p className="ranks-need">{r.need}</p>
          <p className="ranks-more">{r.more}</p>
        </div>
      </div>
      {/* Para leitores de tela e quem não rola: todos os ranks em lista */}
      <ul className="sr-only">
        {RANKS.map((x) => (
          <li key={x.l}>
            Rank {x.l}: {x.need} {x.more}
          </li>
        ))}
      </ul>
    </section>
  );
};

const Slot: React.FC<{ item: Item; i: number; paid: boolean }> = ({ item, i, paid }) => (
  <Reveal as="li" fx="drop" delay={i * 90} className={`slot ${paid ? 'paid' : 'free'}`}>
    <div className="slot-in" {...tiltHandlers()}>
      {item.bonus && <span className="slot-bonus sys">bônus</span>}
      <span className="slot-icon" aria-hidden="true">
        <item.icon size={22} />
      </span>
      <span className="slot-name">{item.name}</span>
      <span className="slot-text">{item.text}</span>
    </div>
  </Reveal>
);

const Countdown: React.FC<{ endsAt: string }> = ({ endsAt }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const left = Math.max(0, Date.parse(endsAt) - now);
  const d = Math.floor(left / 86400000);
  const h = Math.floor((left % 86400000) / 3600000);
  const m = Math.floor((left % 3600000) / 60000);
  const s = Math.floor((left % 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <span className="num countdown" role="timer" aria-label={`Termina em ${d} dias e ${h} horas`}>
      {d}d {pad(h)}h {pad(m)}m {pad(s)}s
    </span>
  );
};

const PlanCard: React.FC<{ plan: Plan; cents: number; best: boolean; run: boolean; i: number }> = ({ plan, cents, best, run, i }) => {
  const monthly = monthlyEquivalent(cents, plan.periodDays);
  return (
    <Reveal as="li" fx="window" delay={i * 140} className={`plan win ${best ? 'win-gold best' : 'win-blue'}`}>
      <Corners />
      {best && <span className="plan-best sys">mais barato por mês</span>}
      <span className="plan-name">{plan.name}</span>
      <span className="plan-period">
        {plan.periodDays === null ? 'pague uma vez, use para sempre' : plan.periodDays >= 365 ? '12 meses' : `${plan.periodDays} dias`}
      </span>
      {cents < plan.priceCents && <span className="plan-old num">{formatBRL(plan.priceCents)}</span>}
      <span className="plan-price num">
        <CountUp to={cents} run={run} format={formatBRL} />
      </span>
      {monthly && <span className="plan-sub">sai {formatBRL(monthly)} por mês</span>}
      {plan.maxInstallments > 1 && <span className="plan-sub dim">ou em até {plan.maxInstallments}x no cartão</span>}
    </Reveal>
  );
};

const WaitlistBox: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('sending');
    const res = await joinWaitlist({ name, email, consent, source: 'planos' });
    if (res === 'ok') {
      setState('done');
      sfxPing();
      return;
    }
    setState('error');
    setError(WAITLIST_ERRORS[res]);
    sfxBuzz();
  };

  if (state === 'done')
    return (
      <div className="wl win win-green" role="status">
        <Corners />
        <div className="sys wl-head">[Sistema] Vaga reservada</div>
        <p className="wl-done">
          <Typed text={`Você está na lista. Quando a sua leva abrir, o convite chega em ${email.trim().toLowerCase()}.`} run speed={24} />
        </p>
        <p className="wl-note">Até lá, o app já funciona neste aparelho, sem conta.</p>
        <Cta href="/" kind="ghost">
          Experimentar agora
        </Cta>
      </div>
    );

  return (
    <form onSubmit={submit} className="wl win win-blue" noValidate>
      <Corners />
      <div className="sys wl-head">[Sistema] Registro de caçador</div>
      <label className="wl-field">
        <span>Nome de caçador (opcional)</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" maxLength={60} />
      </label>
      <label className="wl-field">
        <span>E-mail</span>
        <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required autoComplete="email" inputMode="email" />
      </label>
      <label className="wl-check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>
          Autorizo o uso do meu e-mail para o convite e avisos do beta, conforme a <a href="/privacidade">Política de Privacidade</a>. Posso pedir para sair a
          qualquer momento.
        </span>
      </label>
      {state === 'error' && (
        <p className="wl-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="cta cta-gold wl-submit" disabled={state === 'sending'}>
        <span>{state === 'sending' ? 'Registrando...' : 'Entrar na lista de espera'}</span>
      </button>
    </form>
  );
};

const FinalCall: React.FC<{ href: string; open: boolean }> = ({ href, open }) => {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.4 });
  const [refused, setRefused] = useState(false);
  return (
    <div ref={ref} className={`final win ${refused ? 'win-red' : 'win-blue'}`}>
      <Corners />
      <p className="final-sys sys">
        <Typed text="[Sistema] Você recebeu uma missão: começar hoje." run={inView} speed={30} caret={false} />
      </p>
      <p className="final-q">Aceitar?</p>
      <div className="final-btns">
        <Cta href={href} className={refused ? 'pulse' : ''}>
          {open ? 'Aceitar e começar 7 dias grátis' : 'Aceitar e entrar na lista'}
        </Cta>
        <button
          type="button"
          className="cta cta-ghost"
          onClick={() => {
            setRefused(true);
            sfxBuzz();
          }}
        >
          <span>Recusar</span>
        </button>
      </div>
      {refused && (
        <p className="final-penalty" role="status">
          <span className="sys">[Penalidade]</span> <Typed text="Mais uma segunda-feira recomeçando do zero." run speed={28} caret={false} />
        </p>
      )}
    </div>
  );
};

// ── Página ──

const SalesPage: React.FC = () => {
  const { config, plans, campaign, refresh } = useBillingStore();
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement | null>(null);
  const [entered, setEntered] = useState<boolean>(() => {
    try {
      return reduced || sessionStorage.getItem(INTRO_KEY) === '1';
    } catch {
      return true;
    }
  });
  const [stage, setStage] = useState(entered ? 1 : 0);
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Fundo escuro e fonte do Sistema só nesta página
  useEffect(() => {
    const html = document.documentElement;
    const prevBg = html.style.background;
    html.style.background = '#04070F';
    const meta = document.querySelector('meta[name="theme-color"]');
    const prevMeta = meta?.getAttribute('content');
    meta?.setAttribute('content', '#04070F');
    let link = document.querySelector<HTMLLinkElement>(`link[href="${FONT_HREF}"]`);
    if (!link) {
      link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = FONT_HREF;
      document.head.appendChild(link);
    }
    return () => {
      html.style.background = prevBg;
      if (prevMeta) meta?.setAttribute('content', prevMeta);
    };
  }, []);

  // Quem já entrou nesta visita (ou já tinha escolhido som) não vê o Portão de novo
  useEffect(() => (entered && savedSoundPref() ? armSoundOnFirstGesture() : undefined), [entered]);

  useEffect(() => {
    const on = () => {
      setSolid(window.scrollY > 40);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      root.current?.style.setProperty('--sp', String(max > 0 ? window.scrollY / max : 0));
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useCursorGlow(root);
  const heroRef = useScrollProgress<HTMLElement>('through');

  const enter = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_KEY, '1');
    } catch {
      /* sem armazenamento */
    }
    setEntered(true);
    setStage(1);
  }, []);

  const open = Boolean(config?.billingEnabled);
  const ctaHref = open ? '/' : '#vaga';
  const visible = useMemo(() => visiblePlans(plans, campaign), [plans, campaign]);
  const priced = visible.map((p) => ({ plan: p, cents: campaignPrice(p, campaign).cents }));
  const periodic = priced.filter((x) => x.plan.periodDays);
  const cheapest = periodic.reduce<{ id: string; m: number } | null>((best, x) => {
    const m = monthlyEquivalent(x.cents, x.plan.periodDays) ?? Infinity;
    return !best || m < best.m ? { id: x.plan.id, m } : best;
  }, null);
  const yearly = periodic.find((x) => (x.plan.periodDays ?? 0) >= 365) ?? periodic[periodic.length - 1];
  const perDay = yearly ? perDayCents(yearly.cents, yearly.plan.periodDays) : null;
  const [priceRef, priceIn] = useInView<HTMLDivElement>({ threshold: 0.35 });

  return (
    <div ref={root} className={`sl ${reduced ? 'still' : ''}`}>
      <ManaField />
      <div className="cursor-glow" aria-hidden="true" />
      <div className="scroll-meter" aria-hidden="true" />
      {!entered && <Intro onEnter={enter} />}

      <header className={`top ${solid ? 'solid' : ''}`}>
        <a href="/" className="brand">
          <img src="/logo.png" alt="" width={30} height={30} />
          <span>Making Legends</span>
        </a>
        <div className="top-right">
          <SoundToggle />
          <Cta href={ctaHref} className="cta-sm">
            {open ? 'Começar grátis' : 'Quero uma vaga'}
          </Cta>
        </div>
      </header>

      <main>
        {/* ── Herói: a promessa e o Sistema funcionando ── */}
        <section ref={heroRef} className={`hero stage-${stage}`} aria-labelledby="hero-t">
          <div className="portal" aria-hidden="true">
            <span className="portal-ring r1" />
            <span className="portal-ring r2" />
            <span className="portal-core" />
          </div>
          <img className="hero-art" src="/images/scenes/run.webp" alt="" aria-hidden="true" />
          <div className="hero-copy">
            <p className="sys hero-sys">
              <Typed text="[Sistema] Nova missão disponível." run={stage >= 1} speed={40} startDelay={250} onDone={() => setStage((s) => Math.max(s, 2))} />
            </p>
            <h1 id="hero-t">
              <Scramble text="Pare de recomeçar toda segunda." run={stage >= 2} duration={1000} />
            </h1>
            <div className="hero-rest">
              <p className="lede">
                O Making Legends transforma os seus hábitos num jogo de caçador. Cada missão cumprida vira XP, sobe o rank dos seus atributos e tira vida do
                chefe da semana. Você para de depender de motivação.
              </p>
              <div className="hero-ctas">
                <Cta href={ctaHref}>{open ? 'Começar 7 dias grátis' : 'Entrar na lista de espera'}</Cta>
                <Cta href={open ? '/?planos=1' : '/'} kind="ghost">
                  {open ? 'Já tenho conta: assinar' : 'Experimentar agora'}
                </Cta>
              </div>
              <p className="micro">
                {open
                  ? '7 dias grátis, sem cartão. Depois, o plano grátis continua para sempre.'
                  : 'Beta fechado: as vagas abrem em levas. Quem entra usa tudo liberado até a cobrança começar.'}
              </p>
            </div>
          </div>
          <div className="hero-demo">
            <HeroDemo show={stage >= 4} />
          </div>
          <a className="scroll-cue" href="#problema" aria-label="Rolar para a próxima parte">
            <ChevronDown size={22} aria-hidden="true" />
          </a>
          <HeroStager stage={stage} setStage={setStage} />
        </section>

        {/* ── O problema (obstáculos) ── */}
        <section id="problema" className="problem" aria-labelledby="problem-t">
          {/* As duas colunas ficam num bloco só delas: o texto preso (sticky) para no fim
              da lista e não passa por cima da frase final. */}
          <div className="problem-grid">
            <div className="problem-copy">
              <Reveal fx="wipe">
                <h2 id="problem-t">O problema não é força de vontade.</h2>
              </Reveal>
              <Reveal delay={150}>
                <p>
                  Você sabe o que precisa fazer: treinar, dormir melhor, ler, largar o celular. O que some é o motivo para continuar no dia em que a vontade acaba.
                </p>
              </Reveal>
            </div>
            <ol className="warns">
              {WARNINGS.map((w, i) => (
                <Warning key={w} text={w} i={i} />
              ))}
            </ol>
          </div>
          <Reveal className="problem-end" fx="rise">
            <p>
              Isso não é defeito seu. <strong>É falta de um sistema.</strong>
            </p>
          </Reveal>
        </section>

        {/* ── A conta do valor: resultado e certeza sobem, tempo e esforço descem ── */}
        <section className="value" aria-labelledby="value-t">
          <div className="value-copy">
            <Reveal fx="wipe">
              <h2 id="value-t">Quatro coisas decidem se você continua.</h2>
            </Reveal>
            <Reveal delay={150}>
              <p>O resultado que você quer, a certeza de chegar lá, o tempo até ver o primeiro sinal e o esforço para começar. O Sistema mexe nas quatro.</p>
            </Reveal>
          </div>
          <Levers />
        </section>

        {/* ── Cada obstáculo vira uma solução ── */}
        <section className="pairs" aria-labelledby="pairs-t">
          <Reveal fx="wipe">
            <h2 id="pairs-t">Cada desculpa tem uma resposta do Sistema.</h2>
          </Reveal>
          <ul>
            {PAIRS.map((p, i) => (
              <Reveal as="li" key={p.name} className="pair" delay={(i % 2) * 120}>
                <span className="pair-pain">“{p.pain}”</span>
                <span className="pair-fix">
                  <span className="sys pair-name">{p.name}</span>
                  <span className="pair-text">{p.fix}</span>
                </span>
              </Reveal>
            ))}
          </ul>
          <Reveal className="mid-cta">
            <Cta href={ctaHref}>{open ? 'Começar 7 dias grátis' : 'Quero uma vaga no beta'}</Cta>
          </Reveal>
        </section>

        {/* ── A escalada de ranks (rolagem presa) ── */}
        <RankClimb />

        {/* ── A pilha de valor ── */}
        <section className="stack" aria-labelledby="stack-t">
          <Reveal fx="wipe">
            <h2 id="stack-t">Tudo o que entra no seu inventário.</h2>
          </Reveal>
          <Reveal delay={150}>
            <p className="stack-lede">O plano grátis já é um jogo completo. O plano completo tira os limites e abre o Arsenal.</p>
          </Reveal>
          <div className="inv">
            <div className="inv-group">
              <h3 className="inv-title">
                Grátis para sempre <span className="inv-count num">{FREE_ITEMS.length} itens</span>
              </h3>
              <ul className="slots">
                {FREE_ITEMS.map((it, i) => (
                  <Slot key={it.name} item={it} i={i} paid={false} />
                ))}
              </ul>
            </div>
            <div className="inv-group">
              <h3 className="inv-title gold">
                Plano completo: tudo do grátis, mais <span className="inv-count num">{PAID_ITEMS.length} itens</span>
              </h3>
              <ul className="slots">
                {PAID_ITEMS.map((it, i) => (
                  <Slot key={it.name} item={it} i={i} paid />
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ── O preço ── */}
        <section className="price" aria-labelledby="price-t">
          <div ref={priceRef} className={`price-head ${priceIn ? 'in' : ''}`}>
            <p className="sys price-sys">
              <Typed text="[Sistema] Calculando o preço do plano completo..." run={priceIn} speed={24} caret={false} />
            </p>
            <h2 id="price-t" className="sr-only">
              Preços
            </h2>
            {perDay !== null && (
              <p className="anchor">
                <span className="anchor-num num">
                  <CountUp to={perDay} run={priceIn} format={formatBRL} duration={1400} />
                </span>
                <span className="anchor-label">por dia no plano anual</span>
              </p>
            )}
          </div>
          {campaign && (
            <Reveal className="campaign win win-gold" fx="window">
              <Corners />
              <span className="sys">{campaign.title}</span>
              {campaign.percentOff > 0 && <span className="campaign-off">{campaign.percentOff}% de desconto</span>}
              <span className="campaign-time">
                Termina em <Countdown endsAt={campaign.endsAt} /> ({formatDate(campaign.endsAt)})
              </span>
            </Reveal>
          )}
          {priced.length === 0 ? (
            <p className="loading">Carregando os preços...</p>
          ) : (
            <ul className="plans">
              {priced.map((x, i) => (
                <PlanCard key={x.plan.id} plan={x.plan} cents={x.cents} best={cheapest?.id === x.plan.id && periodic.length > 1} run={priceIn} i={i} />
              ))}
            </ul>
          )}
          <Reveal>
            <p className="price-note">
              {open
                ? 'Pix ou cartão pelo Mercado Pago. Pagamento único, sem renovação automática.'
                : 'A cobrança ainda não começou. Quem entra no beta usa tudo liberado até ela começar e, depois disso, ainda ganha 7 dias grátis para decidir.'}
            </p>
          </Reveal>
        </section>

        {/* ── Garantias ── */}
        <section className="guarantee" aria-labelledby="guarantee-t">
          <div className="seal" aria-hidden="true">
            <svg viewBox="0 0 200 200">
              <defs>
                <path id="seal-path" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
              </defs>
              <circle cx="100" cy="100" r="92" className="seal-ring" />
              <circle cx="100" cy="100" r="64" className="seal-ring inner" />
              <text className="seal-text">
                <textPath href="#seal-path">garantia · 7 dias · devolução integral · sem renovação automática ·</textPath>
              </text>
            </svg>
            <span className="seal-core">
              <ShieldCheck size={30} />
              <b className="num">7</b>
              <small>dias</small>
            </span>
          </div>
          <div className="guarantee-copy">
            <Reveal fx="wipe">
              <h2 id="guarantee-t">O risco fica com o Sistema.</h2>
            </Reveal>
            <ul className="promises">
              {PROMISES.map((p, i) => (
                <Reveal as="li" key={p.name} delay={i * 110} className="promise">
                  <p.icon size={20} aria-hidden="true" />
                  <span>
                    <b>{p.name}</b>
                    {p.text}
                  </span>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Escassez verdadeira: o beta abre em levas ── */}
        <section id="vaga" className="beta" aria-labelledby="beta-t">
          <div className="beta-copy">
            <Reveal fx="wipe">
              <h2 id="beta-t">{open ? 'Comece hoje. O primeiro dia já conta.' : 'O beta abre em levas.'}</h2>
            </Reveal>
            <Reveal delay={150}>
              <p>
                {open
                  ? 'Crie a conta, faça a Avaliação de Despertar e marque a primeira missão. Os 7 dias grátis começam sozinhos.'
                  : 'Para acompanhar cada caçador de perto, as vagas abrem aos poucos. Entre na lista e receba o convite quando a sua leva abrir.'}
              </p>
            </Reveal>
          </div>
          {open ? (
            <Reveal className="beta-open">
              <Cta href="/">Começar 7 dias grátis</Cta>
              <Cta href="/?planos=1" kind="ghost">
                Já tenho conta: assinar
              </Cta>
            </Reveal>
          ) : (
            <Reveal fx="window">
              <WaitlistBox />
            </Reveal>
          )}
        </section>

        {/* ── Perguntas ── */}
        <section className="faq" aria-labelledby="faq-t">
          <Reveal fx="wipe">
            <h2 id="faq-t">Perguntas frequentes</h2>
          </Reveal>
          <div className="faq-list">
            {FAQ.map((f, i) => (
              <Reveal key={f.q} delay={i * 60}>
                <details>
                  <summary>
                    <span className="sys">[Consulta]</span> {f.q}
                  </summary>
                  <p>{f.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="end" aria-label="Chamada final">
          <FinalCall href={ctaHref} open={open} />
        </section>
      </main>

      <footer className="foot">
        <a href="/" className="brand">
          <img src="/logo.png" alt="" width={24} height={24} />
          <span>Making Legends</span>
        </a>
        <nav aria-label="Links">
          <a href="/privacidade">Privacidade</a>
          <a href="/termos">Termos de uso</a>
          <a href="/lista-de-espera">Lista de espera</a>
          <a href="/">Abrir o app</a>
        </nav>
      </footer>
    </div>
  );
};

/** Ordem da abertura do herói: sistema digita → título se decifra → texto → janela da demonstração */
const HeroStager: React.FC<{ stage: number; setStage: React.Dispatch<React.SetStateAction<number>> }> = ({ stage, setStage }) => {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced && stage < 4) {
      setStage(4);
      return;
    }
    if (stage === 2) {
      const t = window.setTimeout(() => setStage((s) => Math.max(s, 3)), 900);
      return () => window.clearTimeout(t);
    }
    if (stage === 3) {
      const t = window.setTimeout(() => {
        sfxPing();
        setStage((s) => Math.max(s, 4));
      }, 500);
      return () => window.clearTimeout(t);
    }
  }, [stage, setStage, reduced]);
  return null;
};

export default SalesPage;
