(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});
  const C = WaveRider.CONSTANTS;

  class EntityManager {
    constructor() {
      this.items = [];
      this.spawnTimer = 0.8;
      this.hazardCooldown = 0;
      this.markerTimer = 4.2;
      this.markerIndex = 0;
    }

    reset() {
      this.items.length = 0;
      this.spawnTimer = 0.9;
      this.hazardCooldown = 0;
      this.markerTimer = 3.8;
      this.markerIndex = 0;
    }

    update(dt, speed, wave, difficulty, playerLives, spawnMult = 1) {
      this.spawnTimer -= dt;
      this.hazardCooldown = Math.max(0, this.hazardCooldown - dt);
      this.markerTimer -= dt;

      if (this.markerTimer <= 0) {
        this._spawnMarker(wave);
        this.markerTimer = 5.5 + Math.random() * 2.5;
      }

      if (this.spawnTimer <= 0) {
        this._spawnPattern(wave, difficulty, playerLives);
        const minGap = Math.max(0.62, (1.3 - difficulty * 0.45) * spawnMult);
        const maxGap = Math.max(1.1, (2.1 - difficulty * 0.6) * spawnMult);
        this.spawnTimer = minGap + Math.random() * (maxGap - minGap);
      }

      for (let i = this.items.length - 1; i >= 0; i--) {
        const e = this.items[i];
        e.x -= speed * dt;
        e.age += dt;

        if (e.kind === 'mine' || e.kind === 'buoy') {
          const wy = wave.getHeightAt(e.x);
          e.y = wy + (e.kind === 'mine' ? -10 : -28);
          e.bobOffset = Math.sin(e.age * 4 + e.seed) * 4;
        } else if (e.kind === 'marker') {
          const wy = wave.getHeightAt(e.x);
          e.y = wy - 44;
          e.bobOffset = Math.sin(e.age * 3.2 + e.seed) * 3;
        } else if (e.kind === 'drone') {
          e.x -= 95 * dt;
          e.y = e.baseY + Math.sin(e.age * 5 + e.seed) * 16;
        } else if (e.kind === 'orb' || e.kind === 'shield' || e.kind === 'boostRing') {
          e.y = e.baseY + Math.sin(e.age * 4.5 + e.seed) * 6;
        }

        if (e.x < -120 || e.collected) {
          this.items.splice(i, 1);
        }
      }
    }

    _spawnMarker(wave) {
      this.markerIndex += 1;
      const startX = C.LOGICAL_WIDTH + 90;
      const wy = wave.getHeightAt(startX);
      this.items.push({
        kind: 'marker',
        label: `M${this.markerIndex}`,
        x: startX,
        y: wy - 44,
        radius: 38,
        bobOffset: 0,
        age: 0,
        seed: Math.random() * 6,
        passed: false,
      });
    }

    _spawnPattern(wave, difficulty, playerLives) {
      const startX = C.LOGICAL_WIDTH + 90;
      const roll = Math.random();

      if (roll < 0.42) {
        const count = 4 + Math.floor(Math.random() * 3);
        const arcHeight = 70 + Math.random() * 80;
        for (let i = 0; i < count; i++) {
          const x = startX + i * 48;
          const t = count > 1 ? i / (count - 1) : 0.5;
          const lift = Math.sin(t * Math.PI) * arcHeight + 36;
          const wy = wave.getHeightAt(x);
          this.items.push({
            kind: 'orb',
            x,
            baseY: wy - lift,
            y: wy - lift,
            radius: 13,
            age: 0,
            seed: i * 0.6,
            collected: false,
          });
        }
      } else if (roll < 0.54) {
        const wy = wave.getHeightAt(startX);
        const y = wy - (95 + Math.random() * 65);
        this.items.push({
          kind: 'boostRing',
          x: startX,
          baseY: y,
          y,
          radius: 30,
          age: 0,
          seed: Math.random() * 6,
          collected: false,
        });
      } else if (roll < 0.6 && playerLives < C.MAX_LIVES) {
        const wy = wave.getHeightAt(startX);
        const y = wy - 95;
        this.items.push({
          kind: 'shield',
          x: startX,
          baseY: y,
          y,
          radius: 18,
          age: 0,
          seed: Math.random() * 6,
          collected: false,
        });
      } else if (this.hazardCooldown <= 0) {
        const hazardRoll = Math.random();
        const wy = wave.getHeightAt(startX);

        if (hazardRoll < 0.48) {
          this.items.push({
            kind: 'mine',
            x: startX,
            y: wy - 10,
            radius: 20,
            bobOffset: 0,
            age: 0,
            seed: Math.random() * 6,
            hit: false,
          });
        } else if (hazardRoll < 0.8 || difficulty < 0.25) {
          this.items.push({
            kind: 'buoy',
            x: startX,
            y: wy - 28,
            radius: 22,
            bobOffset: 0,
            age: 0,
            seed: Math.random() * 6,
            hit: false,
          });
        } else {
          const flyY = wy - (130 + Math.random() * 55);
          this.items.push({
            kind: 'drone',
            x: startX,
            baseY: flyY,
            y: flyY,
            radius: 19,
            age: 0,
            seed: Math.random() * 6,
            hit: false,
          });
        }
        this.hazardCooldown = Math.max(0.55, 1.05 - difficulty * 0.35);
      }
    }
  }

  WaveRider.EntityManager = EntityManager;
})(window);
