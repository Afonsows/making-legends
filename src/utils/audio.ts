/**
 * Sintetizador de efeitos sonoros do Sistema — 100% Web Audio API, sem arquivos externos.
 *
 * Paleta sonora "interface de jogador" (original, sem copiar nenhuma obra):
 *  - Sino digital: seno + harmônico com leve modulação, ataque instantâneo e brilho
 *  - Varredura: dente de serra passando por um filtro que abre (energia carregando)
 *  - Impacto: grave com queda de afinação (golpe, porta de masmorra)
 *  - Ruído filtrado: lâmina, ar, energia
 *  - Gongo e sino de meditação: cauda longa para os momentos grandes
 */

// Escala lídia em Lá (A, B, C#, D#, E, F#) — soa "mágica" e luminosa
const SYS_SCALE = [220.0, 246.94, 277.18, 311.13, 329.63, 369.99, 440.0, 493.88, 554.37, 622.25, 659.25, 739.99, 880.0, 987.77];

class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private soundEnabled = true;
  private noiseCache: AudioBuffer | null = null;

  public setSoundEnabled(enabled: boolean) {
    this.soundEnabled = enabled;
    if (!enabled && this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => undefined);
    }
  }

  public isEnabled() {
    return this.soundEnabled;
  }

  // ─────────────────────────────────────────────────────────
  // Infraestrutura
  // ─────────────────────────────────────────────────────────

  private ready(): AudioContext | null {
    if (!this.soundEnabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 12;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.2;

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.85;
      this.master.connect(compressor);
      compressor.connect(this.ctx.destination);

      // Reverb amplo e frio (salão de masmorra) gerado proceduralmente
      const convolver = this.ctx.createConvolver();
      convolver.buffer = this.createImpulse(1.8, 2.6);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.28;
      this.reverbSend.connect(convolver);
      convolver.connect(this.master);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => undefined);
    return this.ctx;
  }

  private createImpulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
    return impulse;
  }

  private noise(): AudioBuffer {
    const ctx = this.ctx!;
    if (!this.noiseCache) {
      const length = ctx.sampleRate * 2;
      this.noiseCache = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = this.noiseCache.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseCache;
  }

  /** Conecta um nó à saída (seco) e opcionalmente ao reverb. */
  private out(node: AudioNode, wet = 0) {
    node.connect(this.master!);
    if (wet > 0 && this.reverbSend) {
      const send = this.ctx!.createGain();
      send.gain.value = wet;
      node.connect(send);
      send.connect(this.reverbSend);
    }
  }

  private env(gain: GainNode, t: number, peak: number, attack: number, decay: number) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  // ─────────────────────────────────────────────────────────
  // Instrumentos
  // ─────────────────────────────────────────────────────────

  /** Impacto grave com queda de afinação. */
  private taiko(t: number, volume = 0.55, pitch = 95) {
    const ctx = this.ctx!;
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(pitch * 1.6, t);
    body.frequency.exponentialRampToValueAtTime(pitch * 0.55, t + 0.35);
    const bodyGain = ctx.createGain();
    this.env(bodyGain, t, volume, 0.005, 0.55);
    body.connect(bodyGain);
    this.out(bodyGain, 0.25);
    body.start(t);
    body.stop(t + 0.6);

    const skin = ctx.createBufferSource();
    skin.buffer = this.noise();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(200, t + 0.12);
    const skinGain = ctx.createGain();
    this.env(skinGain, t, volume * 0.5, 0.002, 0.12);
    skin.connect(lp);
    lp.connect(skinGain);
    this.out(skinGain, 0.15);
    skin.start(t, Math.random());
    skin.stop(t + 0.15);
  }

  /** Sino de templo — parciais inarmônicas. */
  private templeBell(freq: number, t: number, volume = 0.22, duration = 3.2) {
    const ctx = this.ctx!;
    [
      { r: 1, g: 1, d: 1 },
      { r: 2.76, g: 0.45, d: 0.6 },
      { r: 5.4, g: 0.25, d: 0.35 },
      { r: 8.93, g: 0.12, d: 0.2 },
      { r: 0.5, g: 0.35, d: 1.1 },
    ].forEach(({ r, g, d }) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * r;
      const gain = ctx.createGain();
      this.env(gain, t, volume * g, 0.004, duration * d);
      osc.connect(gain);
      this.out(gain, 0.5);
      osc.start(t);
      osc.stop(t + duration * d + 0.05);
    });
  }

  /** Gongo — grave, metálico e longo. */
  private gong(t: number, volume = 0.3) {
    const ctx = this.ctx!;
    [55, 82.4, 113.1, 147.6, 196.3].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f * 1.01, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 1.5);
      const g = ctx.createGain();
      this.env(g, t, volume / (i + 1.4), 0.02, 2.6 - i * 0.3);
      osc.connect(g);
      this.out(g, 0.55);
      osc.start(t);
      osc.stop(t + 2.8);
    });
  }

  /** Whoosh — lâmina, ar ou energia passando. */
  private whoosh(t: number, from: number, to: number, duration: number, volume = 0.22, q = 3) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(from, t);
    bp.frequency.exponentialRampToValueAtTime(to, t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + duration * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(bp);
    bp.connect(g);
    this.out(g, 0.15);
    src.start(t, Math.random());
    src.stop(t + duration + 0.02);
  }

  /** Brilho metálico (moedas, lâmina cantando). */
  private ping(freq: number, t: number, volume = 0.12, decay = 0.4) {
    const ctx = this.ctx!;
    [1, 2.01, 3.03].forEach((r, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * r;
      const g = ctx.createGain();
      this.env(g, t, volume / (i + 1), 0.002, decay / (i * 0.6 + 1));
      osc.connect(g);
      this.out(g, 0.3);
      osc.start(t);
      osc.stop(t + decay + 0.05);
    });
  }

  private arpeggio(indexes: number[], t: number, step: number, volume = 0.3) {
    indexes.forEach((idx, i) => this.chime(SYS_SCALE[idx], t + i * step, volume * 0.5, 0.9));
  }

  /** Sino digital: o "ding" das janelas do Sistema. */
  private chime(freq: number, t: number, volume = 0.16, decay = 1.1, wet = 0.4) {
    const ctx = this.ctx!;
    [
      { r: 1, g: 1, type: 'sine' as OscillatorType },
      { r: 2, g: 0.32, type: 'sine' as OscillatorType },
      { r: 3.01, g: 0.12, type: 'triangle' as OscillatorType },
    ].forEach(({ r, g, type }) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * r, t);
      // brilho: um pequeno vibrato que some
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 6.5;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(freq * r * 0.004, t);
      depth.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      lfo.connect(depth);
      depth.connect(osc.frequency);
      const gain = ctx.createGain();
      this.env(gain, t, volume * g, 0.004, decay / r);
      osc.connect(gain);
      this.out(gain, wet);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + decay + 0.1);
      lfo.stop(t + decay + 0.1);
    });
  }

  /** Bipe curto de interface. */
  private blip(freq: number, t: number, volume = 0.1, length = 0.06) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = freq * 3;
    const gain = ctx.createGain();
    this.env(gain, t, volume, 0.002, length);
    osc.connect(lp);
    lp.connect(gain);
    this.out(gain, 0.1);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  /** Varredura: energia carregando (filtro abrindo sobre um dente de serra). */
  private sweep(t: number, duration: number, from = 300, to = 4200, volume = 0.08, baseFreq = 110) {
    const ctx = this.ctx!;
    [1, 1.005].forEach((detune) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(baseFreq * detune, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 2 * detune, t + duration);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 6;
      lp.frequency.setValueAtTime(from, t);
      lp.frequency.exponentialRampToValueAtTime(to, t + duration);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(volume, t + duration * 0.8);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration + 0.12);
      osc.connect(lp);
      lp.connect(gain);
      this.out(gain, 0.3);
      osc.start(t);
      osc.stop(t + duration + 0.2);
    });
  }

  // ─────────────────────────────────────────────────────────
  // Efeitos públicos
  // ─────────────────────────────────────────────────────────

  /** Missão concluída: lâmina de energia + "ding" do Sistema. */
  public playMissionComplete() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    this.whoosh(t, 1500, 5200, 0.14, 0.22, 4);
    this.chime(SYS_SCALE[8], t + 0.05, 0.16, 0.8);
    this.chime(SYS_SCALE[12], t + 0.13, 0.13, 1.0);
  }

  /** Missão desmarcada: energia voltando. */
  public playMissionUndo() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    this.whoosh(t, 3200, 700, 0.2, 0.12, 2.5);
    this.chime(SYS_SCALE[5], t + 0.04, 0.09, 0.5);
  }

  /** Missão diária concluída: notificação + arpejo ascendente. */
  public playDayComplete() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    this.blip(1760, t, 0.06);
    this.blip(2349, t + 0.08, 0.06);
    this.sweep(t + 0.12, 0.35, 400, 3600, 0.05);
    this.arpeggio([6, 8, 9, 10, 12, 13], t + 0.42, 0.075, 0.28);
    this.taiko(t + 0.42, 0.3, 70);
  }

  /** Novo nível: carga de energia + "LEVEL UP". */
  public playLevelUp() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    this.sweep(t, 0.45, 300, 5200, 0.07);
    this.taiko(t + 0.45, 0.45, 60);
    this.arpeggio([6, 8, 10, 12, 13], t + 0.47, 0.07, 0.3);
    this.chime(SYS_SCALE[13] * 2, t + 0.85, 0.1, 1.8);
  }

  /** Novo rank: carga longa, impacto e acorde brilhante. */
  public playRankUp() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    this.sweep(t, 0.9, 200, 6000, 0.08, 82.4);
    [0.9, 1.02].forEach((d) => this.taiko(t + d, 0.55, 55));
    this.gong(t + 0.92, 0.22);
    [6, 8, 10, 12].forEach((idx) => this.chime(SYS_SCALE[idx], t + 0.95, 0.09, 2.4));
    this.arpeggio([8, 10, 12, 13], t + 1.2, 0.09, 0.24);
  }

  /** Golpe no chefe. */
  public playBossHit() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.12;
    this.whoosh(t, 900, 2800, 0.09, 0.16, 2);
    this.taiko(t + 0.07, 0.45, 70);
  }

  /** Golpe crítico: impacto pesado + clangor metálico. */
  public playCriticalHit() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.12;
    this.whoosh(t, 700, 4200, 0.1, 0.22, 2);
    this.taiko(t + 0.08, 0.6, 60);
    this.ping(1318.5, t + 0.08, 0.11, 0.7);
    this.ping(1760, t + 0.1, 0.08, 0.5);
  }

  /** Chefe derrotado: masmorra limpa. */
  public playBossDefeated() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    this.taiko(t, 0.55, 80);
    this.taiko(t + 0.18, 0.6, 60);
    this.gong(t + 0.35, 0.26);
    this.arpeggio([6, 8, 10, 12, 13], t + 0.45, 0.08, 0.26);
  }

  /** Janela do Sistema abrindo. */
  public playScrollOpen() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    this.blip(1318.5, t, 0.05, 0.04);
    this.chime(SYS_SCALE[10], t + 0.05, 0.1, 0.7);
  }

  /** Toque de interface. */
  public playButtonClick() {
    const ctx = this.ready();
    if (!ctx) return;
    this.blip(1760, ctx.currentTime + 0.005, 0.045, 0.03);
  }

  /** Sino de meditação (Pomodoro e meditação). */
  public playZenBell() {
    const ctx = this.ready();
    if (!ctx) return;
    this.templeBell(392, ctx.currentTime + 0.01, 0.24, 4);
  }

  /** Habilidade Tenacidade protegendo a sequência. */
  public playShield() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    this.sweep(t, 0.3, 300, 2400, 0.05);
    this.ping(1174.7, t + 0.3, 0.08, 0.9);
    this.chime(SYS_SCALE[10], t + 0.32, 0.12, 1.4);
  }

  /** Compra na loja: moedas tilintando. */
  public playPurchase() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    this.ping(2637, t, 0.09, 0.25);
    this.ping(3136, t + 0.07, 0.08, 0.3);
    this.ping(3951, t + 0.14, 0.07, 0.45);
    this.blip(1318.5, t + 0.22, 0.04);
  }

  /** Ação bloqueada: dois bipes graves. */
  public playError() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    this.blip(330, t, 0.09, 0.09);
    this.blip(262, t + 0.12, 0.09, 0.12);
  }

  /** Portão aberto (início de desafio). */
  public playChallengeStart() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    this.blip(1760, t, 0.05);
    this.sweep(t + 0.08, 0.7, 150, 4200, 0.08, 55);
    this.taiko(t + 0.8, 0.55, 50);
    this.chime(SYS_SCALE[6], t + 0.82, 0.12, 1.6);
    this.chime(SYS_SCALE[10], t + 0.95, 0.1, 1.8);
  }

  /** Desafio concluído: fanfarra do Sistema. */
  public playChallengeComplete() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    this.sweep(t, 0.8, 200, 6000, 0.08);
    [0.8, 0.92, 1.04].forEach((d, i) => this.taiko(t + d, 0.45 + i * 0.05, 70 - i * 6));
    this.gong(t + 1.05, 0.28);
    this.arpeggio([6, 8, 10, 12, 13, 12, 13], t + 1.1, 0.09, 0.26);
    [6, 10, 13].forEach((idx) => this.chime(SYS_SCALE[idx], t + 1.8, 0.08, 3));
  }

  /** Penalidade: desafio encerrado por falta. */
  public playChallengeFailed() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    this.blip(330, t, 0.08, 0.12);
    this.blip(262, t + 0.16, 0.08, 0.12);
    this.blip(196, t + 0.32, 0.08, 0.3);
    this.gong(t + 0.4, 0.2);
  }

  /** Compatibilidade com o código antigo. */
  public playKatanaSlash() {
    this.playMissionComplete();
  }
}

export const soundFx = new SoundSynthesizer();
