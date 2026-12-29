(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});
  const C = WaveRider.CONSTANTS;

  class Player {
    constructor() {
      this.trail = [];
      this.reset();
    }

    reset() {
      this.x = C.PLAYER_DEFAULT_X;
      this.y = C.WAVE_BASE_Y - 14;
      this.vy = 0;
      this.angle = 0;
      this.onWave = true;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.invulnTimer = 0;
      this.boostTimer = 0;
      this.lives = C.MAX_LIVES;

      // Energy & Balance
      this.energy = C.ENERGY_MAX;
      this.balance = 0; // -1 (back tilt) .. 0 (steady) .. +1 (forward tilt)

      // Trick tracking
      this.airRotation = 0;
      this.flipsThisJump = 0;
      this.totalFlips = 0;
      this.trail.length = 0;
    }

    queueJump() {
      this.jumpBufferTimer = C.JUMP_BUFFER_TIME;
    }

    activateBoost() {
      this.boostTimer = C.BOOST_DURATION;
    }

    tryEnergyBoost(audio) {
      if (this.energy >= C.ENERGY_BOOST_COST && this.boostTimer < 0.8) {
        this.energy = Math.max(0, this.energy - C.ENERGY_BOOST_COST);
        this.activateBoost();
        audio.playBoost();
        return true;
      }
      return false;
    }

    addEnergy(amount) {
      this.energy = Math.min(C.ENERGY_MAX, this.energy + amount);
    }

    update(dt, input, wave, particles, audio, callbacks, highParticles = true) {
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
      if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

      // Passive energy regen while riding smoothly
      this.addEnergy(C.ENERGY_PASSIVE_REGEN * dt);

      // Horizontal trim (A/D or Left/Right)
      const hMove = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (this.onWave || (!input.left && !input.right)) {
        this.x += hMove * 240 * dt;
      } else {
        this.x += hMove * 140 * dt;
      }
      this.x = Math.max(C.PLAYER_MIN_X, Math.min(C.PLAYER_MAX_X, this.x));

      const waveY = wave.getHeightAt(this.x);
      const waveAngle = wave.getAngleAt(this.x);
      const slope = wave.getSlopeAt(this.x);

      // Update balance indicator (-1..1)
      const targetBalance = this.onWave
        ? Math.max(-1, Math.min(1, slope * 1.45 + hMove * 0.45))
        : Math.max(-1, Math.min(1, Math.sin(this.angle - waveAngle)));
      this.balance += (targetBalance - this.balance) * Math.min(1, 9 * dt);

      if (this.onWave) {
        this.coyoteTimer = C.COYOTE_TIME;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        const crestBonus = slope < -0.15 ? C.CREST_LAUNCH_BONUS * Math.min(1.4, -slope * 2.2) : 0;
        this.vy = C.JUMP_VELOCITY - crestBonus;
        this.onWave = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.airRotation = 0;
        this.flipsThisJump = 0;
        if (highParticles) particles.emitSplash(this.x - 10, waveY, 1.1);
        audio.playJump();
      }

      if (this.onWave) {
        this.y = waveY - 12;
        this.vy = 0;
        this.angle += (waveAngle - this.angle) * Math.min(1, 18 * dt);

        if (highParticles && Math.random() < 0.7) {
          particles.emit(this.x - 18, waveY - 2, 1, {
            vxMin: -190,
            vxMax: -70,
            vyMin: -95,
            vyMax: -20,
            sizeMin: 2,
            sizeMax: 4.5,
            lifeMin: 0.18,
            lifeMax: 0.36,
            color: this.boostTimer > 0 ? '#ffe66d' : '#90f1ef',
            gravity: 420,
          });
        }
      } else {
        const gravMult = input.dive ? C.DIVE_GRAVITY_MULT : 1;
        this.vy += C.GRAVITY * gravMult * dt;
        this.y += this.vy * dt;

        let spinDir = 0;
        if (input.left) spinDir = -1;
        else if (input.right) spinDir = 1;
        else if (input.dive) spinDir = 1;

        if (spinDir !== 0) {
          const dRot = spinDir * C.FLIP_SPEED * dt;
          this.angle += dRot;
          this.airRotation += Math.abs(dRot);

          const completed = Math.floor((this.airRotation + 0.55) / (Math.PI * 2));
          if (completed > this.flipsThisJump) {
            this.flipsThisJump = completed;
            audio.playFlip();
            callbacks.onMidAirFlip(this.flipsThisJump);
          }
        } else {
          const targetAngle = Math.max(-0.6, Math.min(0.6, this.vy * 0.0007));
          this.angle += (targetAngle - this.angle) * Math.min(1, 4 * dt);
        }

        if (this.y >= waveY - 12 && this.vy > 0) {
          this.y = waveY - 12;
          this.onWave = true;

          let diff = (this.angle - waveAngle) % (Math.PI * 2);
          if (diff > Math.PI) diff -= Math.PI * 2;
          if (diff < -Math.PI) diff += Math.PI * 2;

          const cleanLanding = Math.abs(diff) < 1.05;
          if (highParticles) particles.emitSplash(this.x, waveY, input.dive ? 1.5 : 1.0);

          if (this.flipsThisJump > 0) {
            if (cleanLanding) {
              this.totalFlips += this.flipsThisJump;
              this.addEnergy(25 * this.flipsThisJump);
              this.activateBoost();
              callbacks.onCleanFlipLand(this.flipsThisJump);
            } else {
              callbacks.onRoughLanding();
            }
          } else if (input.dive && slope > 0.12) {
            this.boostTimer = Math.max(this.boostTimer, 1.1);
            this.addEnergy(12);
            callbacks.onSlamBoost();
          }

          this.vy = 0;
          this.angle = waveAngle;
          this.airRotation = 0;
          this.flipsThisJump = 0;
        }
      }

      this.trail.unshift({ x: this.x - 14, y: this.y - 10 });
      if (this.trail.length > 14) this.trail.pop();
      for (let i = 1; i < this.trail.length; i++) {
        this.trail[i].x -= 12;
      }
    }

    takeDamage() {
      if (this.invulnTimer > 0 || this.boostTimer > 0) return false;
      this.lives -= 1;
      this.invulnTimer = 1.6;
      return true;
    }
  }

  WaveRider.Player = Player;
})(window);
