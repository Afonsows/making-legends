import React, { useId, useMemo } from 'react';
import { SceneId } from '../../core/missionTemplates';

/**
 * CENAS DAS MISSÕES
 * ─────────────────────────────────────────────────────────────
 * Um caçador em silhueta, com aura de energia, fazendo a atividade da
 * missão (flexão, leitura, trabalho focado, meditação...). Arte original
 * desenhada em SVG: o corpo é um "esqueleto" de articulações e cada cena
 * é uma sequência de poses animada com <animate> (funciona no iPhone).
 */

type P = [number, number];
interface Pose {
  head: P;
  neck: P;
  hip: P;
  le: P; // cotovelo esquerdo (o de trás)
  lh: P; // mão esquerda
  re: P; // cotovelo direito (o da frente)
  rh: P;
  lk: P; // joelho esquerdo
  lf: P; // pé esquerdo
  rk: P;
  rf: P;
}

interface SceneDef {
  poses: Pose[];
  dur: number;
  back?: (id: string) => React.ReactNode;
  front?: (id: string) => React.ReactNode;
  aura?: number; // intensidade da aura (0–1)
}

const DESK = (
  <g className="ms-prop">
    <rect x="108" y="84" width="72" height="4" rx="1" />
    <rect x="114" y="88" width="3" height="26" />
    <rect x="171" y="88" width="3" height="26" />
  </g>
);
const STOOL = (
  <g className="ms-prop">
    <rect x="72" y="90" width="26" height="4" rx="1" />
    <rect x="76" y="94" width="3" height="20" />
    <rect x="91" y="94" width="3" height="20" />
  </g>
);

