class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playSpawn() {
    this.tone(440, 0.09, 'sine', 0.06);
  }

  public playPickup() {
    this.tone(520, 0.06, 'triangle', 0.045);
  }

  public playCombine(isNewDiscovery: boolean) {
    if (isNewDiscovery) {
      this.tone(523.25, 0.14, 'triangle', 0.08, 0);
      this.tone(659.25, 0.16, 'triangle', 0.08, 0.07);
      this.tone(783.99, 0.24, 'sine', 0.09, 0.14);
    } else {
      this.tone(493.88, 0.1, 'sine', 0.06, 0);
      this.tone(587.33, 0.14, 'sine', 0.06, 0.05);
    }
  }

  public playFirstGlobal() {
    this.tone(523.25, 0.15, 'triangle', 0.08, 0);
    this.tone(659.25, 0.15, 'triangle', 0.08, 0.07);
    this.tone(783.99, 0.16, 'triangle', 0.08, 0.14);
    this.tone(1046.5, 0.34, 'sine', 0.1, 0.21);
  }

  public playRemove() {
    this.tone(240, 0.09, 'sine', 0.045);
  }

  public playError() {
    this.tone(180, 0.18, 'sawtooth', 0.04);
  }
}

export const soundFx = new SoundEngine();
