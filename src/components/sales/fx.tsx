// Efeitos da página de vendas: digitação, letras que se decifram, entrada ao rolar,
// progresso de rolagem, partículas de mana e o brilho que segue o cursor.
// Tudo respeita "reduzir movimento" do aparelho.

import React, { useEffect, useRef, useState } from 'react';
import { sfxKey } from './sfx';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** Fica true (uma vez só) quando o elemento entra na tela */
export function useInView<T extends Element>(opts: { margin?: string; threshold?: number } = {}): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (!('IntersectionObserver' in window)) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: opts.margin ?? '0px 0px -12% 0px', threshold: opts.threshold ?? 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, opts.margin, opts.threshold]);
  return [ref, seen];
}

/** Bloco que entra ao rolar. `fx` escolhe o movimento (definido no CSS). */
export const Reveal: React.FC<{
  as?: keyof React.JSX.IntrinsicElements;
  fx?: 'rise' | 'window' | 'left' | 'right' | 'drop' | 'wipe';
  delay?: number;
  className?: string;
  style?: React.CSSProperties;
  onIn?: () => void;
  children: React.ReactNode;
}> = ({ as = 'div', fx = 'rise', delay = 0, className = '', style, onIn, children }) => {
  // Limite 0: o Chrome desconta o clip-path do próprio elemento, e as entradas
  // "wipe" e "window" começam quase todas recortadas.
  const [ref, inView] = useInView<HTMLElement>({ threshold: 0, margin: '0px 0px -10% 0px' });
  const fired = useRef(false);
  useEffect(() => {
    if (inView && !fired.current) {
      fired.current = true;
      onIn?.();
    }
  }, [inView, onIn]);
  const Tag = as as React.ElementType;
  return (
    <Tag ref={ref} data-fx={fx} className={`rv ${inView ? 'in' : ''} ${className}`} style={{ ...style, ['--d' as string]: `${delay}ms` }}>
      {children}
    </Tag>
  );
};

/** Digita o texto letra por letra, com som de tecla quando o som está ligado */
export function useTypewriter(text: string, run: boolean, opts: { speed?: number; startDelay?: number; sound?: boolean; onDone?: () => void } = {}) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  const done = useRef(opts.onDone);
  done.current = opts.onDone;
  const { speed = 34, startDelay = 0, sound = true } = opts;

  useEffect(() => {
    if (!run) return;
    if (reduced) {
      setN(text.length);
      done.current?.();
      return;
    }
    setN(0);
    let i = 0;
    let timer = 0;
    const step = () => {
      i++;
      setN(i);
      const ch = text[i - 1];
      if (sound && ch && ch !== ' ') sfxKey();
      if (i >= text.length) {
        done.current?.();
        return;
      }
      let wait = speed * (0.55 + Math.random() * 0.9);
      if (/[.,:;!?]/.test(ch)) wait += speed * 7;
      timer = window.setTimeout(step, wait);
    };
    timer = window.setTimeout(step, startDelay);
    return () => window.clearTimeout(timer);
  }, [run, text, reduced, speed, startDelay, sound]);

  return { shown: text.slice(0, n), finished: n >= text.length };
}

