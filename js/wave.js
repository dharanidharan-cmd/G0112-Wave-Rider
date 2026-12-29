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
      this.intensity = 1;
      this.setPhase = 0;
      this.calmTimer = 0;
    }

    activateCalm(duration = C.CALM_WAVE_DURATION) {
      this.calmTimer = duration;
    }

    update(dt, speed, levelConfig = null) {
      const cfg = levelConfig || C.LEVELS[0];
      this.time += dt * cfg.waveSpeedMult;
      this.scrollDistance += speed * dt;
      this.setPhase += dt * 0.28 * cfg.waveSpeedMult;

      if (this.calmTimer > 0) {
        this.calmTimer = Math.max(0, this.calmTimer - dt);
      }

      // Level 3 Final Surfing Challenge surge in the last 28% of the course
      const finalChallengeBoost =
        cfg.id === 3 && this.scrollDistance >= cfg.finishDistance * 0.72 ? 0.28 : 0;

      const setEnvelope = Math.sin(this.setPhase) * 0.18 + Math.sin(this.setPhase * 0.43) * 0.1;
      let targetIntensity = cfg.waveIntensity + setEnvelope + finalChallengeBoost;
      if (this.calmTimer > 0) {
        targetIntensity = 0.46;
      }

      const clamped = Math.max(0.45, Math.min(1.9, targetIntensity));
      this.intensity += (clamped - this.intensity) * Math.min(1, 3.5 * dt);
    }

    getIntensity() {
      return this.intensity;
    }

    getHeightAt(screenX) {
      const wx = screenX + this.scrollDistance;
      const amp = this.intensity;

      const swell = Math.sin(wx * 0.0046 - this.time * 0.65) * 64 * amp;
      const midWave = Math.sin(wx * 0.0108 + this.time * 1.15 + 1.1) * 28 * amp;
      const chop = Math.cos(wx * 0.025 - this.time * 3.1) * (7 + amp * 4);

      return C.WAVE_BASE_Y + swell + midWave + chop;
    }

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
