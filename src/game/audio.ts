// Warm pentatonic frequencies (Hz) for ascending merge chimes.
const MERGE_SCALE_HZ = [
  329.63, // E4
  392.0,  // G4
  440.0,  // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  987.77, // B5
  1174.66 // D6
];

const MASTER_VOLUME = 0.65;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private paused = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.paused) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  public suspend(): void {
    this.paused = true;
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public resume(): void {
    this.paused = false;
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      void this.ctx.resume();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        this.ctx = new AudioCtor();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = MASTER_VOLUME;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  private canPlay(): AudioContext | null {
    if (this.muted || this.paused) return null;
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startOffset: number,
    duration: number,
    peakGain: number
  ): void {
    const start = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, start);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        start + duration
      );
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + Math.min(0.014, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(this.masterGain ?? ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.015);
  }

  public playPickup(): void {
    const ctx = this.canPlay();
    if (!ctx) return;
    this.tone(ctx, 'sine', 350, 560, 0, 0.06, 0.08);
    this.tone(ctx, 'triangle', 700, 880, 0.01, 0.04, 0.035);
  }

  public playPlace(): void {
    const ctx = this.canPlay();
    if (!ctx) return;
    this.tone(ctx, 'triangle', 270, 165, 0, 0.07, 0.09);
    this.tone(ctx, 'sine', 420, 290, 0, 0.035, 0.035);
  }

  public playSwap(): void {
    const ctx = this.canPlay();
    if (!ctx) return;
    this.tone(ctx, 'triangle', 320, 440, 0, 0.055, 0.065);
    this.tone(ctx, 'triangle', 460, 340, 0.045, 0.065, 0.065);
  }

  public playSpawn(): void {
    const ctx = this.canPlay();
    if (!ctx) return;
    // Slight organic pitch variation so rapid spawning sounds musical
    const jitter = 0.94 + Math.random() * 0.12;
    this.tone(ctx, 'sine', 300 * jitter, 510 * jitter, 0, 0.075, 0.075);
    this.tone(ctx, 'triangle', 600 * jitter, 760 * jitter, 0.018, 0.055, 0.03);
  }

  public playMerge(resultingTier: number): void {
    const ctx = this.canPlay();
    if (!ctx) return;

    const idx = Math.max(0, Math.min(MERGE_SCALE_HZ.length - 1, resultingTier - 2));
    const base = MERGE_SCALE_HZ[idx];

    // Warm marimba pop + harmonic fifth + high sparkle
    this.tone(ctx, 'triangle', base * 0.9, base, 0, 0.24, 0.13);
    this.tone(ctx, 'sine', base * 1.5, base * 1.5, 0.025, 0.26, 0.075);
    this.tone(ctx, 'sine', base * 2, base * 2.02, 0.055, 0.18, 0.035);
  }

  public playAutoMerge(resultingTier: number): void {
    const ctx = this.canPlay();
    if (!ctx) return;

    const idx = Math.max(0, Math.min(MERGE_SCALE_HZ.length - 1, resultingTier - 2));
    const base = MERGE_SCALE_HZ[idx];
    this.tone(ctx, 'sine', base, base * 1.01, 0, 0.2, 0.075);
    this.tone(ctx, 'sine', base * 1.5, base * 1.5, 0.035, 0.18, 0.045);
  }

  public playNewTier(): void {
    const ctx = this.canPlay();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      const delay = i * 0.058;
      this.tone(ctx, 'triangle', freq, freq, delay, 0.34, 0.095);
      this.tone(ctx, 'sine', freq * 2, freq * 2, delay + 0.01, 0.2, 0.028);
    });
  }

  public playDiscard(): void {
    const ctx = this.canPlay();
    if (!ctx) return;
    this.tone(ctx, 'sine', 330, 145, 0, 0.11, 0.075);
  }

  public playServe(): void {
    const ctx = this.canPlay();
    if (!ctx) return;

    // Café counter bell + sparkling coin cascade
    this.tone(ctx, 'sine', 987.77, 987.77, 0, 0.17, 0.105);
    this.tone(ctx, 'sine', 1318.51, 1318.51, 0.05, 0.24, 0.115);
    this.tone(ctx, 'sine', 1567.98, 1567.98, 0.1, 0.26, 0.07);
    this.tone(ctx, 'triangle', 1975.53, 1975.53, 0.145, 0.22, 0.04);
  }

  public playCollectOffline(): void {
    const ctx = this.canPlay();
    if (!ctx) return;

    const notes = [659.25, 783.99, 987.77, 1318.51, 1567.98];
    notes.forEach((freq, i) => {
      this.tone(ctx, 'sine', freq, freq, i * 0.055, 0.26, 0.09);
    });
  }

  public playWrongDrop(): void {
    const ctx = this.canPlay();
    if (!ctx) return;
    this.tone(ctx, 'triangle', 225, 175, 0, 0.075, 0.075);
    this.tone(ctx, 'triangle', 180, 135, 0.07, 0.09, 0.07);
  }

  public playUpgrade(): void {
    const ctx = this.canPlay();
    if (!ctx) return;

    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((freq, i) => {
      this.tone(ctx, 'triangle', freq, freq, i * 0.042, 0.23, 0.09);
    });
  }

  public playShopToggle(opening: boolean): void {
    const ctx = this.canPlay();
    if (!ctx) return;
    if (opening) {
      this.tone(ctx, 'sine', 360, 520, 0, 0.055, 0.055);
    } else {
      this.tone(ctx, 'sine', 460, 320, 0, 0.055, 0.05);
    }
  }
}

export const soundEngine = new SoundEngine();
