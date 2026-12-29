(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});

  class ParticleSystem {
    constructor() {
      this.items = [];
    }

    reset() {
      this.items.length = 0;
    }

    emit(x, y, count, options = {}) {
      const {
        vxMin = -180,
        vxMax = 40,
        vyMin = -220,
        vyMax = -40,
        sizeMin = 2,
        sizeMax = 5,
        lifeMin = 0.25,
        lifeMax = 0.65,
        color = '#90f1ef',
        gravity = 540,
      } = options;

      for (let i = 0; i < count; i++) {
        if (this.items.length > 260) this.items.shift();
        const life = lifeMin + Math.random() * (lifeMax - lifeMin);
        this.items.push({
          x,
          y,
          vx: vxMin + Math.random() * (vxMax - vxMin),
          vy: vyMin + Math.random() * (vyMax - vyMin),
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          life,
          maxLife: life,
          color,
          gravity,
        });
      }
    }

    emitSplash(x, y, intensity = 1) {
      this.emit(x, y, Math.round(10 * intensity), {
        vxMin: -240,
        vxMax: 80,
        vyMin: -280 * intensity,
        vyMax: -60,
        sizeMin: 2.5,
        sizeMax: 6,
        lifeMin: 0.3,
        lifeMax: 0.7,
        color: '#e0fbfc',
        gravity: 680,
      });
    }

    emitSparkle(x, y, color = '#ffe66d') {
      this.emit(x, y, 12, {
        vxMin: -160,
        vxMax: 160,
        vyMin: -160,
        vyMax: 160,
        sizeMin: 2,
        sizeMax: 5,
        lifeMin: 0.25,
        lifeMax: 0.55,
        color,
        gravity: 120,
      });
    }

    update(dt, worldSpeed) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const p = this.items[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.items.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += (p.vx - worldSpeed * 0.25) * dt;
        p.y += p.vy * dt;
      }
    }
  }

  WaveRider.ParticleSystem = ParticleSystem;
})(window);
