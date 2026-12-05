// Demonstração ao vivo no topo da página de vendas: três missões de verdade
// (com o XP, a meta do dia e o dano das regras do jogo) para a pessoa marcar.
import React, { useCallback, useRef, useState } from 'react';
import { Check, Flame, RotateCcw, Skull } from 'lucide-react';
import { Typed } from './fx';
import { sfxCoin, sfxHit, sfxLevelUp, sfxPing } from './sfx';

const RANK_COLOR: Record<string, string> = { E: '#9AA5B8', D: '#34D399', C: '#22D3EE', B: '#5B8CFF', A: '#B07CFF', S: '#FFD23F' };

// XP base pelo rank (E 25, D 50); Força ganha +50%. Nível n custa ≈ 220 × n^0,75.
const MISSIONS = [
  { id: 'corrida', name: 'Corrida de 3 km', attr: 'Força', rank: 'D', base: 50, xp: 75 },
  { id: 'leitura', name: 'Ler 10 páginas', attr: 'Inteligência', rank: 'D', base: 50, xp: 50 },
  { id: 'agua', name: 'Beber 2 L de água', attr: 'Vitalidade', rank: 'E', base: 25, xp: 25 },
];
const LEVEL_COST = (n: number) => Math.round(220 * Math.pow(n, 0.75));
const START = { level: 3, xp: 360, streak: 12, boss: 300 };
const PLANNED = MISSIONS.reduce((s, m) => s + m.base, 0);
const GOAL = Math.ceil(PLANNED * 0.5); // meta do Rank E: 50% do XP previsto

type Float = { id: number; mission: string; text: string };

