(function (global) {
  'use strict';

  const { CONSTANTS: C, SoundEngine, WaveSystem, ParticleSystem, EntityManager, Player, Renderer } =
    global.WaveRider;

  // DOM Elements
  const canvas = document.getElementById('gameCanvas');
  const hud = document.getElementById('hud');
  const hudScore = document.getElementById('hud-score');
  const hudCombo = document.getElementById('hud-combo');
  const comboPill = document.getElementById('combo-pill');
  const hudBest = document.getElementById('hud-best');
  const hudBoostFill = document.getElementById('hud-boost-fill');
  const hudLives = document.getElementById('hud-lives');
  const trickBanner = document.getElementById('trick-banner');

  const overlayStart = document.getElementById('overlay-start');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayGameOver = document.getElementById('overlay-gameover');
  const startBest = document.getElementById('start-best');
  const finalScore = document.getElementById('final-score');
  const finalBest = document.getElementById('final-best');
  const finalDist = document.getElementById('final-dist');
  const finalFlips = document.getElementById('final-flips');
  const newRecordBadge = document.getElementById('new-record-badge');

  const btnStart = document.getElementById('btn-start');
  const btnResume = document.getElementById('btn-resume');
  const btnRestartPause = document.getElementById('btn-restart-pause');
  const btnRestart = document.getElementById('btn-restart');
  const btnMute = document.getElementById('btn-mute');
  const muteIcon = document.getElementById('mute-icon');
  const btnPause = document.getElementById('btn-pause');

  const touchControls = document.getElementById('touch-controls');
  const touchDive = document.getElementById('touch-dive');
  const touchJump = document.getElementById('touch-jump');

  // Core systems
  const audio = new SoundEngine();
  const wave = new WaveSystem();
  const particles = new ParticleSystem();
  const entities = new EntityManager();
  const player = new Player();
  const renderer = new Renderer(canvas);

  const input = { left: false, right: false, dive: false };

  let gameState = 'START'; // START | PLAYING | PAUSED | GAMEOVER
  let score = 0;
  let bestScore = Number(localStorage.getItem(C.STORAGE_KEY) || 0);
  let combo = 1;
  let comboTimer = 0;
  let bannerTimer = 0;
  let lastTime = performance.now();

  startBest.textContent = bestScore.toLocaleString();
  hudBest.textContent = bestScore.toLocaleString();

  function showBanner(text) {
    trickBanner.textContent = text;
    trickBanner.classList.remove('hidden');
    bannerTimer = 1.4;
  }

  function updateLivesHUD() {
    hudLives.innerHTML = '';
    for (let i = 0; i < C.MAX_LIVES; i++) {
      const span = document.createElement('span');
      span.textContent = i < player.lives ? '🩵' : '🖤';
      hudLives.appendChild(span);
    }
  }

  function startGame() {
    audio.init();
    audio.resume();

    wave.reset();
    particles.reset();
    entities.reset();
    player.reset();

    score = 0;
    combo = 1;
    comboTimer = 0;
    bannerTimer = 0;
    trickBanner.classList.add('hidden');

    gameState = 'PLAYING';
    overlayStart.classList.add('hidden');
    overlayPause.classList.add('hidden');
    overlayGameOver.classList.add('hidden');
    hud.classList.remove('hidden');

    if ('ontouchstart' in global || navigator.maxTouchPoints > 0) {
      touchControls.classList.remove('hidden');
    }

    updateLivesHUD();
  }

  function togglePause() {
    if (gameState === 'PLAYING') {
      gameState = 'PAUSED';
      overlayPause.classList.remove('hidden');
    } else if (gameState === 'PAUSED') {
      gameState = 'PLAYING';
      overlayPause.classList.add('hidden');
      lastTime = performance.now();
    }
  }

  function triggerGameOver() {
    gameState = 'GAMEOVER';
    audio.playGameOver();
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    trickBanner.classList.add('hidden');

    const roundedScore = Math.floor(score);
    const isRecord = roundedScore > bestScore;
    if (isRecord) {
      bestScore = roundedScore;
      localStorage.setItem(C.STORAGE_KEY, String(bestScore));
      startBest.textContent = bestScore.toLocaleString();
      hudBest.textContent = bestScore.toLocaleString();
    }

    finalScore.textContent = roundedScore.toLocaleString();
    finalBest.textContent = bestScore.toLocaleString();
    finalDist.textContent = `${Math.floor(wave.scrollDistance / 18)} m`;
    finalFlips.textContent = String(player.totalFlips);
    newRecordBadge.classList.toggle('hidden', !isRecord);
    overlayGameOver.classList.remove('hidden');
  }

  function checkCollisions() {
    for (const e of entities.items) {
      if (e.collected || e.hit) continue;
      const dx = e.x - player.x;
      const dy = (e.y + (e.bobOffset || 0)) - player.y;
      const hitDist = e.radius + C.PLAYER_RADIUS;

      if (dx * dx + dy * dy <= hitDist * hitDist) {
        if (e.kind === 'orb') {
          e.collected = true;
          score += 50 * combo;
          comboTimer = 3.2;
          particles.emitSparkle(e.x, e.y, '#ffe66d');
          audio.playOrb(combo);
        } else if (e.kind === 'boostRing') {
          e.collected = true;
          player.activateBoost();
          combo = Math.min(10, combo + 1);
          comboTimer = 4.0;
          score += 150 * combo;
          particles.emitSparkle(e.x, e.y, '#00f5d4');
          audio.playBoost();
          showBanner(`BOOST RING! x${combo}`);
        } else if (e.kind === 'shield') {
          e.collected = true;
          if (player.lives < C.MAX_LIVES) {
            player.lives += 1;
            updateLivesHUD();
          } else {
            score += 200;
          }
          particles.emitSparkle(e.x, e.y, '#72efdd');
          audio.playShield();
          showBanner('SHIELD RESTORED!');
        } else {
          // Hazard: mine, buoy, or drone
          e.hit = true;
          if (player.boostTimer > 0) {
            // Smashed through hazard while boosting!
            score += 100 * combo;
            particles.emitSparkle(e.x, e.y, '#ff5e7e');
            renderer.triggerShake(5, 0.14);
          } else if (player.takeDamage()) {
            combo = 1;
            comboTimer = 0;
            updateLivesHUD();
            particles.emitSplash(player.x, player.y, 1.8);
            renderer.triggerShake(11, 0.3);
            audio.playHit();
            showBanner('OUCH!');
            if (player.lives <= 0) {
              triggerGameOver();
              return;
            }
          }
        }
      }
    }
  }

  function update(dt) {
    if (gameState === 'START') {
      // Gentle attract-mode wave motion behind start overlay
      wave.update(dt, 180);
      player.y = wave.getHeightAt(player.x) - 12;
      player.angle = wave.getAngleAt(player.x);
      return;
    }

    if (gameState !== 'PLAYING') return;

    const difficulty = Math.min(1, wave.scrollDistance / 45000);
    const baseSpeed = Math.min(C.MAX_SPEED, C.BASE_SPEED + (wave.scrollDistance / 1000) * C.SPEED_RAMP);
    const speed = baseSpeed + (player.boostTimer > 0 ? C.BOOST_SPEED_BONUS : 0);

    wave.update(dt, speed);
    player.update(dt, input, wave, particles, audio, {
      onMidAirFlip(count) {
        showBanner(count > 1 ? `${count}x FLIP!` : '360° FLIP!');
      },
      onCleanFlipLand(count) {
        combo = Math.min(10, combo + count);
        comboTimer = 4.2;
        score += 250 * count * combo;
        audio.playBoost();
        showBanner(`CLEAN LANDING! x${combo}`);
      },
      onRoughLanding() {
        combo = 1;
        comboTimer = 0;
        renderer.triggerShake(7, 0.2);
        showBanner('ROUGH LANDING!');
      },
      onSlamBoost() {
        score += 80 * combo;
        audio.playBoost();
        showBanner('WAVE CARVE BOOST!');
      },
    });

    entities.update(dt, speed, wave, difficulty, player.lives);
    particles.update(dt, speed);
    checkCollisions();

    // Distance score
    score += (speed * dt) * 0.08 * combo;

    // Combo decay
    if (combo > 1) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 1;
      }
    }

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) {
        trickBanner.classList.add('hidden');
      }
    }

    // Update HUD
    hudScore.textContent = Math.floor(score).toLocaleString();
    hudCombo.textContent = `x${combo}`;
    comboPill.classList.toggle('active', combo > 1);
    const boostPct = Math.min(100, (player.boostTimer / C.BOOST_DURATION) * 100);
    hudBoostFill.style.width = `${boostPct}%`;
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    renderer.render(dt, { wave, entities, player, particles });
    global.requestAnimationFrame(loop);
  }

  // Input Listeners
  global.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (gameState === 'PLAYING') {
        player.queueJump();
      } else if (gameState === 'START' || gameState === 'GAMEOVER') {
        startGame();
      }
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      input.dive = true;
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      input.left = true;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      input.right = true;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (gameState === 'PLAYING' || gameState === 'PAUSED') togglePause();
    } else if (e.code === 'KeyM') {
      const muted = audio.toggleMute();
      muteIcon.textContent = muted ? '🔇' : '🔊';
    }
  });

  global.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') input.dive = false;
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = false;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = false;
  });

  // Mouse / Pointer on Canvas
  canvas.addEventListener('pointerdown', (e) => {
    if (gameState !== 'PLAYING') return;
    if (e.button === 2) {
      input.dive = true;
    } else {
      player.queueJump();
    }
  });

  canvas.addEventListener('pointerup', () => {
    input.dive = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touch buttons
  touchJump.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (gameState === 'PLAYING') player.queueJump();
  });
  touchDive.addEventListener('touchstart', (e) => {
    e.preventDefault();
    input.dive = true;
  });
  touchDive.addEventListener('touchend', () => {
    input.dive = false;
  });

  // UI Buttons
  btnStart.addEventListener('click', startGame);
  btnRestart.addEventListener('click', startGame);
  btnRestartPause.addEventListener('click', startGame);
  btnResume.addEventListener('click', togglePause);
  btnPause.addEventListener('click', togglePause);
  btnMute.addEventListener('click', () => {
    const muted = audio.toggleMute();
    muteIcon.textContent = muted ? '🔇' : '🔊';
  });

  // Responsive Canvas Resize
  global.addEventListener('resize', () => renderer.resize());
  renderer.resize();
  updateLivesHUD();
  global.requestAnimationFrame(loop);
})(window);
