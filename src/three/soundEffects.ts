class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.75;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0 || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public getVolume(): number {
    return this.volume;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const scaledPeak = Math.max(0.0002, gainPeak * this.volume);
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(scaledPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  public playDiceRoll() {
    for (let i = 0; i < 4; i++) {
      this.playTone(220 + i * 70, 140 + i * 40, 0.055, 'triangle', 0.08, i * 0.055);
    }
  }

  public playStep() {
    this.playTone(320, 180, 0.07, 'sine', 0.08);
  }

  public playSelect() {
    this.playTone(520, 680, 0.09, 'triangle', 0.08);
  }

  public playRoyalShield() {
    this.playTone(440, 660, 0.22, 'triangle', 0.14);
    this.playTone(880, 1320, 0.28, 'sine', 0.1, 0.06);
  }

  public playShieldBlock() {
    this.playTone(920, 260, 0.18, 'square', 0.12);
    this.playTone(580, 1120, 0.22, 'triangle', 0.12, 0.04);
  }

  public playMagicTeleport() {
    this.playTone(360, 1240, 0.28, 'sine', 0.12);
    this.playTone(720, 1680, 0.25, 'triangle', 0.09, 0.12);
  }

  public playTargetMark() {
    this.playTone(620, 260, 0.12, 'sawtooth', 0.07);
    this.playTone(980, 1480, 0.18, 'sine', 0.12, 0.11);
  }

  public playGroundSmash() {
    this.playTone(130, 38, 0.36, 'sawtooth', 0.2);
    this.playTone(90, 32, 0.42, 'triangle', 0.22, 0.02);
  }

  public playShadowEscape() {
    this.playTone(480, 180, 0.24, 'sine', 0.11);
    this.playTone(260, 520, 0.18, 'triangle', 0.08, 0.08);
  }

  public playDiceTrick() {
    this.playTone(480, 720, 0.12, 'triangle', 0.1);
    this.playTone(640, 960, 0.14, 'sine', 0.1, 0.1);
    this.playDiceRoll();
  }

  public playCapture() {
    this.playTone(440, 150, 0.22, 'sawtooth', 0.14);
    this.playTone(660, 880, 0.18, 'triangle', 0.12, 0.12);
  }

  public playTrapTriggered(
    trapType: 'spike_trap' | 'snare_trap' | 'curse_mire' | 'ambush_bomb'
  ) {
    if (trapType === 'ambush_bomb') {
      this.playTone(150, 38, 0.34, 'sawtooth', 0.18);
      this.playTone(95, 30, 0.4, 'triangle', 0.18, 0.03);
    } else if (trapType === 'curse_mire') {
      this.playTone(520, 160, 0.26, 'sine', 0.13);
      this.playTone(280, 110, 0.24, 'triangle', 0.1, 0.08);
    } else if (trapType === 'snare_trap') {
      this.playTone(760, 190, 0.14, 'square', 0.12);
      this.playTone(320, 140, 0.18, 'sawtooth', 0.11, 0.05);
    } else {
      this.playTone(620, 180, 0.18, 'sawtooth', 0.13);
      this.playTone(240, 90, 0.22, 'triangle', 0.12, 0.04);
    }
  }

  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.26, 'triangle', 0.14, idx * 0.11);
    });
  }
}

export const soundEffects = new SoundEffectsEngine();
