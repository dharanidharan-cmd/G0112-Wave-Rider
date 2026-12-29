(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});
  const C = WaveRider.CONSTANTS;

  class EntityManager {
    constructor() {
      this.items = [];
      this.spawnTimer = 0.8;
      this.hazardCooldown = 0;
      this.markerTimer = 2.0;
      this.switchTimer = 6.5;
      this.markerIndex = 0;
      this.finishSpawned = false;
    }

    reset() {
      this.items.length = 0;
      this.spawnTimer = 0.9;
      this.hazardCooldown = 0;
      this.markerTimer = 1.8;
      this.switchTimer = 5.5;
      this.markerIndex = 0;
      this.finishSpawned = false;
    }

    update(dt, speed, wave, difficulty, playerLives, spawnMult = 1, levelConfig = null) {
      const cfg = levelConfig || C.LEVELS[0];
      this.spawnTimer -= dt;
      this.hazardCooldown = Math.max(0, this.hazardCooldown - dt);
      this.markerTimer -= dt;
      this.switchTimer -= dt;

      if (this.markerTimer <= 0 && !this.finishSpawned) {
        this._spawnMarker(wave);
        this.markerTimer = cfg.id === 1 ? 2.1 + Math.random() * 0.9 : 2.3 + Math.random() * 1.2;
      }

      if (this.switchTimer <= 0 && !this.finishSpawned) {
        this._spawnSwitch(wave);
        this.switchTimer = cfg.switchesGoal > 0 ? 6.2 + Math.random() * 2.5 : 9.5 + Math.random() * 3.0;
      }

      if (this.spawnTimer <= 0 && !this.finishSpawned) {
        this._spawnPattern(wave, difficulty, playerLives, cfg);
        const minGap = Math.max(0.6, (1.35 - difficulty * 0.45) * spawnMult);
        const maxGap = Math.max(1.05, (2.15 - difficulty * 0.6) * spawnMult);
        this.spawnTimer = minGap + Math.random() * (maxGap - minGap);
      }

      for (let i = this.items.length - 1; i >= 0; i--) {
        const e = this.items[i];
        e.x -= speed * dt;
        e.age += dt;

        if (e.kind === 'mine' || e.kind === 'buoy' || e.kind === 'rock' || e.kind === 'barrier') {
          const wy = wave.getHeightAt(e.x);
          const yOffset = e.kind === 'mine' ? -10 : e.kind === 'rock' ? -14 : -26;
          e.y = Math.max(C.PLAYER_MIN_Y + 60, Math.min(C.LOGICAL_HEIGHT - 60, wy + yOffset));
          e.bobOffset = Math.sin(e.age * 4 + e.seed) * (e.kind === 'rock' ? 2 : 4);
        } else if (e.kind === 'debris') {
          const wy = wave.getHeightAt(e.x);
          e.y = Math.max(C.PLAYER_MIN_Y + 60, Math.min(C.LOGICAL_HEIGHT - 60, wy - 4));
          e.bobOffset = Math.sin(e.age * 5 + e.seed) * 3;
          e.tilt = wave.getAngleAt(e.x) * 0.8 + Math.sin(e.age * 3 + e.seed) * 0.08;
        } else if (e.kind === 'dangerZone') {
          const wy = wave.getHeightAt(e.x);
          e.y = Math.max(C.PLAYER_MIN_Y + 60, Math.min(C.LOGICAL_HEIGHT - 50, wy + 2));
        } else if (e.kind === 'marker') {
          const wy = wave.getHeightAt(e.x);
          e.rotation += 2.4 * dt;
          e.bobOffset = Math.sin(e.age * 4.2 + e.seed) * 10;
          e.y = wy - e.floatHeight + e.bobOffset;
        } else if (e.kind === 'switch') {
          const wy = wave.getHeightAt(e.x);
          e.bobOffset = Math.sin(e.age * 4 + e.seed) * 7;
          e.y = wy - e.floatHeight + e.bobOffset;
        } else if (e.kind === 'finishLine') {
          const wy = wave.getHeightAt(e.x);
          e.y = wy;
        } else if (e.kind === 'drone') {
          e.x -= (cfg.id === 3 ? 130 : 95) * dt;
          e.y = e.baseY + Math.sin(e.age * 5 + e.seed) * 16;
        } else if (
          e.kind === 'orb' ||
          e.kind === 'shield' ||
          e.kind === 'boostRing' ||
          e.kind === 'balanceShield' ||
          e.kind === 'energyCell'
        ) {
          e.y = e.baseY + Math.sin(e.age * 4.5 + e.seed) * 6;
        }

        if (e.x < -160 || e.collected) {
          this.items.splice(i, 1);
        }
      }
    }

    spawnMarkerCluster(wave) {
      const startX = C.PLAYER_DEFAULT_X + 320;
      for (let i = 0; i < 4; i++) {
        this.markerIndex += 1;
        const x = startX + i * 90;
        const wy = wave.getHeightAt(x);
        const floatHeight = 52 + (i % 2) * 32;
        this.items.push({
          kind: 'marker',
          label: `M${this.markerIndex}`,
          x,
          y: wy - floatHeight,
          floatHeight,
          radius: 24,
          rotation: i * 0.6,
          bobOffset: 0,
          age: 0,
          seed: i,
          collected: false,
        });
      }
    }

    spawnFinishLine(wave) {
      if (this.finishSpawned) return;
      this.finishSpawned = true;
      const startX = C.LOGICAL_WIDTH + 140;
      const wy = wave.getHeightAt(startX);
      this.items.push({
        kind: 'finishLine',
        x: startX,
        y: wy,
        radius: 56,
        age: 0,
        collected: false,
      });
    }

    _spawnMarker(wave) {
      this.markerIndex += 1;
      const startX = C.LOGICAL_WIDTH + 90;
      const wy = wave.getHeightAt(startX);
      const floatHeight = 36 + Math.random() * 78;
      this.items.push({
        kind: 'marker',
        label: `M${this.markerIndex}`,
        x: startX,
        y: wy - floatHeight,
        floatHeight,
        radius: 24,
        rotation: Math.random() * Math.PI * 2,
        bobOffset: 0,
        age: 0,
        seed: Math.random() * 6,
        collected: false,
      });
    }

    _spawnSwitch(wave) {
      const types = ['calm', 'speed', 'spawn'];
      const switchType = types[Math.floor(Math.random() * types.length)];
      const startX = C.LOGICAL_WIDTH + 100;
      const wy = wave.getHeightAt(startX);
      const floatHeight = 58 + Math.random() * 44;
      this.items.push({
        kind: 'switch',
        switchType,
        x: startX,
        y: wy - floatHeight,
        floatHeight,
        radius: 26,
        bobOffset: 0,
        age: 0,
        seed: Math.random() * 6,
        collected: false,
      });
    }

    _spawnPattern(wave, difficulty, playerLives, cfg) {
      const startX = C.LOGICAL_WIDTH + 90;
      const roll = Math.random();

      if (roll < 0.36) {
        const count = 4 + Math.floor(Math.random() * 3);
        const arcHeight = 70 + Math.random() * 75;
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
      } else if (roll < 0.46) {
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
      } else if (roll < 0.56) {
        const wy = wave.getHeightAt(startX);
        const y = wy - (80 + Math.random() * 60);
        const powerKind = Math.random() < 0.5 ? 'balanceShield' : 'energyCell';
        this.items.push({
          kind: powerKind,
          x: startX,
          baseY: y,
          y,
          radius: 19,
          age: 0,
          seed: Math.random() * 6,
          collected: false,
        });
      } else if (roll < 0.62 && playerLives < C.MAX_LIVES) {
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
        const minGap = cfg.id === 3 ? 310 : cfg.id === 2 ? 360 : 440;
        const tooClose = this.items.some(
          (item) =>
            (item.kind === 'rock' ||
              item.kind === 'debris' ||
              item.kind === 'barrier' ||
              item.kind === 'dangerZone' ||
              item.kind === 'mine' ||
              item.kind === 'buoy' ||
              item.kind === 'drone') &&
            item.x > startX - minGap
        );
        if (tooClose) return;

        const allowed = cfg.allowedHazards || ['rock', 'debris'];
        const chosen = allowed[Math.floor(Math.random() * allowed.length)];
        const wy = Math.max(C.PLAYER_MIN_Y + 80, Math.min(C.LOGICAL_HEIGHT - 70, wave.getHeightAt(startX)));

        if (chosen === 'rock') {
          this.items.push({ kind: 'rock', x: startX, y: wy - 14, radius: 22, bobOffset: 0, age: 0, seed: Math.random() * 6, hit: false });
        } else if (chosen === 'debris') {
          this.items.push({ kind: 'debris', x: startX, y: wy - 4, halfW: 32, halfH: 9, tilt: 0, bobOffset: 0, age: 0, seed: Math.random() * 6, hit: false });
        } else if (chosen === 'barrier') {
          this.items.push({ kind: 'barrier', x: startX, y: wy - 26, halfW: 16, halfH: 26, bobOffset: 0, age: 0, seed: Math.random() * 6, hit: false });
        } else if (chosen === 'dangerZone') {
          this.items.push({ kind: 'dangerZone', x: startX, y: wy + 2, halfW: 78 + Math.random() * 28, halfH: 18, age: 0, seed: Math.random() * 6 });
        } else if (chosen === 'mine') {
          this.items.push({ kind: 'mine', x: startX, y: wy - 10, radius: 20, bobOffset: 0, age: 0, seed: Math.random() * 6, hit: false });
        } else if (chosen === 'drone') {
          const flyY = Math.max(C.PLAYER_MIN_Y + 45, wy - (130 + Math.random() * 55));
          this.items.push({ kind: 'drone', x: startX, baseY: flyY, y: flyY, radius: 19, age: 0, seed: Math.random() * 6, hit: false });
        }
        this.hazardCooldown = Math.max(0.5, (cfg.id === 1 ? 1.4 : cfg.id === 2 ? 0.95 : 0.72) - difficulty * 0.2);
      }
    }
  }

  WaveRider.EntityManager = EntityManager;
})(window);
