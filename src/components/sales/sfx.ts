// Sons do Sistema na página de vendas, sintetizados na hora com Web Audio:
// nenhum arquivo de áudio, nada copiado de lugar nenhum.
// O navegador só deixa tocar som depois de um toque ou clique, por isso
// unlock() é chamado no botão "Entrar com som" ou no botão de som do topo.

import { useSyncExternalStore } from 'react';

const KEY = 'ml-sales-som';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let enabled = false;
let lastTick = 0;
const listeners = new Set<() => void>();

/** O que a pessoa escolheu da última vez (desligado se nunca escolheu) */
export function savedSoundPref(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Cria ou retoma o áudio. Só funciona dentro de um toque ou clique. */
function unlock(): void {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export function setSound(on: boolean): void {
  enabled = on;
  if (on) unlock();
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
  listeners.forEach((f) => f());
}

/** Liga o áudio no primeiro toque se a pessoa já tinha escolhido som numa visita anterior */
export function armSoundOnFirstGesture(): () => void {
  if (!savedSoundPref()) return () => {};
  const go = () => {
    setSound(true);
    off();
  };
  const off = () => {
    window.removeEventListener('pointerdown', go);
    window.removeEventListener('keydown', go);
  };
  window.addEventListener('pointerdown', go, { once: true });
  window.addEventListener('keydown', go, { once: true });
  return off;
}

export function useSound(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => enabled,
    () => false
  );
}

// "suspended" também vale: logo depois do toque o áudio ainda está acordando e toca em seguida
const ready = (): boolean => enabled && !!ctx && !!master && ctx.state !== 'closed' && !document.hidden;

function noise(): AudioBuffer {
  if (!noiseBuf && ctx) {
    const len = Math.floor(ctx.sampleRate * 0.6);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf!;
}

function tone(freq: number, at: number, dur: number, type: OscillatorType, vol: number, attack = 0.004, glideTo?: number): void {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + dur + 0.02);
}

function burst(at: number, dur: number, vol: number, filter: BiquadFilterType, freq: number, q: number, sweepTo?: number): void {
  if (!ctx || !master) return;
  const src = ctx.createBufferSource();
  src.buffer = noise();
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, at);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, at + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + Math.min(0.01, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(master);
  src.start(at, Math.random() * 0.3, dur + 0.05);
}

/** Uma tecla: estalo agudo com um corpo grave curto. Varia a cada letra para não soar robótico. */
export function sfxKey(): void {
  if (!ready()) return;
  const now = ctx!.currentTime;
  if (now - lastTick < 0.022) return;
  lastTick = now;
  burst(now, 0.035, 0.16, 'bandpass', 2400 + Math.random() * 2200, 5);
  tone(170 + Math.random() * 70, now, 0.03, 'triangle', 0.05, 0.002, 90);
}

/** Uma janela do Sistema se abre */
export function sfxPing(): void {
  if (!ready()) return;
  const t = ctx!.currentTime;
  tone(1318.5, t, 0.55, 'sine', 0.07);
  tone(1975.5, t + 0.07, 0.7, 'sine', 0.05);
  tone(659.3, t, 0.3, 'triangle', 0.035);
  // eco curto
  tone(1975.5, t + 0.28, 0.45, 'sine', 0.018);
}

/** Missão marcada: moedas */
export function sfxCoin(): void {
  if (!ready()) return;
  const t = ctx!.currentTime;
  tone(1567.98, t, 0.12, 'square', 0.025);
  tone(2093, t + 0.06, 0.28, 'square', 0.022);
}

/** Golpe no chefe */
export function sfxHit(): void {
  if (!ready()) return;
  const t = ctx!.currentTime;
  tone(150, t, 0.18, 'sine', 0.16, 0.003, 45);
  burst(t, 0.09, 0.09, 'lowpass', 1800, 0.7, 300);
}

/** Subiu de nível: arpejo que sobe e um brilho */
export function sfxLevelUp(): void {
  if (!ready()) return;
  const t = ctx!.currentTime;
  [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => tone(f, t + i * 0.075, 0.6, 'triangle', 0.06));
  tone(2093, t + 0.45, 1.1, 'sine', 0.04);
  burst(t + 0.4, 0.9, 0.03, 'highpass', 5000, 0.5, 9000);
}

/** O Portão abre */
export function sfxWhoosh(): void {
  if (!ready()) return;
  const t = ctx!.currentTime;
  burst(t, 1.1, 0.12, 'bandpass', 220, 1.2, 2600);
  tone(55, t, 1.2, 'sine', 0.12, 0.25, 110);
  tone(880, t + 0.55, 0.8, 'sine', 0.035);
}

/** Aviso vermelho (penalidade) */
export function sfxBuzz(): void {
  if (!ready()) return;
  const t = ctx!.currentTime;
  tone(110, t, 0.16, 'square', 0.03);
  tone(116.5, t, 0.16, 'square', 0.03);
  tone(110, t + 0.2, 0.16, 'square', 0.025);
}
