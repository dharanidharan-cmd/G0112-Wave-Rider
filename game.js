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
  const hudTimer = document.getElementById('hud-timer');
  const hudLevel = document.getElementById('hud-level');
  const hudMarkers = document.getElementById('hud-markers');
  const hudBalanceFill = document.getElementById('hud-balance-fill');
  const hudBalanceVal = document.getElementById('hud-balance-val');
  const hudEnergyFill = document.getElementById('hud-energy-fill');
  const hudEnergyPct = document.getElementById('hud-energy-pct');
  const hudLives = document.getElementById('hud-lives');
  const trickBanner = document.getElementById('trick-banner');

  const overlayStart = document.getElementById('overlay-start');
  const overlayInstructions = document.getElementById('overlay-instructions');
  const overlaySettings = document.getElementById('overlay-settings');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayGameOver = document.getElementById('overlay-gameover');

  const startBest = document.getElementById('start-best');
  const finalScore = document.getElementById('final-score');
  const finalBest = document.getElementById('final-best');
  const finalTimeLvl = document.getElementById('final-time-lvl');
  const finalMarkersFlips = document.getElementById('final-markers-flips');
  const newRecordBadge = document.getElementById('new-record-badge');

  const btnStart = document.getElementById('btn-start');
  const btnInstructions = document.getElementById('btn-instructions');
  const btnInstructionsBack = document.getElementById('btn-instructions-back');
  const btnSettings = document.getElementById('btn-settings');
  const btnSettingsBack = document.getElementById('btn-settings-back');
  const btnResume = document.getElementById('btn-resume');
  const btnRestartPause = document.getElementById('btn-restart-pause');
  const btnHomePause = document.getElementById('btn-home-pause');
  const btnRestart = document.getElementById('btn-restart');
  const btnHomeGameOver = document.getElementById('btn-home-gameover');
  const btnMute = document.getElementById('btn-mute');
  const muteIcon = document.getElementById('mute-icon');
  const btnPause = document.getElementById('btn-pause');

  // Settings inputs
  const setSfx = document.getElementById('set-sfx');
  const setShake = document.getElementById('set-shake');
  const setParticles = document.getElementById('set-particles');
  const setDifficulty = document.getElementById('set-difficulty');

  // Touch buttons
  const touchControls = document.getElementById('touch-controls');
  const touchDive = document.getElementById('touch-dive');
  const touchBoost = document.getElementById('touch-boost');
  const touchJump = document.getElementById('touch-jump');

  // Core systems
  const audio = new SoundEngine();
  const wave = new WaveSystem();
  const particles = new ParticleSystem();
  const entities = new EntityManager();
  const player = new Player();
  const renderer = new Renderer(canvas);

  const input = { left: false, right: false, dive: false };

  let settings = loadSettings();
  let gameState = 'START'; // START | PLAYING | PAUSED | GAMEOVER
  let score = 0;
  let bestScore = Number(localStorage.getItem(C.STORAGE_KEY) || 0);
  let combo = 1;
  let comboTimer = 0;
  let elapsedTime = 0;
  let level = 1;
  let markersPassed = 0;
  let bannerTimer = 0;
  let lastTime = performance.now();

  applySettingsToUI();
  startBest.textContent = bestScore.toLocaleString();

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(C.SETTINGS_KEY) || '{}');
      return {
        sfx: saved.sfx !== undefined ? saved.sfx : true,
        shake: saved.shake !== undefined ? saved.shake : true,
        particles: saved.particles !== undefined ? saved.particles : true,
        difficulty: saved.difficulty || 'arcade',
      };
    } catch {
      return { sfx: true, shake: true, particles: true, difficulty: 'arcade' };
    }
  }

  function saveSettings() {
    settings.sfx = setSfx.checked;
    settings.shake = setShake.checked;
    settings.particles = setParticles.checked;
    settings.difficulty = setDifficulty.value;
    localStorage.setItem(C.SETTINGS_KEY, JSON.stringify(settings));
    applySettingsToUI();
  }

  function applySettingsToUI() {
    setSfx.checked = settings.sfx;
    setShake.checked = settings.shake;
    setParticles.checked = settings.particles;
    setDifficulty.value = settings.difficulty;
    audio.muted = !settings.sfx;
    muteIcon.textContent = audio.muted ? '🔇' : '🔊';
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function showBanner(text) {
    trickBanner.textContent = text;
    trickBanner.classList.remove('hidden');
    bannerTimer = 1.45;
  }

  function maybeShake(mag, duration) {
    if (settings.shake) renderer.triggerShake(mag, duration);
  }

  function updateLivesHUD() {
    hudLives.innerHTML = '';
    for (let i = 0; i < C.MAX_LIVES; i++) {
      const span = document.createElement('span');
      span.textContent = i < player.lives ? '🩵' : '🖤';
      hudLives.appendChild(span);
    }
  }

  function returnToTitle() {
    gameState = 'START';
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    trickBanner.classList.add('hidden');
    overlayPause.classList.add('hidden');
    overlayGameOver.classList.add('hidden');
    overlayInstructions.classList.add('hidden');
    overlaySettings.classList.add('hidden');
    overlayStart.classList.remove('hidden');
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
    elapsedTime = 0;
    level = 1;
    markersPassed = 0;
    bannerTimer = 0;
    trickBanner.classList.add('hidden');

    gameState = 'PLAYING';
    overlayStart.classList.add('hidden');
    overlayInstructions.classList.add('hidden');
    overlaySettings.classList.add('hidden');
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
    }

    finalScore.textContent = roundedScore.toLocaleString();
    finalBest.textContent = bestScore.toLocaleString();
    finalTimeLvl.textContent = `${formatTime(elapsedTime)} · LV ${level}`;
    finalMarkersFlips.textContent = `${markersPassed} · ${player.totalFlips}`;
    newRecordBadge.classList.toggle('hidden', !isRecord);
    overlayGameOver.classList.remove('hidden');
  }

  function checkCollisions() {
    for (const e of entities.items) {
      if (e.collected || e.hit) continue;

      if (e.kind === 'marker') {
        if (!e.passed && e.x <= player.x + 12) {
          e.passed = true;
          markersPassed += 1;
          player.addEnergy(C.ENERGY_MARKER_GAIN);
          score += 120 * combo;
          if (settings.particles) particles.emitSparkle(e.x, e.y - 12, '#00f5d4');
          audio.playOrb(combo + 2);
          showBanner(`MARKER ${e.label} +ENERGY!`);
        }
        continue;
      }

      const dx = e.x - player.x;
      const dy = (e.y + (e.bobOffset || 0)) - player.y;
      const hitDist = e.radius + C.PLAYER_RADIUS;

      if (dx * dx + dy * dy <= hitDist * hitDist) {
        if (e.kind === 'orb') {
          e.collected = true;
          score += 50 * combo;
          comboTimer = 3.2;
          player.addEnergy(C.ENERGY_ORB_GAIN);
          if (settings.particles) particles.emitSparkle(e.x, e.y, '#ffe66d');
          audio.playOrb(combo);
        } else if (e.kind === 'boostRing') {
          e.collected = true;
          player.activateBoost();
          player.addEnergy(25);
          combo = Math.min(10, combo + 1);
          comboTimer = 4.0;
          score += 150 * combo;
          if (settings.particles) particles.emitSparkle(e.x, e.y, '#00f5d4');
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
          if (settings.particles) particles.emitSparkle(e.x, e.y, '#72efdd');
          audio.playShield();
          showBanner('SHIELD RESTORED!');
        } else {
          e.hit = true;
          if (player.boostTimer > 0) {
            score += 100 * combo;
            if (settings.particles) particles.emitSparkle(e.x, e.y, '#ff5e7e');
            maybeShake(5, 0.14);
          } else if (player.takeDamage()) {
            combo = 1;
            comboTimer = 0;
            updateLivesHUD();
            if (settings.particles) particles.emitSplash(player.x, player.y, 1.8);
            maybeShake(11, 0.3);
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

  function updateHUD() {
    hudScore.textContent = Math.floor(score).toLocaleString();
    hudCombo.textContent = `x${combo}`;
    comboPill.classList.toggle('active', combo > 1);
    hudTimer.textContent = formatTime(elapsedTime);
    hudLevel.textContent = String(level);
    hudMarkers.textContent = String(markersPassed);

    const bal = Math.round(player.balance);
    hudBalanceFill.style.width = `${bal}%`;
    hudBalanceVal.textContent = `${bal}%`;
    hudBalanceFill.classList.toggle('mid', bal < 65 && bal >= 30);
    hudBalanceFill.classList.toggle('low', bal < 30);
    hudBalanceVal.classList.toggle('warn', bal < 30);

    const energyPct = Math.round((player.energy / C.ENERGY_MAX) * 100);
    hudEnergyFill.style.width = `${energyPct}%`;
    hudEnergyPct.textContent = `${energyPct}%`;
  }

  function update(dt) {
    if (gameState === 'START') {
      wave.update(dt, 180);
      player.y = wave.getHeightAt(player.x) - 12;
      player.angle = wave.getAngleAt(player.x);
      return;
    }

    if (gameState !== 'PLAYING') return;

    elapsedTime += dt;
    const preset = C.DIFFICULTY[settings.difficulty] || C.DIFFICULTY.arcade;
    const difficulty = Math.min(1, wave.scrollDistance / 45000);
    const baseSpeed = Math.min(
      C.MAX_SPEED,
      (C.BASE_SPEED + (wave.scrollDistance / 1000) * C.SPEED_RAMP) * preset.speedMult
    );
    const speed = Math.max(
      240,
      baseSpeed + player.waveMomentum + (player.boostTimer > 0 ? C.BOOST_SPEED_BONUS : 0)
    );

    wave.update(dt, speed, level);

    // Level progression
    const newLevel = 1 + Math.floor(wave.scrollDistance / C.LEVEL_DISTANCE_STEP);
    if (newLevel > level) {
      level = newLevel;
      audio.playShield();
      showBanner(`LEVEL ${level}!`);
    }

    player.update(
      dt,
      input,
      wave,
      particles,
      audio,
      {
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
          maybeShake(7, 0.2);
          showBanner('ROUGH LANDING!');
        },
        onSlamBoost() {
          score += 80 * combo;
          audio.playBoost();
          showBanner('WAVE CARVE BOOST!');
        },
        onBalanceWipeout() {
          combo = 1;
          comboTimer = 0;
          updateLivesHUD();
          maybeShake(12, 0.35);
          showBanner('BALANCE WIPEOUT!');
          if (player.lives <= 0) {
            triggerGameOver();
          }
        },
      },
      settings.particles
    );

    entities.update(dt, speed, wave, difficulty, player.lives, preset.spawnMult);
    particles.update(dt, speed);
    checkCollisions();

    score += speed * dt * 0.08 * combo;

    if (combo > 1) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 1;
    }

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) trickBanner.classList.add('hidden');
    }

    updateHUD();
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
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (gameState === 'PLAYING') {
        player.queueJump();
      } else if (gameState === 'GAMEOVER') {
        startGame();
      }
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (gameState === 'PLAYING') {
        if (player.recoverBalance(audio, wave)) {
          showBanner('BALANCE RECOVERED!');
        }
      } else if (gameState === 'GAMEOVER') {
        startGame();
      }
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      input.dive = true;
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      input.left = true;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      input.right = true;
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
      if (gameState === 'PLAYING' && player.tryEnergyBoost(audio)) {
        showBanner('ENERGY BOOST!');
      }
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (gameState === 'PLAYING' || gameState === 'PAUSED') togglePause();
    } else if (e.code === 'KeyM') {
      const muted = audio.toggleMute();
      settings.sfx = !muted;
      setSfx.checked = settings.sfx;
      muteIcon.textContent = muted ? '🔇' : '🔊';
    }
  });

  global.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') input.dive = false;
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = false;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (gameState !== 'PLAYING') return;
    if (e.button === 2) input.dive = true;
    else player.queueJump();
  });

  canvas.addEventListener('pointerup', () => {
    input.dive = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touch controls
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
  touchBoost.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (gameState === 'PLAYING' && player.tryEnergyBoost(audio)) {
      showBanner('ENERGY BOOST!');
    }
  });

  // UI Buttons
  btnStart.addEventListener('click', startGame);
  btnRestart.addEventListener('click', startGame);
  btnRestartPause.addEventListener('click', startGame);
  btnResume.addEventListener('click', togglePause);
  btnPause.addEventListener('click', togglePause);
  btnHomePause.addEventListener('click', returnToTitle);
  btnHomeGameOver.addEventListener('click', returnToTitle);

  btnInstructions.addEventListener('click', () => {
    overlayStart.classList.add('hidden');
    overlayInstructions.classList.remove('hidden');
  });
  btnInstructionsBack.addEventListener('click', () => {
    overlayInstructions.classList.add('hidden');
    overlayStart.classList.remove('hidden');
  });

  btnSettings.addEventListener('click', () => {
    overlayStart.classList.add('hidden');
    overlaySettings.classList.remove('hidden');
  });
  btnSettingsBack.addEventListener('click', () => {
    saveSettings();
    overlaySettings.classList.add('hidden');
    overlayStart.classList.remove('hidden');
  });

  btnMute.addEventListener('click', () => {
    const muted = audio.toggleMute();
    settings.sfx = !muted;
    setSfx.checked = settings.sfx;
    muteIcon.textContent = muted ? '🔇' : '🔊';
  });

  global.addEventListener('resize', () => renderer.resize());
  renderer.resize();
  updateLivesHUD();
  global.requestAnimationFrame(loop);
})(window);
