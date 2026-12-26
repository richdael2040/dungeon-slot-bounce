// Pure Web Audio API Procedural Tabletop + Arcade Sound Engine

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume = 0.14,
    slideTo?: number,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume = 0.12, filterFreq = 900, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  }

  slotTick() {
    this.playTone(260 + Math.random() * 80, 0.04, 'square', 0.05, 180);
  }

  reelStop(colIndex: number) {
    const base = 210 + colIndex * 42;
    this.playTone(base, 0.09, 'triangle', 0.14, base * 0.65);
    this.playTone(base * 2, 0.06, 'sine', 0.06);
  }

  slotWin(matchCount: number) {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const count = Math.min(notes.length, Math.max(2, matchCount));
    for (let i = 0; i < count; i++) {
      this.playTone(notes[i], 0.2, 'triangle', 0.14, undefined, i * 0.075);
    }
  }

  dragonJackpot() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.34, 'sawtooth', 0.1, undefined, idx * 0.07);
      this.playTone(n * 0.5, 0.36, 'triangle', 0.12, undefined, idx * 0.07);
    });
    this.playNoise(0.35, 0.14, 1600, 0.1);
  }

  launch() {
    this.playTone(170, 0.16, 'triangle', 0.16, 480);
    this.playNoise(0.08, 0.07, 1400);
  }

  wallBounce() {
    this.playTone(190, 0.06, 'sine', 0.09, 120);
  }

  bumperHit() {
    this.playTone(540, 0.12, 'triangle', 0.13, 880);
    this.playTone(1080, 0.08, 'sine', 0.08, 1320, 0.02);
  }

  heroBump(combo: number) {
    const scale = [330, 392, 440, 493.88, 587.33, 659.25, 783.99, 880, 1046.5];
    const freq = scale[Math.min(scale.length - 1, Math.max(0, combo - 1))];
    this.playTone(freq, 0.14, 'triangle', 0.13, freq * 1.15);
    this.playTone(freq * 1.5, 0.09, 'sine', 0.06);
  }

  padActivate() {
    this.playTone(440, 0.12, 'sine', 0.1, 660);
    this.playTone(660, 0.16, 'triangle', 0.1, 880, 0.05);
  }

  d20Roll(isNat20: boolean) {
    for (let i = 0; i < 4; i++) {
      this.playTone(280 + i * 70, 0.05, 'square', 0.06, undefined, i * 0.04);
    }
    if (isNat20) {
      this.playTone(587.33, 0.25, 'triangle', 0.16, undefined, 0.18);
      this.playTone(880, 0.3, 'triangle', 0.16, undefined, 0.26);
      this.playTone(1174.66, 0.45, 'sawtooth', 0.11, undefined, 0.34);
    } else {
      this.playTone(523.25, 0.22, 'triangle', 0.13, 783.99, 0.18);
    }
  }

  merge(newLevel: number) {
    const base = 440 + newLevel * 65;
    this.playTone(base, 0.18, 'triangle', 0.16, base * 1.25);
    this.playTone(base * 1.25, 0.22, 'triangle', 0.15, base * 1.5, 0.07);
    this.playTone(base * 1.5, 0.32, 'sine', 0.16, base * 2, 0.14);
  }

  sacrificeBlast() {
    this.playTone(160, 0.38, 'sawtooth', 0.18, 38);
    this.playNoise(0.32, 0.2, 700);
  }

  attackMelee() {
    this.playNoise(0.05, 0.05, 1800);
    this.playTone(220, 0.05, 'triangle', 0.06, 110);
  }

  attackBow() {
    this.playTone(620, 0.06, 'triangle', 0.06, 300);
  }

  attackFireball() {
    this.playNoise(0.14, 0.09, 650);
    this.playTone(150, 0.14, 'sawtooth', 0.08, 65);
  }

  attackLightning() {
    this.playTone(1100, 0.07, 'sawtooth', 0.07, 320);
    this.playNoise(0.07, 0.06, 2600);
  }

  heal() {
    this.playTone(587.33, 0.12, 'sine', 0.07, 880);
  }

  critHit() {
    this.playTone(940, 0.09, 'square', 0.07, 1360);
  }

  buyItem() {
    this.playTone(660, 0.09, 'triangle', 0.12);
    this.playTone(990, 0.15, 'triangle', 0.12, undefined, 0.07);
  }

  waveVictory() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      this.playTone(f, 0.35, 'triangle', 0.14, undefined, i * 0.09);
    });
  }

  waveDefeat() {
    const notes = [349.23, 311.13, 277.18, 220];
    notes.forEach((f, i) => {
      this.playTone(f, 0.32, 'sawtooth', 0.11, f * 0.9, i * 0.12);
    });
  }
}

export const sound = new SoundEngine();
