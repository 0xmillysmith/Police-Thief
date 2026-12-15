class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmVolume = 0.25;
  private sfxVolume = 0.65;
  private bgmTimer: number | null = null;
  private bgmPlaying = false;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopBgm();
    }
  }

  public setBgmVolume(vol: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = "triangle",
    gainValue = 0.2,
    slideToFreq?: number
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), now + duration);
    }
    gain.gain.setValueAtTime(Math.max(0.0001, gainValue * this.sfxVolume), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.playTone(540, 0.06, "triangle", 0.22, 720);
  }

  public playMove(): void {
    this.playTone(210, 0.08, "sine", 0.25, 310);
  }

  public playLockIn(): void {
    this.playTone(440, 0.08, "triangle", 0.25, 660);
    setTimeout(() => this.playTone(660, 0.12, "triangle", 0.28, 880), 70);
  }

  public playShoot(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy arcade marker blast + air thump
    this.playTone(320, 0.16, "sawtooth", 0.4, 70);

    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1100, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playHit(): void {
    // Juicy paint splat + impact thud
    this.playTone(160, 0.22, "sawtooth", 0.45, 55);
    setTimeout(() => this.playTone(480, 0.14, "square", 0.22, 190), 35);
  }

  public playBlock(): void {
    // Concrete barricade ricochet clack
    this.playTone(760, 0.09, "triangle", 0.25, 420);
  }

  public playMatchStart(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.14, "triangle", 0.28), idx * 85);
    });
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.22, "triangle", 0.32), idx * 110);
    });
  }

  public playDefeat(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.22, "sawtooth", 0.22), idx * 140);
    });
  }

  /**
   * Procedural Afrobeat-inspired arcade percussion + marimba groove.
   * Uses a classic 3-2 / 16-step syncopated rhythm with zero external audio files.
   */
  public startBgm(): void {
    if (this.muted || this.bgmPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.bgmPlaying = true;
    this.step = 0;

    // Pentatonic warm marimba bass + lead notes (D minor / F major groove)
    const bassPattern = [146.83, 0, 0, 146.83, 0, 0, 174.61, 0, 196.0, 0, 0, 174.61, 0, 146.83, 0, 130.81];
    const leadPattern = [587.33, 0, 698.46, 0, 587.33, 0, 523.25, 0, 440, 0, 523.25, 587.33, 0, 440, 0, 392];
    const shakerSteps = new Set([0, 2, 3, 6, 8, 10, 11, 14]);

    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.bgmPlaying || this.bgmVolume <= 0.01) return;
      const c = this.ensureContext();
      if (!c) return;
      const now = c.currentTime;
      const s = this.step % 16;

      // Kick / talking-drum thump on syncopated Afrobeat steps
      if (s === 0 || s === 6 || s === 8 || s === 14) {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(s === 6 ? 128 : 112, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.12);
        g.gain.setValueAtTime(0.24 * this.bgmVolume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(now);
        osc.stop(now + 0.14);
      }

      // Rimshot / clave syncopation
      if (shakerSteps.has(s)) {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(s % 4 === 3 ? 1120 : 880, now);
        g.gain.setValueAtTime(0.06 * this.bgmVolume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(now);
        osc.stop(now + 0.05);
      }

      // Warm bass pluck
      const bassFreq = bassPattern[s];
      if (bassFreq > 0) {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(bassFreq, now);
        g.gain.setValueAtTime(0.14 * this.bgmVolume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(now);
        osc.stop(now + 0.19);
      }

      // Light kalimba/marimba melody
      const leadFreq = leadPattern[s];
      if (leadFreq > 0 && this.step % 32 >= 16) {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(leadFreq, now);
        g.gain.setValueAtTime(0.08 * this.bgmVolume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(now);
        osc.stop(now + 0.16);
      }

      this.step++;
    }, 155);
  }

  public stopBgm(): void {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
