(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }

    resume() {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _playTone({ freq, endFreq, type = 'sine', duration = 0.15, gain = 0.14, delay = 0 }) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(amp);
      amp.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playJump() {
      this._playTone({ freq: 240, endFreq: 560, type: 'triangle', duration: 0.16, gain: 0.14 });
    }

    playFlip() {
      this._playTone({ freq: 380, endFreq: 760, type: 'sine', duration: 0.18, gain: 0.12 });
      this._playTone({ freq: 570, endFreq: 960, type: 'triangle', duration: 0.16, gain: 0.09, delay: 0.05 });
    }

    playOrb(combo = 1) {
      const pitch = 520 + Math.min(combo, 10) * 55;
      this._playTone({ freq: pitch, endFreq: pitch * 1.35, type: 'sine', duration: 0.12, gain: 0.13 });
    }

    playBoost() {
      this._playTone({ freq: 220, endFreq: 880, type: 'sawtooth', duration: 0.28, gain: 0.1 });
      this._playTone({ freq: 440, endFreq: 1120, type: 'triangle', duration: 0.25, gain: 0.1, delay: 0.04 });
    }

    playShield() {
      this._playTone({ freq: 440, endFreq: 660, type: 'sine', duration: 0.14, gain: 0.12 });
      this._playTone({ freq: 660, endFreq: 880, type: 'sine', duration: 0.18, gain: 0.12, delay: 0.08 });
    }

    playHit() {
      this._playTone({ freq: 190, endFreq: 55, type: 'sawtooth', duration: 0.26, gain: 0.18 });
    }

    playGameOver() {
      this._playTone({ freq: 260, endFreq: 110, type: 'sawtooth', duration: 0.3, gain: 0.15 });
      this._playTone({ freq: 180, endFreq: 48, type: 'triangle', duration: 0.45, gain: 0.16, delay: 0.16 });
    }
  }

  WaveRider.SoundEngine = SoundEngine;
})(window);
