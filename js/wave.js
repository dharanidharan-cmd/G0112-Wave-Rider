(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});
  const C = WaveRider.CONSTANTS;

  class WaveSystem {
    constructor() {
      this.scrollDistance = 0;
      this.time = 0;
      this.swellScale = 1;
    }

    reset() {
      this.scrollDistance = 0;
      this.time = 0;
      this.swellScale = 1;
    }

    update(dt, speed) {
      this.time += dt;
      this.scrollDistance += speed * dt;
      // Swell gently intensifies as the run progresses
      this.swellScale = 1 + Math.min(0.45, this.scrollDistance / 32000);
    }

    getHeightAt(screenX) {
      const wx = screenX + this.scrollDistance;
      const amp = this.swellScale;

      const primary = Math.sin(wx * 0.0052) * 58 * amp;
      const secondary = Math.sin(wx * 0.0115 + 1.3) * 24 * amp;
      const ripple = Math.cos(wx * 0.023 - this.time * 2.2) * 8;

      return C.WAVE_BASE_Y + primary + secondary + ripple;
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
