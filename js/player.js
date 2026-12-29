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
      this.vx = 0;
      this.vy = 0;
      this.angle = 0;
      this.onWave = true;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.invulnTimer = 0;
      this.boostTimer = 0;
      this.lives = C.MAX_LIVES;

      // Energy, Balance & Animation
      this.energy = C.ENERGY_MAX;
      this.balance = 0; // -1 (back tilt) .. 0 (steady) .. +1 (forward tilt)
      this.recoveryFlashTimer = 0;
      this.recoveryCooldown = 0;
      this.animTime = 0;
      this.crouch = 0; // 0..1 knee bend for surfing animation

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

    recoverBalance(audio, wave) {
      if (this.recoveryCooldown > 0) return false;
      this.balance *= 0.15;
      this.recoveryFlashTimer = 0.45;
      this.recoveryCooldown = 0.35;

      // Also stabilize board angle toward the wave slope
      const targetAngle = wave ? wave.getAngleAt(this.x) : 0;
      this.angle += (targetAngle - this.angle) * 0.65;

      if (audio) audio.playShield();
      return true;
    }

    addEnergy(amount) {
      this.energy = Math.min(C.ENERGY_MAX, this.energy + amount);
    }

    update(dt, input, wave, particles, audio, callbacks, highParticles = true) {
      this.animTime += dt;
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
      if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      if (this.recoveryFlashTimer > 0) this.recoveryFlashTimer = Math.max(0, this.recoveryFlashTimer - dt);
      if (this.recoveryCooldown > 0) this.recoveryCooldown = Math.max(0, this.recoveryCooldown - dt);

      this.addEnergy(C.ENERGY_PASSIVE_REGEN * dt);

      // Smooth directional acceleration & deceleration (ArrowLeft/Right or A/D)
      const hDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const accelScale = this.onWave ? 1 : 0.65;
      if (hDir !== 0) {
        this.vx += hDir * C.PLAYER_ACCEL * accelScale * dt;
      } else {
        this.vx -= this.vx * Math.min(1, C.PLAYER_DRAG * dt);
        if (Math.abs(this.vx) < 4) this.vx = 0;
      }
      this.vx = Math.max(-C.PLAYER_MAX_VX, Math.min(C.PLAYER_MAX_VX, this.vx));
      this.x += this.vx * dt;

      // Keep player strictly inside horizontal playable area
      if (this.x <= C.PLAYER_MIN_X) {
        this.x = C.PLAYER_MIN_X;
        if (this.vx < 0) this.vx = 0;
      } else if (this.x >= C.PLAYER_MAX_X) {
        this.x = C.PLAYER_MAX_X;
        if (this.vx > 0) this.vx = 0;
      }

      const waveY = wave.getHeightAt(this.x);
      const waveAngle = wave.getAngleAt(this.x);
      const slope = wave.getSlopeAt(this.x);

      // Update balance (-1..1) from wave slope, directional lean, and recovery state
      const leanFactor = (this.vx / C.PLAYER_MAX_VX) * 0.48;
      const targetBalance = this.onWave
        ? Math.max(-1, Math.min(1, slope * 1.45 + leanFactor))
        : Math.max(-1, Math.min(1, Math.sin(this.angle - waveAngle)));
      const balanceResponsiveness = this.recoveryFlashTimer > 0 ? 18 : 8;
      this.balance += (targetBalance - this.balance) * Math.min(1, balanceResponsiveness * dt);

      // Smooth surfing crouch animation (deepens when carving/diving)
      const targetCrouch = input.dive
        ? 1.0
        : this.onWave
        ? 0.35 + 0.2 * Math.sin(this.animTime * 6.5) + Math.abs(slope) * 0.35
        : 0.65;
      this.crouch += (Math.min(1, targetCrouch) - this.crouch) * Math.min(1, 12 * dt);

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
        const speedLean = (this.vx / C.PLAYER_MAX_VX) * 0.14;
        this.angle += (waveAngle + speedLean - this.angle) * Math.min(1, 16 * dt);

        if (highParticles && Math.random() < 0.72) {
          particles.emit(this.x - 20, waveY - 2, 1, {
            vxMin: -200,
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

        // Keep player inside upper playable vertical bound
        if (this.y < C.PLAYER_MIN_Y) {
          this.y = C.PLAYER_MIN_Y;
          if (this.vy < 0) this.vy = 0;
        }

        let spinDir = 0;
        if (input.left) spinDir = -1;
        else if (input.right) spinDir = 1;
        else if (input.dive) spinDir = 1;

        if (spinDir !== 0 && this.recoveryFlashTimer <= 0) {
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
          const targetAngle = Math.max(-0.55, Math.min(0.55, this.vy * 0.00065 + (this.vx / C.PLAYER_MAX_VX) * 0.15));
          this.angle += (targetAngle - this.angle) * Math.min(1, 5 * dt);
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

      // Update scarf / hair trail attached to surfer neck/head in world space
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      const crouchOffset = this.crouch * 6;
      const localX = -2;
      const localY = -24 + crouchOffset;
      const anchorX = this.x + localX * cos - localY * sin;
      const anchorY = this.y + localX * sin + localY * cos;

      this.trail.unshift({ x: anchorX, y: anchorY });
      if (this.trail.length > 14) this.trail.pop();
      for (let i = 1; i < this.trail.length; i++) {
        this.trail[i].x -= 11;
        this.trail[i].y += Math.sin(this.animTime * 14 + i * 0.7) * 0.9;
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