export const HeroDemo: React.FC<{ show: boolean }> = ({ show }) => {
  const [done, setDone] = useState<string[]>([]);
  const [level, setLevel] = useState(START.level);
  const [xp, setXp] = useState(START.xp);
  const [streak, setStreak] = useState(START.streak);
  const [boss, setBoss] = useState(START.boss);
  const [msg, setMsg] = useState({ key: 0, text: '[Sistema] Toque numa missão para cumprir.' });
  const [floats, setFloats] = useState<Float[]>([]);
  const [levelUp, setLevelUp] = useState(false);
  const bossRef = useRef<HTMLDivElement | null>(null);

  const baseDone = MISSIONS.filter((m) => done.includes(m.id)).reduce((s, m) => s + m.base, 0);
  const dayMet = baseDone >= GOAL;
  const cost = LEVEL_COST(level);

  const say = (text: string) => setMsg((m) => ({ key: m.key + 1, text }));

  const complete = useCallback(
    (id: string) => {
      if (done.includes(id)) return;
      const m = MISSIONS.find((x) => x.id === id)!;
      const next = [...done, id];
      setDone(next);
      sfxCoin();
      window.setTimeout(sfxHit, 90);
      const el = bossRef.current;
      if (el) {
        el.animate(
          [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' }],
          { duration: 340, easing: 'ease-out' }
        );
        el.classList.remove('hit');
        void el.offsetWidth;
        el.classList.add('hit');
      }
      setBoss((b) => Math.max(0, b - m.xp));
      const fid = Date.now();
      setFloats((f) => [...f, { id: fid, mission: id, text: `+${m.xp} XP` }]);
      window.setTimeout(() => setFloats((f) => f.filter((x) => x.id !== fid)), 1200);

      const total = xp + m.xp;
      const nextBase = baseDone + m.base;
      if (total >= cost) {
        setXp(total - cost);
        setLevel((l) => l + 1);
        setLevelUp(true);
        sfxLevelUp();
        say(`[Sistema] Nível ${level + 1} alcançado. +${50 + 10 * (level + 1)} Ouro.`);
        window.setTimeout(() => setLevelUp(false), 2600);
      } else {
        setXp(total);
        if (nextBase >= GOAL && baseDone < GOAL) {
          setStreak((s) => s + 1);
          window.setTimeout(sfxPing, 160);
          say(`[Sistema] Dia cumprido. Sequência: ${START.streak + 1} dias.`);
        } else {
          say(`[Sistema] Missão cumprida. +${m.xp} XP em ${m.attr}. O chefe levou ${m.xp} de dano.`);
        }
      }
    },
    [done, xp, cost, baseDone, level]
  );

  const reset = () => {
    setDone([]);
    setLevel(START.level);
    setXp(START.xp);
    setStreak(START.streak);
    setBoss(START.boss);
    say('[Sistema] Toque numa missão para cumprir.');
  };

  return (
    <div className={`demo win win-blue ${show ? 'on' : ''}`} aria-label="Demonstração: missões do dia">
      <span className="win-corner tl" aria-hidden="true" />
      <span className="win-corner br" aria-hidden="true" />
      <div className="demo-head">
        <span className="sys">[Sistema] Missão diária</span>
        <span className={`chip-streak ${dayMet ? 'hot' : ''}`}>
          <Flame size={14} aria-hidden="true" /> {streak} dias
        </span>
      </div>

      <div className="demo-level">
        <span className="sys">Nível {level}</span>
        <div className="bar" role="progressbar" aria-label="XP do nível" aria-valuenow={xp} aria-valuemin={0} aria-valuemax={cost}>
          <i style={{ width: `${Math.min(100, (xp / cost) * 100)}%` }} />
        </div>
        <span className="num">
          {xp} / {cost} XP
        </span>
      </div>

      <ul className="demo-list">
        {MISSIONS.map((m) => {
          const on = done.includes(m.id);
          return (
            <li key={m.id}>
              <button type="button" className={`mission ${on ? 'done' : ''}`} aria-pressed={on} onClick={() => complete(m.id)} disabled={on}>
                <span className="box" aria-hidden="true">{on && <Check size={15} strokeWidth={3} />}</span>
                <span className="m-text">
                  <span className="m-name">{m.name}</span>
                  <span className="m-meta">
                    <span className="rank" style={{ ['--rc' as string]: RANK_COLOR[m.rank] }}>
                      {m.rank}
                    </span>
                    {m.attr}
                    {m.attr === 'Força' && <span className="bonus">+50%</span>}
                  </span>
                </span>
                <span className="m-xp num">+{m.xp} XP</span>
                {floats
                  .filter((f) => f.mission === m.id)
                  .map((f) => (
                    <span key={f.id} className="float" aria-hidden="true">
                      {f.text}
                    </span>
                  ))}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="demo-goal">
        <span>Meta do dia</span>
        <div className="bar goal" aria-hidden="true">
          <i style={{ width: `${Math.min(100, (baseDone / GOAL) * 100)}%` }} />
        </div>
        <span className="num">{dayMet ? 'cumprida' : `${baseDone} / ${GOAL} XP`}</span>
      </div>

      <div className="demo-boss" ref={bossRef}>
        <Skull size={18} aria-hidden="true" />
        <span className="boss-name">
          Portão da semana
          <b>Sentinela do Adiamento</b>
        </span>
        <div className="bar hp" role="progressbar" aria-label="Vida do chefe" aria-valuenow={boss} aria-valuemin={0} aria-valuemax={START.boss}>
          <i style={{ width: `${(boss / START.boss) * 100}%` }} />
        </div>
        <span className="num">{boss}</span>
      </div>

      <p className="demo-log" aria-live="polite">
        <Typed key={msg.key} text={msg.text} run={show} speed={22} />
      </p>

      {done.length === MISSIONS.length && (
        <button type="button" className="demo-reset" onClick={reset}>
          <RotateCcw size={14} aria-hidden="true" /> Recomeçar a demonstração
        </button>
      )}

      {levelUp && (
        <div className="levelup" aria-hidden="true">
          <span className="rays" />
          <span className="lv-small">Subiu de nível</span>
          <span className="lv-big">Nível {level}</span>
        </div>
      )}
    </div>
  );
};