const SCENES: Record<SceneId, SceneDef> = {
  pushups: {
    dur: 1.6,
    poses: [
      { head: [150, 74], neck: [138, 80], hip: [96, 92], le: [137, 95], lh: [137, 114], re: [140, 95], rh: [141, 114], lk: [72, 104], lf: [48, 114], rk: [74, 103], rf: [50, 114] },
      { head: [150, 96], neck: [138, 101], hip: [96, 104], le: [126, 104], lh: [137, 114], re: [129, 104], rh: [141, 114], lk: [72, 109], lf: [48, 114], rk: [74, 109], rf: [50, 114] },
    ],
  },
  squats: {
    dur: 1.8,
    poses: [
      { head: [100, 30], neck: [100, 42], hip: [100, 72], le: [86, 50], lh: [94, 58], re: [114, 50], rh: [106, 58], lk: [92, 94], lf: [90, 114], rk: [108, 94], rf: [110, 114] },
      { head: [100, 52], neck: [100, 64], hip: [100, 90], le: [86, 70], lh: [94, 76], re: [114, 70], rh: [106, 76], lk: [82, 96], lf: [90, 114], rk: [118, 96], rf: [110, 114] },
    ],
  },
  situps: {
    dur: 1.8,
    poses: [
      { head: [48, 106], neck: [60, 108], hip: [96, 110], le: [70, 104], lh: [64, 102], re: [72, 104], rh: [66, 102], lk: [116, 92], lf: [132, 112], rk: [118, 92], rf: [134, 112] },
      { head: [78, 70], neck: [82, 82], hip: [96, 110], le: [90, 90], lh: [84, 86], re: [92, 90], rh: [86, 86], lk: [116, 92], lf: [132, 112], rk: [118, 92], rf: [134, 112] },
    ],
    back: () => <rect className="ms-prop" x="30" y="112" width="120" height="3" rx="1.5" />,
  },
  run: {
    dur: 0.7,
    aura: 1,
    poses: [
      { head: [106, 30], neck: [102, 42], hip: [96, 72], le: [112, 54], lh: [120, 46], re: [90, 56], rh: [84, 66], lk: [112, 86], lf: [106, 108], rk: [86, 90], rf: [72, 100] },
      { head: [106, 32], neck: [102, 44], hip: [96, 74], le: [90, 56], lh: [84, 66], re: [112, 54], rh: [120, 46], lk: [86, 90], lf: [72, 100], rk: [112, 86], rf: [106, 108] },
    ],
    back: () => (
      <g className="ms-lines">
        {[46, 62, 80].map((y, i) => (
          <line key={y} x1="20" y1={y} x2="58" y2={y}>
            <animate attributeName="x1" values="60;10" dur="0.6s" begin={`${i * 0.2}s`} repeatCount="indefinite" />
            <animate attributeName="x2" values="90;40" dur="0.6s" begin={`${i * 0.2}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0;1;0" dur="0.6s" begin={`${i * 0.2}s`} repeatCount="indefinite" />
          </line>
        ))}
      </g>
    ),
  },
  walk: {
    dur: 1.1,
    poses: [
      { head: [102, 30], neck: [100, 42], hip: [98, 74], le: [106, 58], lh: [110, 70], re: [94, 58], rh: [90, 70], lk: [106, 94], lf: [108, 114], rk: [92, 94], rf: [88, 114] },
      { head: [102, 31], neck: [100, 43], hip: [98, 75], le: [94, 58], lh: [90, 70], re: [106, 58], rh: [110, 70], lk: [92, 94], lf: [88, 114], rk: [106, 94], rf: [108, 114] },
    ],
  },
  stretch: {
    dur: 2.4,
    poses: [
      { head: [100, 30], neck: [100, 42], hip: [100, 74], le: [92, 26], lh: [96, 12], re: [108, 26], rh: [104, 12], lk: [94, 94], lf: [92, 114], rk: [106, 94], rf: [108, 114] },
      { head: [110, 33], neck: [106, 44], hip: [100, 74], le: [106, 28], lh: [118, 16], re: [116, 34], rh: [124, 22], lk: [94, 94], lf: [92, 114], rk: [106, 94], rf: [108, 114] },
      { head: [90, 33], neck: [94, 44], hip: [100, 74], le: [84, 34], lh: [76, 22], re: [94, 28], rh: [82, 16], lk: [94, 94], lf: [92, 114], rk: [106, 94], rf: [108, 114] },
    ],
  },
  read: {
    dur: 3,
    poses: [
      { head: [92, 48], neck: [90, 60], hip: [86, 90], le: [100, 78], lh: [112, 72], re: [102, 80], rh: [114, 74], lk: [110, 92], lf: [112, 114], rk: [108, 94], rf: [110, 114] },
      { head: [93, 51], neck: [90, 61], hip: [86, 90], le: [100, 79], lh: [112, 73], re: [102, 81], rh: [114, 75], lk: [110, 92], lf: [112, 114], rk: [108, 94], rf: [110, 114] },
    ],
    back: () => STOOL,
    front: () => (
      <g>
        <path className="ms-book" d="M110 64 L124 68 L124 80 L110 76 Z" />
        <path className="ms-book" d="M124 68 L138 64 L138 76 L124 80 Z" />
        <path className="ms-page" d="M124 68 L136 65 L136 76 L124 79 Z">
          <animateTransform attributeName="transform" type="scale" values="1 1;-1 1;-1 1" keyTimes="0;0.25;1" dur="3s" repeatCount="indefinite" additive="sum" />
        </path>
      </g>
    ),
  },
  study: {
    dur: 0.9,
    poses: [
      { head: [92, 44], neck: [90, 56], hip: [84, 88], le: [100, 76], lh: [116, 84], re: [102, 74], rh: [120, 82], lk: [106, 90], lf: [106, 114], rk: [104, 92], rf: [102, 114] },
      { head: [92, 45], neck: [90, 56], hip: [84, 88], le: [100, 76], lh: [116, 84], re: [104, 74], rh: [128, 81], lk: [106, 90], lf: [106, 114], rk: [104, 92], rf: [102, 114] },
    ],
    back: () => (
      <g>
        {STOOL}
        {DESK}
        <rect className="ms-paper" x="114" y="80" width="30" height="4" rx="1" />
      </g>
    ),
  },
  focus: {
    dur: 0.5,
    poses: [
      { head: [94, 42], neck: [92, 54], hip: [86, 88], le: [106, 74], lh: [128, 82], re: [108, 76], rh: [134, 83], lk: [108, 90], lf: [108, 114], rk: [106, 92], rf: [104, 114] },
      { head: [94, 42], neck: [92, 54], hip: [86, 88], le: [106, 75], lh: [128, 84], re: [108, 75], rh: [134, 81], lk: [108, 90], lf: [108, 114], rk: [106, 92], rf: [104, 114] },
    ],
    back: (id) => (
      <g>
        {STOOL}
        {DESK}
        <rect className="ms-prop" x="126" y="82" width="34" height="2.5" rx="1" />
        <path className="ms-screen" d="M134 82 L140 58 L168 58 L162 82 Z" filter={`url(#${id}-soft)`}>
          <animate attributeName="opacity" values="0.75;1;0.75" dur="2.4s" repeatCount="indefinite" />
        </path>
        {[64, 69, 74].map((y, i) => (
          <line key={y} className="ms-code" x1={143 - i} y1={y} x2={158 - i * 3} y2={y}>
            <animate attributeName="x2" values={`${145 - i};${160 - i * 3};${145 - i}`} dur={`${1.2 + i * 0.3}s`} repeatCount="indefinite" />
          </line>
        ))}
      </g>
    ),
  },
  meditate: {
    dur: 4,
    aura: 1,
    poses: [
      { head: [100, 40], neck: [100, 52], hip: [100, 86], le: [84, 70], lh: [80, 94], re: [116, 70], rh: [120, 94], lk: [78, 98], lf: [108, 104], rk: [122, 98], rf: [92, 104] },
      { head: [100, 36], neck: [100, 49], hip: [100, 86], le: [83, 67], lh: [80, 94], re: [117, 67], rh: [120, 94], lk: [78, 98], lf: [108, 104], rk: [122, 98], rf: [92, 104] },
    ],
  },
  water: {
    dur: 2.6,
    poses: [
      { head: [100, 30], neck: [98, 42], hip: [96, 76], le: [106, 58], lh: [114, 66], re: [92, 58], rh: [90, 72], lk: [98, 96], lf: [98, 114], rk: [94, 96], rf: [92, 114] },
      { head: [97, 29], neck: [97, 42], hip: [96, 76], le: [114, 48], lh: [107, 34], re: [92, 58], rh: [90, 72], lk: [98, 96], lf: [98, 114], rk: [94, 96], rf: [92, 114] },
    ],
    front: () => (
      <rect className="ms-glass" width="7" height="11" rx="1.5">
        <animate attributeName="x" values="112;105;112" dur="2.6s" repeatCount="indefinite" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" />
        <animate attributeName="y" values="60;27;60" dur="2.6s" repeatCount="indefinite" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" />
      </rect>
    ),
  },
  sleep: {
    dur: 4,
    aura: 0.5,
    poses: [
      { head: [54, 86], neck: [66, 90], hip: [104, 92], le: [80, 90], lh: [94, 92], re: [82, 92], rh: [96, 94], lk: [128, 90], lf: [150, 92], rk: [128, 92], rf: [150, 94] },
      { head: [54, 86], neck: [66, 88], hip: [104, 92], le: [80, 88], lh: [94, 91], re: [82, 90], rh: [96, 93], lk: [128, 90], lf: [150, 92], rk: [128, 92], rf: [150, 94] },
    ],
    back: () => (
      <g className="ms-prop">
        <rect x="38" y="96" width="134" height="8" rx="2" />
        <rect x="40" y="104" width="4" height="10" />
        <rect x="166" y="104" width="4" height="10" />
        <rect className="ms-pillow" x="42" y="88" width="20" height="8" rx="3" />
      </g>
    ),
    front: () => (
      <g className="ms-z">
        {[0, 1, 2].map((i) => (
          <text key={i} x={70 + i * 9} y={70 - i * 10} fontSize={8 + i * 3} opacity="0">
            Z
            <animate attributeName="opacity" values="0;1;0" dur="3s" begin={`${i * 0.8}s`} repeatCount="indefinite" />
          </text>
        ))}
      </g>
    ),
  },
  nophone: {
    dur: 3,
    poses: [
      { head: [80, 30], neck: [80, 42], hip: [80, 74], le: [70, 56], lh: [88, 58], re: [90, 56], rh: [72, 58], lk: [76, 94], lf: [74, 114], rk: [84, 94], rf: [86, 114] },
      { head: [80, 29], neck: [80, 41], hip: [80, 74], le: [70, 55], lh: [88, 57], re: [90, 55], rh: [72, 57], lk: [76, 94], lf: [74, 114], rk: [84, 94], rf: [86, 114] },
    ],
    front: () => (
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="3s" repeatCount="indefinite" />
        <rect className="ms-phone" x="122" y="38" width="26" height="46" rx="5" />
        <rect className="ms-phone-screen" x="125" y="43" width="20" height="35" rx="2" />
        <line className="ms-slash" x1="116" y1="88" x2="154" y2="34" />
      </g>
    ),
  },
  meal: {
    dur: 2,
    poses: [
      { head: [90, 30], neck: [90, 42], hip: [90, 74], le: [100, 56], lh: [108, 62], re: [82, 58], rh: [104, 56], lk: [86, 94], lf: [84, 114], rk: [94, 94], rf: [96, 114] },
      { head: [90, 31], neck: [90, 42], hip: [90, 74], le: [100, 56], lh: [108, 62], re: [96, 50], rh: [96, 36], lk: [86, 94], lf: [84, 114], rk: [94, 94], rf: [96, 114] },
    ],
    front: () => (
      <g>
        <path className="ms-bowl" d="M102 62 Q113 74 124 62 Z" />
        {[108, 114, 120].map((x, i) => (
          <path key={x} className="ms-steam" d={`M${x} 58 q-3 -5 0 -10 q3 -5 0 -10`}>
            <animate attributeName="opacity" values="0;0.9;0" dur="2.2s" begin={`${i * 0.5}s`} repeatCount="indefinite" />
          </path>
        ))}
      </g>
    ),
  },
  generic: {
    dur: 2.2,
    aura: 1,
    poses: [
      { head: [100, 30], neck: [100, 42], hip: [100, 74], le: [86, 56], lh: [80, 70], re: [114, 56], rh: [120, 70], lk: [90, 94], lf: [84, 114], rk: [110, 94], rf: [116, 114] },
      { head: [100, 29], neck: [100, 41], hip: [100, 74], le: [84, 52], lh: [82, 40], re: [116, 52], rh: [118, 40], lk: [90, 94], lf: [84, 114], rk: [110, 94], rf: [116, 114] },
    ],
  },
};

const SEGMENTS: [keyof Pose, keyof Pose, number][] = [
  // membros de trás primeiro, tronco, depois os da frente
  ['hip', 'lk', 9],
  ['lk', 'lf', 8],
  ['neck', 'le', 7.5],
  ['le', 'lh', 6.5],
  ['neck', 'hip', 13],
  ['hip', 'rk', 9],
  ['rk', 'rf', 8],
  ['neck', 're', 7.5],
  ['re', 'rh', 6.5],
];

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Animação SMIL de uma coordenada passando pelas poses (ida e volta suave). */
function anim(attr: string, values: number[], dur: number) {
  if (values.every((v) => v === values[0])) return null;
  const loop = [...values, values[0]];
  const steps = loop.length - 1;
  return (
    <animate
      attributeName={attr}
      values={loop.join(';')}
      keyTimes={loop.map((_, i) => (i / steps).toFixed(3)).join(';')}
      calcMode="spline"
      keySplines={Array(steps).fill('0.45 0 0.55 1').join(';')}
      dur={`${dur}s`}
      repeatCount="indefinite"
    />
  );
}

const Figure: React.FC<{ def: SceneDef; layer: 'glow' | 'body'; still: boolean }> = ({ def, layer, still }) => {
  const poses = still ? [def.poses[0]] : def.poses;
  const extra = layer === 'glow' ? 5 : 0;
  return (
    <g className={layer === 'glow' ? 'ms-glow' : 'ms-body'}>
      {SEGMENTS.map(([a, b, w], i) => {
        const p0 = poses[0];
        return (
          <line key={i} x1={p0[a][0]} y1={p0[a][1]} x2={p0[b][0]} y2={p0[b][1]} strokeWidth={w + extra} strokeLinecap="round">
            {anim('x1', poses.map((p) => p[a][0]), def.dur)}
            {anim('y1', poses.map((p) => p[a][1]), def.dur)}
            {anim('x2', poses.map((p) => p[b][0]), def.dur)}
            {anim('y2', poses.map((p) => p[b][1]), def.dur)}
          </line>
        );
      })}
      <circle cx={poses[0].head[0]} cy={poses[0].head[1]} r={8.5 + extra / 2}>
        {anim('cx', poses.map((p) => p.head[0]), def.dur)}
        {anim('cy', poses.map((p) => p.head[1]), def.dur)}
      </circle>
    </g>
  );
};

/** Cena animada da missão. `size` controla só a altura; a largura acompanha. */
/** Cena vetorial (usada enquanto a cena ainda não tem ilustração). */
const VectorScene: React.FC<{ scene: SceneId; className?: string; done?: boolean; compact?: boolean }> = ({
  scene,
  className = '',
  done = false,
  compact = false,
}) => {
  const rawId = useId();
  const id = `ms${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const def = SCENES[scene] || SCENES.generic;
  const still = useMemo(() => prefersReducedMotion(), []);
  const p0 = def.poses[0];
  const cx = (p0.neck[0] + p0.hip[0]) / 2;
  const cy = (p0.neck[1] + p0.hip[1]) / 2;
  const auraScale = def.aura ?? 0.7;

  return (
    <svg
      viewBox={compact ? '24 8 152 116' : '0 0 200 130'}
      className={`mission-scene ${done ? 'is-done' : ''} ${className}`}
      role="img"
      aria-label="Ilustração animada da missão"
    >
      <defs>
        <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
        <filter id={`${id}-aura`} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
        <radialGradient id={`${id}-bg`} cx="50%" cy="55%" r="65%">
          <stop offset="0%" stopColor="rgb(var(--sys-scene, var(--accent)))" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#03060E" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="0" y="0" width="200" height="130" fill={`url(#${id}-bg)`} />
      {/* chão */}
      <line className="ms-floor" x1="10" y1="115" x2="190" y2="115" />

      {/* aura de energia atrás do caçador */}
      <g filter={`url(#${id}-aura)`} className="ms-aura" opacity={0.85 * auraScale}>
        <ellipse cx={cx} cy={cy} rx="26" ry="40">
          {!still && <animate attributeName="ry" values="38;46;38" dur="1.8s" repeatCount="indefinite" />}
        </ellipse>
        <ellipse className="ms-aura-2" cx={cx + 4} cy={cy - 8} rx="16" ry="30">
          {!still && <animate attributeName="ry" values="30;24;30" dur="1.3s" repeatCount="indefinite" />}
        </ellipse>
      </g>

      {def.back?.(id)}
      <g filter={`url(#${id}-blur)`}>
        <Figure def={def} layer="glow" still={still} />
      </g>
      <Figure def={def} layer="body" still={still} />
      {def.front?.(id)}
    </svg>
  );
};

/**
 * Ilustrações no estilo anime (manhwa) de cada cena. Arte original gerada para o
 * app: um caçador de cabelo preto e moletom escuro, com aura azul, fazendo a atividade.
 * Cenas sem ilustração ainda usam a versão vetorial.
 */
export const SCENE_IMAGES: Partial<Record<SceneId, string>> = {
  pushups: '/images/scenes/pushups.webp',
  squats: '/images/scenes/squats.webp',
  situps: '/images/scenes/situps.webp',
  run: '/images/scenes/run.webp',
  walk: '/images/scenes/walk.webp',
  stretch: '/images/scenes/stretch.webp',
  read: '/images/scenes/read.webp',
  study: '/images/scenes/study.webp',
  focus: '/images/scenes/focus.webp',
  meditate: '/images/scenes/meditate.webp',
  water: '/images/scenes/water.webp',
  sleep: '/images/scenes/sleep.webp',
  nophone: '/images/scenes/nophone.webp',
  meal: '/images/scenes/meal.webp',
  generic: '/images/scenes/generic.webp',
};

/** Ilustração com leve movimento de câmera e brilho de aura por cima. */
const SceneArt: React.FC<{ src: string; done: boolean; compact: boolean; className: string }> = ({ src, done, compact, className }) => (
  <div className={`scene-art ${done ? 'is-done' : ''} ${compact ? 'h-full' : 'aspect-[1.45]'} ${className}`}>
    <img src={src} alt="Ilustração da missão" loading="lazy" decoding="async" draggable={false} />
    <span className="scene-art-glow" aria-hidden="true" />
    {!compact && (
      <span className="scene-art-sparks" aria-hidden="true">
        {[12, 28, 46, 63, 79, 90].map((left, i) => (
          <i key={left} style={{ left: `${left}%`, animationDelay: `${i * 0.7}s` }} />
        ))}
      </span>
    )}
  </div>
);

/** Cena da missão: a ilustração, quando existe; senão, a versão vetorial animada. */
export const MissionScene: React.FC<{ scene: SceneId; className?: string; done?: boolean; compact?: boolean }> = ({
  scene,
  className = '',
  done = false,
  compact = false,
}) => {
  const src = SCENE_IMAGES[scene];
  if (src) return <SceneArt src={src} done={done} compact={compact} className={className} />;
  return <VectorScene scene={scene} className={className} done={done} compact={compact} />;
};
