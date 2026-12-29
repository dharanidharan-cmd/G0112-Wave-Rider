(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});
  const C = WaveRider.CONSTANTS;

  class WaveSystem {
    constructor() {
      this.reset();
    }

    reset() {
      this.scrollDistance = 0;
      this.time = 0;
      this.intensity = 1; // 0.7 (calm) .. 1.75 (intense storm swell)
      this.setPhase = 0;
    }

    update(dt, speed, level = 1) {
      this.time += dt;
      this.scrollDistance += speed * dt;
      this.setPhase += dt * 0.28;

      // Wave intensity rises with level and pulses naturally in wave sets
      const baseIntensity = 0.92 + Math.min(0.65, (level - 1) * 0.09);
      const setEnvelope = Math.sin(this.setPhase) * 0.22 + Math.sin(this.setPhase * 0.43) * 0.12;
      this.intensity = Math.max(0.72, Math.min(1.85, baseIntensity + setEnvelope));
    }

    getIntensity() {
      return this.intensity;
    }

    // Main foreground wave with 3 independent speeds & heights
    getHeightAt(screenX) {
      const wx = screenX + this.scrollDistance;
      const amp = this.intensity;

      // 1. Long rolling ocean swell (slow independent phase)
      const swell = Math.sin(wx * 0.0046 - this.time * 0.65) * 64 * amp;
      // 2. Mid-frequency carving wave (faster independent speed)
      const midWave = Math.sin(wx * 0.0108 + this.time * 1.15 + 1.1) * 28 * amp;
      // 3. Fast surface chop & ripple
      const chop = Math.cos(wx * 0.025 - this.time * 3.1) * (7 + amp * 4);

      return C.WAVE_BASE_Y + swell + midWave + chop;
    }

    // Background distant wave layer (different height & speed)
    getBackWaveHeightAt(screenX) {
      const wx = screenX + this.scrollDistance * 0.55;
      const amp = 0.75 + this.intensity * 0.35;
      return (
        C.WAVE_BASE_Y -
        36 +
        Math.sin(wx * 0.0038 - this.time * 0.4) * 34 * amp +
        Math.cos(wx * 0.009 + this.time * 0.7) * 14 * amp
      );
    }

    // Mid-ground wave layer (intermediate height & speed)
    getMidWaveHeightAt(screenX) {
      const wx = screenX + this.scrollDistance * 0.8;
      const amp = 0.85 + this.intensity * 0.4;
      return (
        C.WAVE_BASE_Y -
        14 +
        Math.sin(wx * 0.0052 + this.time * 0.5 + 2.1) * 44 * amp +
        Math.sin(wx * 0.013 - this.time * 1.5) * 16 * amp
      );
    }

    // Vertical velocity of the wave surface itself (for natural crest launch)
    getSurfaceVelocityY(screenX) {
      const wx = screenX + this.scrollDistance;
      const amp = this.intensity;
      const dSwell = -0.65 * Math.cos(wx * 0.0046 - this.time * 0.65) * 64 * amp;
      const dMid = 1.15 * Math.cos(wx * 0.0108 + this.time * 1.15 + 1.1) * 28 * amp;
      const dChop = 3.1 * Math.sin(wx * 0.025 - this.time * 3.1) * (7 + amp * 4);
      return dSwell + dMid + dChop;
    }

    getSlopeAt(screenX) {
      const eps = 4;
      const y1 = this.getHeightAt(screenX - eps);
      const y2 = this.getHeightAt(screenX + eps);
      return (y2 - y1) / (eps * 2);
    }

    getAngleAt(screenX) {
      return Math.atan(this.getSlopeAt(screenX));
    }
  }

  WaveRider.WaveSystem = WaveSystem;
})(window);