/** Texto do Sistema digitado. O leitor de tela recebe a frase inteira de uma vez. */
export const Typed: React.FC<{
  text: string;
  run: boolean;
  className?: string;
  speed?: number;
  startDelay?: number;
  caret?: boolean;
  onDone?: () => void;
}> = ({ text, run, className = '', speed, startDelay, caret = true, onDone }) => {
  const { shown, finished } = useTypewriter(text, run, { speed, startDelay, onDone });
  return (
    <span className={`typed ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {shown}
        {caret && run && <span className={`caret ${finished ? 'blink' : ''}`} />}
        {/* reserva o espaço da frase inteira para nada pular de lugar */}
        <span className="typed-ghost">{text.slice(shown.length)}</span>
      </span>
    </span>
  );
};

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=<>/\\[]{}';

/** Letras que se decifram até formar o texto */
export const Scramble: React.FC<{ text: string; run: boolean; duration?: number; className?: string }> = ({ text, run, duration = 900, className = '' }) => {
  const reduced = useReducedMotion();
  const [out, setOut] = useState(run && !reduced ? '' : text);
  useEffect(() => {
    if (!run) return;
    if (reduced) {
      setOut(text);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      const k = Math.min(1, (now - t0) / duration);
      let s = '';
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const settle = i / text.length;
        if (ch === ' ' || ch === '\n' || k >= settle * 0.75 + 0.25) s += ch;
        else s += GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      setOut(s);
      if (k < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [run, text, duration, reduced]);
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{run ? out : ''}</span>
    </span>
  );
};

/** Número que conta até o valor quando aparece */
export const CountUp: React.FC<{ to: number; run: boolean; format: (n: number) => string; duration?: number }> = ({ to, run, format, duration = 1100 }) => {
  const reduced = useReducedMotion();
  const [v, setV] = useState(run && !reduced ? 0 : to);
  useEffect(() => {
    if (!run) return;
    if (reduced) {
      setV(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      const k = Math.min(1, (now - t0) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      setV(Math.round(to * e));
      if (k < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [run, to, duration, reduced]);
  return <>{format(v)}</>;
}

// ── Progresso de rolagem: um laço só para a página inteira ──
type Track = { el: HTMLElement; mode: 'through' | 'pinned'; cb?: (p: number) => void; last: number };
const tracks = new Set<Track>();
let rafId = 0;
let listening = false;

function measure(): void {
  rafId = 0;
  const vh = window.innerHeight;
  tracks.forEach((t) => {
    const r = t.el.getBoundingClientRect();
    if (r.bottom < -vh || r.top > vh * 2) return;
    const p =
      t.mode === 'pinned'
        ? Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)))
        : Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
    if (Math.abs(p - t.last) < 0.0005) return;
    t.last = p;
    t.el.style.setProperty('--p', p.toFixed(4));
    t.cb?.(p);
  });
}
const schedule = () => {
  if (!rafId) rafId = requestAnimationFrame(measure);
};

/** Escreve --p (0 a 1) no elemento conforme a rolagem. "pinned" mede uma seção com conteúdo grudado. */
export function useScrollProgress<T extends HTMLElement>(mode: 'through' | 'pinned' = 'through', cb?: (p: number) => void): React.RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const cbRef = useRef(cb);
  cbRef.current = cb;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const t: Track = { el, mode, cb: (p) => cbRef.current?.(p), last: -1 };
    tracks.add(t);
    if (!listening) {
      listening = true;
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule);
    }
    schedule();
    return () => {
      tracks.delete(t);
    };
  }, [mode]);
  return ref;
}

/** Partículas de mana subindo no fundo da página */
export const ManaField: React.FC = () => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    type P = { x: number; y: number; r: number; vy: number; ph: number; hue: number; a: number };
    let ps: P[] = [];
    const colors = ['46,182,255', '178,112,255', '120,210,255'];
    const spawn = (anywhere: boolean): P => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 10,
      r: 0.5 + Math.random() * 1.9,
      vy: 0.12 + Math.random() * 0.5,
      ph: Math.random() * Math.PI * 2,
      hue: (Math.random() * colors.length) | 0,
      a: 0.25 + Math.random() * 0.6,
    });
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(90, (w * h) / 16000));
      ps = Array.from({ length: count }, () => spawn(true));
    };
    resize();
    window.addEventListener('resize', resize);

    let lastY = window.scrollY;
    let boost = 0;
    const onScroll = () => {
      const dy = window.scrollY - lastY;
      lastY = window.scrollY;
      boost = Math.max(-6, Math.min(6, boost + dy * 0.02));
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const draw = (t: number) => {
      g.clearRect(0, 0, w, h);
      for (const p of ps) {
        const tw = 0.55 + 0.45 * Math.sin(t / 700 + p.ph);
        g.beginPath();
        g.fillStyle = `rgba(${colors[p.hue]},${(p.a * tw).toFixed(3)})`;
        g.shadowColor = `rgba(${colors[p.hue]},0.9)`;
        g.shadowBlur = p.r * 6;
        g.arc(p.x + Math.sin(t / 1300 + p.ph) * 8, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
    };

    if (reduced) {
      draw(0);
      return () => {
        window.removeEventListener('resize', resize);
        window.removeEventListener('scroll', onScroll);
      };
    }

    let raf = 0;
    const loop = (t: number) => {
      boost *= 0.92;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        p.y -= p.vy + Math.max(0, boost) * p.vy * 2 + Math.min(0, boost) * p.vy;
        if (p.y < -10 || p.y > h + 20) ps[i] = spawn(false);
      }
      draw(t);
      raf = requestAnimationFrame(loop);
    };
    const vis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', vis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [reduced]);
  return <canvas ref={ref} className="mana" aria-hidden="true" />;
};

/** Brilho azul que acompanha o cursor (só com mouse) */
export function useCursorGlow(root: React.RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = root.current;
    if (!el || !window.matchMedia('(pointer: fine)').matches) return;
    let raf = 0;
    let x = 0;
    let y = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          el.style.setProperty('--mx', `${x}px`);
          el.style.setProperty('--my', `${y}px`);
        });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, [root]);
}

/** Inclinação 3D do cartão seguindo o cursor */
export function tiltHandlers(): { onPointerMove: React.PointerEventHandler<HTMLElement>; onPointerLeave: React.PointerEventHandler<HTMLElement> } {
  return {
    onPointerMove: (e) => {
      if (e.pointerType !== 'mouse') return;
      const el = e.currentTarget;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--rx', `${(-py * 10).toFixed(2)}deg`);
      el.style.setProperty('--ry', `${(px * 12).toFixed(2)}deg`);
      el.style.setProperty('--sx', `${((px + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty('--sy', `${((py + 0.5) * 100).toFixed(1)}%`);
    },
    onPointerLeave: (e) => {
      const el = e.currentTarget;
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    },
  };
}
