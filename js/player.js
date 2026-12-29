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
      this.balanceProtectTimer = 0;
      this.lives = C.MAX_LIVES;

      // Energy, Balance (0..100), Wave Momentum & Animation
      this.energy = C.ENERGY_MAX;
      this.balance = 100; // 0 (wipeout) .. 100 (perfect stability)
      this.balanceTilt = 0; // -1 (back tilt) .. 0 (steady) .. +1 (forward tilt)
      this.wipeoutTimer = 0; // > 0 during wipeout tumble + recovery animation
      this.waveMomentum = 0; // -120..+310 forward wave-riding momentum
      this.recoveryFlashTimer = 0;
      this.recoveryCooldown = 0;
      this.collisionAnimTimer = 0;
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
      if (this.recoveryCooldown > 0 || this.wipeoutTimer > 0) return false;
      if (this.energy < C.ENERGY_RECOVERY_COST) return false;
      this.energy = Math.max(0, this.energy - C.ENERGY_RECOVERY_COST);
      this.balance = Math.min(100, this.balance + 28);
      this.balanceTilt *= 0.15;
      this.recoveryFlashTimer = 0.45;
      this.recoveryCooldown = 0.35;

      const targetAngle = wave ? wave.getAngleAt(this.x) : 0;
      this.angle += (targetAngle - this.angle) * 0.65;

      if (audio) audio.playShield();
      return true;
    }

    addEnergy(amount) {
      this.energy = Math.min(C.ENERGY_MAX, this.energy + amount);
    }

    update(dt, input, wave, particles, audio, callbacks, highParticles = true, levelConfig = null) {
      const cfg = levelConfig || C.LEVELS[0];
      this.animTime += dt;
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
      if (this.balanceProtectTimer > 0) this.balanceProtectTimer = Math.max(0, this.balanceProtectTimer - dt);
      if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      if (this.recoveryFlashTimer > 0) this.recoveryFlashTimer = Math.max(0, this.recoveryFlashTimer - dt);
      if (this.recoveryCooldown > 0) this.recoveryCooldown = Math.max(0, this.recoveryCooldown - dt);
      if (this.collisionAnimTimer > 0) this.collisionAnimTimer = Math.max(0, this.collisionAnimTimer - dt);

      // Handle active wipeout + recovery animation
      if (this.wipeoutTimer > 0) {
        this.wipeoutTimer = Math.max(0, this.wipeoutTimer - dt);
        const waveY = wave.getHeightAt(this.x);
        const waveAngle = wave.getAngleAt(this.x);
        this.onWave = true;
        this.y = waveY - 10;
        this.vy = 0;
        this.waveMomentum *= Math.max(0, 1 - 4 * dt);

        if (this.wipeoutTimer > 0.7) {
          this.angle += 9.5 * dt;
          if (highParticles && Math.random() < 0.65) {
            particles.emitSplash(this.x, waveY, 0.8);
          }
        } else {
          this.angle += (waveAngle - this.angle) * Math.min(1, 10 * dt);
          this.balance = Math.min(80, this.balance + 115 * dt);
          this.balanceTilt *= Math.max(0, 1 - 8 * dt);
        }

        if (this.wipeoutTimer === 0) {
          this.balance = 80;
          this.balanceTilt = 0;
          this.recoveryFlashTimer = 0.45;
        }
        return;
      }

      const slopeNow = wave.getSlopeAt(this.x);
      const intensityNow = wave.getIntensity ? wave.getIntensity() : 1;

      // Energy drains during difficult surfing (steep waves, high intensity, diving) & regenerates in safe calm areas
      const difficultSurf = intensityNow > 1.15 || Math.abs(slopeNow) > 0.24 || input.dive;
      if (difficultSurf) {
        const drain = (3.2 + Math.max(0, intensityNow - 1) * 5.5 + Math.abs(slopeNow) * 8) * cfg.energyDrainMult;
        this.energy = Math.max(0, this.energy - drain * dt);
      } else if (this.onWave && this.balance >= 50) {
        const calmBonus = wave.calmTimer > 0 ? 1.8 : 1.0;
        this.addEnergy(C.ENERGY_SAFE_REGEN * calmBonus * dt);
      }

      if (this.energy <= 0 && callbacks && callbacks.onEnergyEmpty) {
        callbacks.onEnergyEmpty();
        return;
      }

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
      const waveIntensity = wave.getIntensity ? wave.getIntensity() : 1;

      // Update balanceTilt (-1..1) from wave slope, directional lean, and recovery state
      const leanFactor = (this.vx / C.PLAYER_MAX_VX) * 0.48;
      const targetTilt = this.onWave
        ? Math.max(-1, Math.min(1, slope * 1.45 + leanFactor))
        : Math.max(-1, Math.min(1, Math.sin(this.angle - waveAngle)));
      const tiltResponsiveness = this.recoveryFlashTimer > 0 ? 18 : 8;
      this.balanceTilt += (targetTilt - this.balanceTilt) * Math.min(1, tiltResponsiveness * dt);

      // Update 0..100 balanceScore based on wave intensity, steepness, and directional correction
      if (this.balanceProtectTimer > 0) {
        this.balance = Math.min(100, this.balance + 18 * dt);
      } else if (this.onWave) {
        const instability =
          Math.max(0, (waveIntensity - 0.85) * 14 + Math.abs(slope) * 26 + Math.abs(this.balanceTilt) * 12) *
          cfg.balanceDrainMult;
        const counterCorrect = (hDir !== 0 && Math.sign(hDir) !== Math.sign(slope)) ? 22 : (Math.abs(slope) < 0.14 ? 9 : 0);
        this.balance += (counterCorrect - instability) * dt;
      } else {
        const airDrain = Math.abs(this.balanceTilt) > 0.65 ? 8 : 0;
        this.balance -= airDrain * dt;
      }
      this.balance = Math.max(0, Math.min(100, this.balance));

      // Trigger wipeout when balance hits 0
      if (this.balance <= 0 && this.invulnTimer <= 0) {
        this.wipeoutTimer = 1.4;
        this.lives -= 1;
        this.invulnTimer = 2.0;
        if (highParticles) particles.emitSplash(this.x, waveY, 2.0);
        if (audio) audio.playHit();
        if (callbacks && callbacks.onBalanceWipeout) {
          callbacks.onBalanceWipeout();
        }
        return;
      }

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
        const waveRiseVel = Math.min(0, wave.getSurfaceVelocityY(this.x) * 0.45);
        this.vy = C.JUMP_VELOCITY - crestBonus + waveRiseVel;
        this.onWave = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.airRotation = 0;
        this.flipsThisJump = 0;
        if (highParticles) particles.emitSplash(this.x - 10, waveY, 1.25);
        audio.playJump();
      }

      if (this.onWave) {
        this.y = waveY - 12;
        this.vy = 0;
        const speedLean = (this.vx / C.PLAYER_MAX_VX) * 0.14;
        this.angle += (waveAngle + speedLean - this.angle) * Math.min(1, 16 * dt);

        // Wave momentum: accelerate downslope, decelerate upslope
        const diveMult = input.dive ? 1.65 : 1.0;
        if (slope > 0.03) {
          this.waveMomentum += slope * 560 * diveMult * dt;
        } else if (slope < -0.03) {
          this.waveMomentum += slope * 380 * dt;
        } else {
          this.waveMomentum -= this.waveMomentum * Math.min(1, 1.4 * dt);
        }
        this.waveMomentum = Math.max(-120, Math.min(310, this.waveMomentum));

        // Natural crest launch when riding fast over a sharp rising peak
        if (!input.dive && slope < -0.28 && this.waveMomentum > 155) {
          const waveRiseVel = Math.min(-40, wave.getSurfaceVelocityY(this.x) * 0.5);
          this.vy = -420 + waveRiseVel - this.waveMomentum * 0.45;
          this.onWave = false;
          this.coyoteTimer = 0;
          if (highParticles) particles.emitSplash(this.x - 8, waveY, 1.0);
        }

        const sprayChance = Math.min(0.95, 0.45 + Math.max(0, this.waveMomentum) / 400 + Math.abs(slope));
        if (highParticles && Math.random() < sprayChance) {
          particles.emit(this.x - 22, waveY - 1, 2, {
            vxMin: -230 - Math.max(0, this.waveMomentum * 0.4),
            vxMax: -70,
            vyMin: -115 - Math.abs(slope) * 90,
            vyMax: -20,
            sizeMin: 2,
            sizeMax: 5,
            lifeMin: 0.2,
            lifeMax: 0.42,
            color: this.boostTimer > 0 ? '#ffe66d' : '#e0fbfc',
            gravity: 440,
          });
        }
      } else {
        // Gentle air drag on wave momentum
        this.waveMomentum -= this.waveMomentum * Math.min(1, 0.45 * dt);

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
          const impactSpeed = this.vy;
          this.y = waveY - 12;
          this.onWave = true;

          // Convert landing velocity on downslope into forward wave momentum
          if (slope > 0.05) {
            this.waveMomentum = Math.min(310, this.waveMomentum + impactSpeed * slope * 0.45);
          }

          let diff = (this.angle - waveAngle) % (Math.PI * 2);
          if (diff > Math.PI) diff -= Math.PI * 2;
          if (diff < -Math.PI) diff += Math.PI * 2;

          const cleanLanding = Math.abs(diff) < 1.05;
          if (highParticles) particles.emitSplash(this.x, waveY, Math.min(2.2, 0.9 + impactSpeed / 700));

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

    applyObstacleCollision(balancePenalty, wave, callbacks) {
      if (this.invulnTimer > 0 || this.boostTimer > 0 || this.wipeoutTimer > 0) return false;
      this.balance = Math.max(0, this.balance - balancePenalty);
      this.balanceTilt = (Math.random() < 0.5 ? -1 : 1) * 0.9;
      this.waveMomentum = Math.max(-80, this.waveMomentum - 90);
      this.collisionAnimTimer = 0.45;
      this.invulnTimer = 1.6;

      if (this.balance <= 0) {
        this.wipeoutTimer = 1.4;
        this.lives -= 1;
        this.invulnTimer = 2.0;
        if (callbacks && callbacks.onBalanceWipeout) {
          callbacks.onBalanceWipeout();
        }
      }
      return true;
    }
  }

  WaveRider.Player = Player;
})(window);
