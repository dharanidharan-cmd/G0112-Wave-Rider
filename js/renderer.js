(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});
  const C = WaveRider.CONSTANTS;

  function lerpColor(a, b, t) {
    const ar = parseInt(a.slice(1, 3), 16);
    const ag = parseInt(a.slice(3, 5), 16);
    const ab = parseInt(a.slice(5, 7), 16);
    const br = parseInt(b.slice(1, 3), 16);
    const bg = parseInt(b.slice(3, 5), 16);
    const bb = parseInt(b.slice(5, 7), 16);
    const r = Math.round(ar + (br - ar) * t);
    const g = Math.round(ag + (bg - ag) * t);
    const bl = Math.round(ab + (bb - ab) * t);
    return `rgb(${r}, ${g}, ${bl})`;
  }

  const THEME_PALETTES = {
    coastal: { skyTop: '#023e8a', skyMid: '#0096c7', skyBot: '#90e0ef', sunTop: '#fff3b0', sunBot: '#ffb703', cloudAlpha: 0.28 },
    cloudy: { skyTop: '#1e293b', skyMid: '#334155', skyBot: '#64748b', sunTop: '#e2e8f0', sunBot: '#94a3b8', cloudAlpha: 0.38 },
    storm: { skyTop: '#120824', skyMid: '#4c1130', skyBot: '#e63946', sunTop: '#ffd166', sunBot: '#ff006e', cloudAlpha: 0.22 },
  };

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = 1;
      this.shakeTime = 0;
      this.shakeMag = 0;

      this.stars = Array.from({ length: 55 }, () => ({
        x: Math.random() * C.LOGICAL_WIDTH,
        y: Math.random() * (C.LOGICAL_HEIGHT * 0.5),
        r: 0.8 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      }));

      this.clouds = Array.from({ length: 7 }, (_, i) => ({
        x: i * 220 + Math.random() * 80,
        y: 65 + (i % 3) * 52 + Math.random() * 20,
        scale: 0.7 + Math.random() * 0.65,
        speed: 14 + Math.random() * 18,
      }));

      this.islands = [
        { x: 240, width: 230, height: 68, hasPalms: true, speedMult: 0.055 },
        { x: 760, width: 300, height: 92, hasPalms: true, speedMult: 0.075 },
        { x: 1180, width: 190, height: 56, hasPalms: false, speedMult: 0.045 },
      ];
    }

    resize() {
      const vw = global.innerWidth;
      const vh = global.innerHeight;
      const targetAspect = C.LOGICAL_WIDTH / C.LOGICAL_HEIGHT;
      let drawW = vw;
      let drawH = vw / targetAspect;

      if (drawH > vh) {
        drawH = vh;
        drawW = vh * targetAspect;
      }

      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.style.width = `${Math.floor(drawW)}px`;
      this.canvas.style.height = `${Math.floor(drawH)}px`;
      this.canvas.width = Math.floor(C.LOGICAL_WIDTH * this.dpr);
      this.canvas.height = Math.floor(C.LOGICAL_HEIGHT * this.dpr);
    }

    triggerShake(mag = 8, duration = 0.25) {
      this.shakeMag = mag;
      this.shakeTime = duration;
    }

    render(dt, state) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        const dx = (Math.random() - 0.5) * this.shakeMag * 2;
        const dy = (Math.random() - 0.5) * this.shakeMag * 2;
        ctx.translate(dx, dy);
      }

      const theme = state.levelConfig ? state.levelConfig.theme : 'coastal';
      this._drawSkyAndSun(ctx, state.wave.scrollDistance, state.wave.time, theme);
      this._drawClouds(ctx, state.wave.time, dt, theme);
      this._drawIslands(ctx, state.wave.scrollDistance, state.wave.time);
      this._drawBackWave(ctx, state.wave);
      this._drawMidWave(ctx, state.wave);
      this._drawMainWave(ctx, state.wave);
      this._drawEntities(ctx, state.entities.items);
      this._drawPlayer(ctx, state.player);
      this._drawParticles(ctx, state.particles);

      if (state.player.boostTimer > 0) {
        this._drawSpeedLines(ctx, state.wave.time);
      }

      ctx.restore();
    }

    _drawSkyAndSun(ctx, dist, time, theme = 'coastal') {
      const p = THEME_PALETTES[theme] || THEME_PALETTES.coastal;

      const grad = ctx.createLinearGradient(0, 0, 0, C.LOGICAL_HEIGHT * 0.8);
      grad.addColorStop(0, p.skyTop);
      grad.addColorStop(0.55, p.skyMid);
      grad.addColorStop(1, p.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, C.LOGICAL_WIDTH, C.LOGICAL_HEIGHT);

      if (theme !== 'coastal') {
        for (const s of this.stars) {
          const alpha = 0.2 + 0.4 * Math.sin(time * 2 + s.phase);
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0.06, alpha)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const sunX = C.LOGICAL_WIDTH * 0.74;
      const sunY = 190;
      const sunR = theme === 'storm' ? 116 : 98;
      const sunGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
      sunGrad.addColorStop(0, p.sunTop);
      sunGrad.addColorStop(1, p.sunBot);

      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fillStyle = sunGrad;
      ctx.fill();
      ctx.clip();

      ctx.fillStyle = p.skyMid;
      for (let i = 0; i < 6; i++) {
        const y = sunY + 12 + i * 16;
        const h = 3 + i * 1.4;
        ctx.fillRect(sunX - sunR, y, sunR * 2, h);
      }
      ctx.restore();
    }

    _drawClouds(ctx, time, dt, theme = 'coastal') {
      const p = THEME_PALETTES[theme] || THEME_PALETTES.coastal;
      const count = theme === 'cloudy' ? this.clouds.length : 5;
      for (let idx = 0; idx < count; idx++) {
        const c = this.clouds[idx];
        c.x -= c.speed * (theme === 'storm' ? 1.6 : 1) * dt;
        if (c.x < -180) {
          c.x = C.LOGICAL_WIDTH + 160;
        }
        const bobY = c.y + Math.sin(time * 0.8 + c.x * 0.01) * 3;

        ctx.save();
        ctx.translate(c.x, bobY);
        ctx.scale(c.scale, c.scale);
        ctx.fillStyle = `rgba(255, 255, 255, ${p.cloudAlpha})`;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.arc(28, -8, 32, 0, Math.PI * 2);
        ctx.arc(60, 0, 24, 0, Math.PI * 2);
        ctx.arc(30, 8, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawIslands(ctx, dist, time) {
      const horizonY = C.WAVE_BASE_Y - 12;

      for (const isl of this.islands) {
        const span = C.LOGICAL_WIDTH + 480;
        const ix = (((isl.x - dist * isl.speedMult) % span) + span) % span - 240;

        ctx.save();
        ctx.translate(ix, horizonY);

        // Island silhouette
        ctx.fillStyle = 'rgba(18, 26, 62, 0.72)';
        ctx.beginPath();
        ctx.moveTo(-isl.width * 0.5, 20);
        ctx.quadraticCurveTo(-isl.width * 0.18, -isl.height, 0, -isl.height * 0.92);
        ctx.quadraticCurveTo(isl.width * 0.25, -isl.height * 0.75, isl.width * 0.5, 20);
        ctx.closePath();
        ctx.fill();

        // Sandy shore highlight
        ctx.fillStyle = 'rgba(255, 214, 138, 0.26)';
        ctx.beginPath();
        ctx.ellipse(0, 6, isl.width * 0.42, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        // Palm trees
        if (isl.hasPalms) {
          this._drawPalmTree(ctx, -18, -isl.height * 0.85, 0.95, time);
          this._drawPalmTree(ctx, 22, -isl.height * 0.72, 0.75, time + 1.2);
        }

        ctx.restore();
      }
    }

    _drawPalmTree(ctx, x, y, scale, time) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      const sway = Math.sin(time * 2.1) * 3;

      ctx.strokeStyle = 'rgba(26, 36, 78, 0.88)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.quadraticCurveTo(4 + sway * 0.5, -10, 8 + sway, -30);
      ctx.stroke();

      ctx.fillStyle = 'rgba(16, 46, 68, 0.88)';
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI + (i / 4) * Math.PI + sway * 0.02;
        ctx.beginPath();
        ctx.ellipse(
          8 + sway + Math.cos(ang) * 12,
          -30 + Math.sin(ang) * 6,
          14,
          4,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }

    _drawBackWave(ctx, wave) {
      ctx.fillStyle = 'rgba(0, 95, 160, 0.48)';
      ctx.beginPath();
      ctx.moveTo(0, C.LOGICAL_HEIGHT);
      for (let x = 0; x <= C.LOGICAL_WIDTH; x += 20) {
        ctx.lineTo(x, wave.getBackWaveHeightAt(x));
      }
      ctx.lineTo(C.LOGICAL_WIDTH, C.LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    _drawMidWave(ctx, wave) {
      ctx.fillStyle = 'rgba(0, 150, 199, 0.42)';
      ctx.beginPath();
      ctx.moveTo(0, C.LOGICAL_HEIGHT);
      for (let x = 0; x <= C.LOGICAL_WIDTH; x += 16) {
        ctx.lineTo(x, wave.getMidWaveHeightAt(x));
      }
      ctx.lineTo(C.LOGICAL_WIDTH, C.LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    _drawMainWave(ctx, wave) {
      const intensity = wave.getIntensity();
      const grad = ctx.createLinearGradient(0, C.WAVE_BASE_Y - 120, 0, C.LOGICAL_HEIGHT);
      grad.addColorStop(0, intensity > 1.3 ? '#48cae4' : '#00f5d4');
      grad.addColorStop(0.28, '#0096c7');
      grad.addColorStop(1, '#03045e');

      ctx.beginPath();
      ctx.moveTo(0, C.LOGICAL_HEIGHT);
      for (let x = 0; x <= C.LOGICAL_WIDTH; x += 10) {
        ctx.lineTo(x, wave.getHeightAt(x));
      }
      ctx.lineTo(C.LOGICAL_WIDTH, C.LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Subsurface caustic shimmer bands
      ctx.strokeStyle = 'rgba(224, 251, 252, 0.16)';
      ctx.lineWidth = 2;
      for (let band = 0; band < 2; band++) {
        ctx.beginPath();
        const depth = 26 + band * 34;
        for (let x = 0; x <= C.LOGICAL_WIDTH; x += 18) {
          const y = wave.getHeightAt(x) + depth + Math.sin(x * 0.03 + wave.time * (3.5 + band)) * 5;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Breaking whitecap foam & bubbles on steep wave faces
      ctx.fillStyle = 'rgba(224, 251, 252, 0.72)';
      for (let x = 16; x < C.LOGICAL_WIDTH - 16; x += 26) {
        const slope = wave.getSlopeAt(x);
        if (slope < -0.22 || (intensity > 1.25 && slope < -0.14)) {
          const wy = wave.getHeightAt(x);
          const r = 3.5 + Math.min(4.5, (-slope - 0.1) * 14);
          ctx.beginPath();
          ctx.arc(x, wy + 4, r, 0, Math.PI * 2);
          ctx.arc(x - 8, wy + 8, r * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Glowing foam crest
      ctx.beginPath();
      for (let x = 0; x <= C.LOGICAL_WIDTH; x += 10) {
        const y = wave.getHeightAt(x);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#e0fbfc';
      ctx.lineWidth = 4 + intensity * 0.8;
      ctx.shadowColor = '#00f5d4';
      ctx.shadowBlur = 12 + intensity * 4;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    _drawEntities(ctx, items) {
      for (const e of items) {
        ctx.save();
        if (e.kind === 'marker') {
          ctx.translate(e.x, e.y);

          // Outer rotating diamond/star collectible marker
          ctx.save();
          ctx.rotate(e.rotation);
          ctx.shadowColor = '#00f5d4';
          ctx.shadowBlur = 16;
          ctx.strokeStyle = '#00f5d4';
          ctx.fillStyle = 'rgba(0, 245, 212, 0.22)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          const r = e.radius;
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.72, 0);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.72, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Inner spinning core
          ctx.rotate(-e.rotation * 2);
          ctx.fillStyle = '#ffe66d';
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(e.label, 0, -e.radius - 8);
        } else if (e.kind === 'switch') {
          ctx.translate(e.x, e.y);
          const color = e.switchType === 'calm' ? '#38bdf8' : e.switchType === 'speed' ? '#ffe66d' : '#00f5d4';
          const icon = e.switchType === 'calm' ? '≈' : e.switchType === 'speed' ? '⚡' : '★';
          const label = e.switchType === 'calm' ? 'CALM' : e.switchType === 'speed' ? 'SPEED' : 'SPAWN';

          ctx.shadowColor = color;
          ctx.shadowBlur = 18;
          ctx.fillStyle = 'rgba(10, 18, 42, 0.85)';
          ctx.strokeStyle = color;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.fillStyle = color;
          ctx.font = 'bold 20px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(icon, 0, 1);

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText(label, 0, -e.radius - 10);
        } else if (e.kind === 'finishLine') {
          ctx.translate(e.x, e.y);
          ctx.strokeStyle = '#ffe66d';
          ctx.lineWidth = 6;
          ctx.shadowColor = '#ffe66d';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.moveTo(-24, 24);
          ctx.lineTo(-24, -180);
          ctx.moveTo(24, 24);
          ctx.lineTo(24, -180);
          ctx.stroke();

          ctx.fillStyle = '#00f5d4';
          ctx.fillRect(-34, -206, 68, 28);
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#061024';
          ctx.font = '900 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('FINISH', 0, -192);
        } else if (e.kind === 'orb') {
          ctx.translate(e.x, e.y);
          ctx.shadowColor = '#ffe66d';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#ffe66d';
          ctx.beginPath();
          ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-4, -4, 4, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.kind === 'boostRing') {
          ctx.translate(e.x, e.y);
          ctx.rotate(e.age * 2.5);
          ctx.strokeStyle = '#00f5d4';
          ctx.lineWidth = 5;
          ctx.shadowColor = '#00f5d4';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.ellipse(0, 0, e.radius * 0.65, e.radius, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (e.kind === 'balanceShield') {
          ctx.translate(e.x, e.y);
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 16;
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚖', 0, 1);
        } else if (e.kind === 'energyCell') {
          ctx.translate(e.x, e.y);
          ctx.shadowColor = '#a855f7';
          ctx.shadowBlur = 16;
          ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#ffe66d';
          ctx.font = 'bold 15px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚡', 0, 1);
        } else if (e.kind === 'shield') {
          ctx.translate(e.x, e.y);
          ctx.shadowColor = '#72efdd';
          ctx.shadowBlur = 14;
          ctx.fillStyle = 'rgba(114, 239, 221, 0.25)';
          ctx.strokeStyle = '#72efdd';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 16px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('+', 0, 1);
        } else if (e.kind === 'rock') {
          ctx.translate(e.x, e.y + (e.bobOffset || 0));
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-24, 22);
          ctx.lineTo(-16, -14);
          ctx.lineTo(-3, -24);
          ctx.lineTo(12, -16);
          ctx.lineTo(24, 22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Rock highlight facet
          ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
          ctx.beginPath();
          ctx.moveTo(-3, -24);
          ctx.lineTo(12, -16);
          ctx.lineTo(2, 10);
          ctx.closePath();
          ctx.fill();
        } else if (e.kind === 'debris') {
          ctx.translate(e.x, e.y + (e.bobOffset || 0));
          ctx.rotate(e.tilt || 0);
          ctx.fillStyle = '#8d5524';
          ctx.strokeStyle = '#c68642';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-e.halfW, -e.halfH, e.halfW * 2, e.halfH * 2, 4);
          ctx.fill();
          ctx.stroke();
          // Wood grain lines
          ctx.strokeStyle = 'rgba(60, 30, 10, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-e.halfW + 6, -2);
          ctx.lineTo(e.halfW - 10, -2);
          ctx.moveTo(-e.halfW + 12, 3);
          ctx.lineTo(e.halfW - 6, 3);
          ctx.stroke();
        } else if (e.kind === 'barrier') {
          ctx.translate(e.x, e.y + (e.bobOffset || 0));
          ctx.fillStyle = '#ef4444';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-e.halfW, -e.halfH, e.halfW * 2, e.halfH * 2, 5);
          ctx.fill();
          ctx.stroke();
          // Hazard stripes
          ctx.fillStyle = '#ffe66d';
          ctx.fillRect(-e.halfW + 2, -12, e.halfW * 2 - 4, 7);
          ctx.fillRect(-e.halfW + 2, 5, e.halfW * 2 - 4, 7);
        } else if (e.kind === 'dangerZone') {
          ctx.translate(e.x, e.y);
          const pulse = 0.45 + 0.25 * Math.sin(e.age * 8);
          const dzGrad = ctx.createLinearGradient(-e.halfW, 0, e.halfW, 0);
          dzGrad.addColorStop(0, 'rgba(255, 42, 109, 0)');
          dzGrad.addColorStop(0.2, `rgba(255, 42, 109, ${pulse})`);
          dzGrad.addColorStop(0.8, `rgba(255, 94, 126, ${pulse})`);
          dzGrad.addColorStop(1, 'rgba(255, 42, 109, 0)');
          ctx.fillStyle = dzGrad;
          ctx.fillRect(-e.halfW, -e.halfH, e.halfW * 2, e.halfH * 2);

          // Turbulent danger ripples
          ctx.strokeStyle = '#ff5e7e';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (let rx = -e.halfW + 8; rx <= e.halfW - 8; rx += 14) {
            const ry = Math.sin(rx * 0.14 + e.age * 12) * 6;
            if (rx === -e.halfW + 8) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
          }
          ctx.stroke();
        } else if (e.kind === 'mine') {
          ctx.translate(e.x, e.y + (e.bobOffset || 0));
          ctx.fillStyle = '#2b2d42';
          ctx.strokeStyle = '#ff5e7e';
          ctx.lineWidth = 2.5;
          for (let a = 0; a < 8; a++) {
            const ang = (a * Math.PI) / 4 + e.age;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * 12, Math.sin(ang) * 12);
            ctx.lineTo(Math.cos(ang) * 24, Math.sin(ang) * 24);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, 0, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ff5e7e';
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.kind === 'buoy') {
          ctx.translate(e.x, e.y + (e.bobOffset || 0));
          ctx.fillStyle = '#ff5e7e';
          ctx.beginPath();
          ctx.moveTo(-14, 26);
          ctx.lineTo(0, -28);
          ctx.lineTo(14, 26);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffe66d';
          ctx.fillRect(-6, -12, 12, 6);
        } else if (e.kind === 'drone') {
          ctx.translate(e.x, e.y);
          ctx.fillStyle = '#ff006e';
          ctx.shadowColor = '#ff006e';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(-20, 0);
          ctx.lineTo(10, -12);
          ctx.lineTo(20, 0);
          ctx.lineTo(10, 12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(-6, -2, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawPlayer(ctx, player) {
      if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 14) % 2 === 0) {
        return;
      }

      // Flowing neon scarf / headband trail
      if (player.trail.length > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(player.trail[0].x, player.trail[0].y);
        for (let i = 1; i < player.trail.length; i++) {
          ctx.lineTo(player.trail[i].x, player.trail[i].y);
        }
        ctx.strokeStyle = player.boostTimer > 0 ? '#ffe66d' : '#ff5e7e';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);

      // Balance recovery or collision impact pulse ring
      if (player.recoveryFlashTimer > 0) {
        const p = 1 - player.recoveryFlashTimer / 0.45;
        ctx.save();
        ctx.strokeStyle = `rgba(0, 245, 212, ${1 - p})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -10, 24 + p * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (player.collisionAnimTimer > 0) {
        const p = 1 - player.collisionAnimTimer / 0.45;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 94, 126, ${1 - p})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -10, 22 + p * 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (player.balanceProtectTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(0, -10, 32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (player.boostTimer > 0) {
        ctx.shadowColor = '#ffe66d';
        ctx.shadowBlur = 22;
      }

      // Surfboard fin
      ctx.fillStyle = '#ff5e7e';
      ctx.beginPath();
      ctx.moveTo(-14, 12);
      ctx.lineTo(-21, 21);
      ctx.lineTo(-7, 12);
      ctx.closePath();
      ctx.fill();

      // Hydro-surfboard body
      ctx.fillStyle = '#00f5d4';
      ctx.beginPath();
      ctx.moveTo(-28, 6);
      ctx.quadraticCurveTo(0, 14, 32, 2);
      ctx.lineTo(25, 10);
      ctx.quadraticCurveTo(0, 18, -24, 11);
      ctx.closePath();
      ctx.fill();

      // Surfboard deck pad & racing stripe
      ctx.fillStyle = '#0b132b';
      ctx.fillRect(-14, 6, 26, 3.5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-20, 9);
      ctx.quadraticCurveTo(2, 13, 24, 6);
      ctx.stroke();

      // Articulated Surfer visually anchored to the surfboard deck
      const idleBob = player.onWave ? Math.sin(player.animTime * 4.5) * 1.4 : 0;
      const jumpTuck = !player.onWave ? 4 : 0;
      const wobble = player.balance < 35 ? Math.sin(player.animTime * 24) * ((35 - player.balance) / 35) * 4 : 0;
      const wipeoutOffset = player.wipeoutTimer > 0.7 ? Math.sin(player.animTime * 18) * 6 : 0;
      const crouchY = player.crouch * 7 + jumpTuck + idleBob + (player.wipeoutTimer > 0 && player.wipeoutTimer <= 0.7 ? 5 : 0);
      const leanX = player.balanceTilt * 5 + (player.vx / C.PLAYER_MAX_VX) * 3 + wobble + wipeoutOffset;
      const hipX = 1 + leanX * 0.5;
      const hipY = -5 + crouchY;
      const shoulderX = 3 + leanX;
      const shoulderY = -20 + crouchY;

      // Legs (feet locked onto deck pad at (-9, 7) and (10, 5))
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      // Back leg
      ctx.moveTo(-9, 7);
      ctx.lineTo(-6 + leanX * 0.25, 0 + crouchY * 0.5);
      ctx.lineTo(hipX - 2, hipY);
      // Front leg
      ctx.moveTo(10, 5);
      ctx.lineTo(9 + leanX * 0.25, -1 + crouchY * 0.5);
      ctx.lineTo(hipX + 3, hipY);
      ctx.stroke();

      // Torso (wetsuit with cyan chest accent)
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(hipX - 5, hipY);
      ctx.lineTo(hipX + 5, hipY);
      ctx.lineTo(shoulderX + 6, shoulderY);
      ctx.lineTo(shoulderX - 5, shoulderY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#00bbf9';
      ctx.beginPath();
      ctx.moveTo(hipX - 2, hipY - 2);
      ctx.lineTo(hipX + 4, hipY - 2);
      ctx.lineTo(shoulderX + 4, shoulderY + 3);
      ctx.lineTo(shoulderX - 2, shoulderY + 3);
      ctx.closePath();
      ctx.fill();

      // Animated balancing / jumping arms
      const armWave = Math.sin(player.animTime * 7) * 2.5;
      const armTilt = player.balanceTilt * 8 + wobble * 1.4;
      const jumpLift = !player.onWave ? -8 : 0;
      const recoverLift = player.recoveryFlashTimer > 0 || (player.wipeoutTimer > 0 && player.wipeoutTimer <= 0.7) ? -7 : 0;

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(shoulderX - 3, shoulderY + 2);
      ctx.lineTo(shoulderX - 16, shoulderY + 1 - armTilt + armWave + recoverLift + jumpLift);
      ctx.moveTo(shoulderX + 4, shoulderY + 2);
      ctx.lineTo(shoulderX + 18, shoulderY - 1 + armTilt - armWave + recoverLift + jumpLift);
      ctx.stroke();

      // Head & Visor
      const headX = shoulderX + 2;
      const headY = shoulderY - 8;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(headX, headY, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0b1026';
      ctx.fillRect(headX, headY - 2.5, 7.2, 4);

      ctx.restore();
    }

    _drawParticles(ctx, particles) {
      for (const p of particles.items) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expanding collection rings
      for (const r of particles.rings) {
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3.5 * alpha;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Floating +100 score popups
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      for (const pop of particles.popups) {
        const alpha = Math.max(0, pop.life / pop.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pop.color;
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = 6;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    _drawSpeedLines(ctx, time) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 230, 109, 0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const y = ((i * 97 + time * 140) % C.LOGICAL_HEIGHT);
        const x = C.LOGICAL_WIDTH - ((time * 1600 + i * 240) % (C.LOGICAL_WIDTH + 200));
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 120, y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  WaveRider.Renderer = Renderer;
})(window);
