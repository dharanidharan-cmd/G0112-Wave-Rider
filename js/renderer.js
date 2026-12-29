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

  const PALETTES = [
    { skyTop: '#16113a', skyMid: '#4c1d57', skyBot: '#ff6b6b', sunTop: '#fff3b0', sunBot: '#ff5e7e' }, // Sunset
    { skyTop: '#070b1f', skyMid: '#181848', skyBot: '#6a2c70', sunTop: '#ffd166', sunBot: '#f72585' }, // Neon Night
    { skyTop: '#0f2042', skyMid: '#1b4965', skyBot: '#62b6cb', sunTop: '#fff8d6', sunBot: '#ffb703' }, // Coastal Dawn
  ];

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = 1;
      this.shakeTime = 0;
      this.shakeMag = 0;

      // Pre-generate starfield
      this.stars = Array.from({ length: 55 }, () => ({
        x: Math.random() * C.LOGICAL_WIDTH,
        y: Math.random() * (C.LOGICAL_HEIGHT * 0.55),
        r: 0.8 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      }));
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

      this._drawSkyAndSun(ctx, state.wave.scrollDistance, state.wave.time);
      this._drawParallaxMountains(ctx, state.wave.scrollDistance);
      this._drawBackWave(ctx, state.wave);
      this._drawMainWave(ctx, state.wave);
      this._drawEntities(ctx, state.entities.items);
      this._drawPlayer(ctx, state.player);
      this._drawParticles(ctx, state.particles.items);

      ctx.restore();
    }

    _drawSkyAndSun(ctx, dist, time) {
      const cycle = (dist / 9000) % PALETTES.length;
      const idx = Math.floor(cycle);
      const nextIdx = (idx + 1) % PALETTES.length;
      const t = cycle - idx;

      const p1 = PALETTES[idx];
      const p2 = PALETTES[nextIdx];

      const grad = ctx.createLinearGradient(0, 0, 0, C.LOGICAL_HEIGHT * 0.8);
      grad.addColorStop(0, lerpColor(p1.skyTop, p2.skyTop, t));
      grad.addColorStop(0.55, lerpColor(p1.skyMid, p2.skyMid, t));
      grad.addColorStop(1, lerpColor(p1.skyBot, p2.skyBot, t));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, C.LOGICAL_WIDTH, C.LOGICAL_HEIGHT);

      // Stars
      for (const s of this.stars) {
        const alpha = 0.25 + 0.45 * Math.sin(time * 2 + s.phase);
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0.08, alpha)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Synthwave Sun
      const sunX = C.LOGICAL_WIDTH * 0.72;
      const sunY = 195;
      const sunR = 105;
      const sunGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
      sunGrad.addColorStop(0, lerpColor(p1.sunTop, p2.sunTop, t));
      sunGrad.addColorStop(1, lerpColor(p1.sunBot, p2.sunBot, t));

      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fillStyle = sunGrad;
      ctx.fill();
      ctx.clip();

      // Horizontal scanline cutouts on lower half of sun
      ctx.fillStyle = lerpColor(p1.skyMid, p2.skyMid, t);
      for (let i = 0; i < 6; i++) {
        const y = sunY + 12 + i * 16;
        const h = 3 + i * 1.4;
        ctx.fillRect(sunX - sunR, y, sunR * 2, h);
      }
      ctx.restore();
    }

    _drawParallaxMountains(ctx, dist) {
      const offset = (dist * 0.08) % C.LOGICAL_WIDTH;
      ctx.fillStyle = 'rgba(13, 18, 46, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, C.LOGICAL_HEIGHT);
      for (let x = -100; x <= C.LOGICAL_WIDTH + 100; x += 60) {
        const wx = x + offset;
        const h = 350 + Math.sin(wx * 0.0045) * 48 + Math.cos(wx * 0.011) * 24;
        ctx.lineTo(x, h);
      }
      ctx.lineTo(C.LOGICAL_WIDTH, C.LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    _drawBackWave(ctx, wave) {
      ctx.fillStyle = 'rgba(0, 119, 182, 0.42)';
      ctx.beginPath();
      ctx.moveTo(0, C.LOGICAL_HEIGHT);
      for (let x = 0; x <= C.LOGICAL_WIDTH; x += 24) {
        const y = wave.getHeightAt(x + 220) - 26;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(C.LOGICAL_WIDTH, C.LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    _drawMainWave(ctx, wave) {
      const grad = ctx.createLinearGradient(0, C.WAVE_BASE_Y - 110, 0, C.LOGICAL_HEIGHT);
      grad.addColorStop(0, '#00f5d4');
      grad.addColorStop(0.28, '#0096c7');
      grad.addColorStop(1, '#03045e');

      ctx.beginPath();
      ctx.moveTo(0, C.LOGICAL_HEIGHT);
      for (let x = 0; x <= C.LOGICAL_WIDTH; x += 12) {
        ctx.lineTo(x, wave.getHeightAt(x));
      }
      ctx.lineTo(C.LOGICAL_WIDTH, C.LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Glowing foam crest
      ctx.beginPath();
      for (let x = 0; x <= C.LOGICAL_WIDTH; x += 12) {
        const y = wave.getHeightAt(x);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#e0fbfc';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#00f5d4';
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    _drawEntities(ctx, items) {
      for (const e of items) {
        ctx.save();
        if (e.kind === 'orb') {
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
      // Blink when invulnerable
      if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 14) % 2 === 0) {
        return;
      }

      // Flowing neon scarf trail
      if (player.trail.length > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(player.trail[0].x, player.trail[0].y);
        for (let i = 1; i < player.trail.length; i++) {
          ctx.lineTo(player.trail[i].x, player.trail[i].y);
        }
        ctx.strokeStyle = player.boostTimer > 0 ? '#ffe66d' : '#ff5e7e';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);

      // Boost aura
      if (player.boostTimer > 0) {
        ctx.shadowColor = '#ffe66d';
        ctx.shadowBlur = 20;
      }

      // Hydro-board
      ctx.fillStyle = '#00f5d4';
      ctx.beginPath();
      ctx.moveTo(-24, 6);
      ctx.quadraticCurveTo(0, 13, 28, 3);
      ctx.lineTo(22, 10);
      ctx.quadraticCurveTo(0, 17, -22, 11);
      ctx.closePath();
      ctx.fill();

      // Surfer silhouette
      ctx.fillStyle = '#ffffff';
      // Legs
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-6, 7);
      ctx.lineTo(-2, -6);
      ctx.moveTo(8, 6);
      ctx.lineTo(3, -6);
      ctx.stroke();

      // Torso
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(6, -5);
      ctx.lineTo(10, -21);
      ctx.lineTo(-2, -21);
      ctx.closePath();
      ctx.fill();

      // Head / Helmet
      ctx.beginPath();
      ctx.arc(5, -27, 7, 0, Math.PI * 2);
      ctx.fill();

      // Visor
      ctx.fillStyle = '#0b1026';
      ctx.fillRect(5, -29, 7, 4);

      ctx.restore();
    }

    _drawParticles(ctx, items) {
      for (const p of items) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  WaveRider.Renderer = Renderer;
})(window);
