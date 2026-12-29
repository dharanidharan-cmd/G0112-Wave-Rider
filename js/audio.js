(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.ambienceGain = null;
      this.musicGain = null;
      this.muted = false;
      this.volume = 0.7;
      this.started = false;
      this.musicTimer = null;
      this.musicStep = 0;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = 0.14;
      this.ambienceGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.11;
      this.musicGain.connect(this.masterGain);
    }

    startAfterInteraction() {
      this.init();
      this.resume();
      if (!this.ctx || this.started) return;
      this.started = true;
      this._startOceanAmbience();
      this._startArcadeMusic();
    }

    resume() {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, val));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
      }
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
      }
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    _startOceanAmbience() {
      if (!this.ctx || !this.ambienceGain) return;
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);

      // Brown-ish ocean surf noise
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = data[i];
        data[i] *= 2.4;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;

      // Slow LFO modulating ocean wave swell filter
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.22;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 210;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      noise.connect(filter);
      filter.connect(this.ambienceGain);

      noise.start();
      lfo.start();
    }

    _startArcadeMusic() {
      if (!this.ctx || !this.musicGain || this.musicTimer) return;
      const bassNotes = [110, 110, 130.81, 146.83, 98, 98, 130.81, 164.81];
      const arpNotes = [220, 261.63, 329.63, 392, 329.63, 261.63, 293.66, 392];

      this.musicTimer = global.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.volume <= 0.01) return;

        const now = this.ctx.currentTime;
        const step = this.musicStep % bassNotes.length;
        this.musicStep += 1;

        // Synthwave bass pulse
        const bass = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(bassNotes[step], now);
        bGain.gain.setValueAtTime(0.16, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        bass.connect(bGain);
        bGain.connect(this.musicGain);
        bass.start(now);
        bass.stop(now + 0.2);

        // Arcade lead arp on alternating steps
        if (step % 2 === 0) {
          const arp = this.ctx.createOscillator();
          const aGain = this.ctx.createGain();
          arp.type = 'sine';
          arp.frequency.setValueAtTime(arpNotes[step], now);
          aGain.gain.setValueAtTime(0.08, now);
          aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          arp.connect(aGain);
          aGain.connect(this.musicGain);
          arp.start(now);
          arp.stop(now + 0.17);
        }
      }, 220);
    }

    _playTone({ freq, endFreq, type = 'sine', duration = 0.15, gain = 0.14, delay = 0 }) {
      if (this.muted || !this.ctx || !this.masterGain) return;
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
      amp.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playJump() {
      this._playTone({ freq: 240, endFreq: 560, type: 'triangle', duration: 0.16, gain: 0.16 });
    }

    playSurfWhoosh() {
      this._playTone({ freq: 160, endFreq: 260, type: 'sine', duration: 0.12, gain: 0.07 });
    }

    playFlip() {
      this._playTone({ freq: 380, endFreq: 760, type: 'sine', duration: 0.18, gain: 0.14 });
      this._playTone({ freq: 570, endFreq: 960, type: 'triangle', duration: 0.16, gain: 0.11, delay: 0.05 });
    }

    playOrb(combo = 1) {
      const pitch = 520 + Math.min(combo, 10) * 55;
      this._playTone({ freq: pitch, endFreq: pitch * 1.35, type: 'sine', duration: 0.12, gain: 0.15 });
    }

    playMarker() {
      this._playTone({ freq: 587.33, endFreq: 880, type: 'triangle', duration: 0.13, gain: 0.17 });
      this._playTone({ freq: 880, endFreq: 1174.66, type: 'sine', duration: 0.16, gain: 0.14, delay: 0.06 });
    }

    playSwitch() {
      this._playTone({ freq: 330, endFreq: 660, type: 'sine', duration: 0.15, gain: 0.16 });
      this._playTone({ freq: 660, endFreq: 990, type: 'triangle', duration: 0.22, gain: 0.14, delay: 0.07 });
    }

    playBoost() {
      this._playTone({ freq: 220, endFreq: 880, type: 'sawtooth', duration: 0.28, gain: 0.12 });
      this._playTone({ freq: 440, endFreq: 1120, type: 'triangle', duration: 0.25, gain: 0.12, delay: 0.04 });
    }

    playShield() {
      this._playTone({ freq: 440, endFreq: 660, type: 'sine', duration: 0.14, gain: 0.14 });
      this._playTone({ freq: 660, endFreq: 880, type: 'sine', duration: 0.18, gain: 0.14, delay: 0.08 });
    }

    playHit() {
      this._playTone({ freq: 190, endFreq: 55, type: 'sawtooth', duration: 0.26, gain: 0.2 });
    }

    playGameOver() {
      this._playTone({ freq: 260, endFreq: 110, type: 'sawtooth', duration: 0.3, gain: 0.17 });
      this._playTone({ freq: 180, endFreq: 48, type: 'triangle', duration: 0.45, gain: 0.18, delay: 0.16 });
    }
  }

  WaveRider.SoundEngine = SoundEngine;
})(window);
