(function (global) {
  'use strict';

  const { CONSTANTS: C, SoundEngine, WaveSystem, ParticleSystem, EntityManager, Player, Renderer } =
    global.WaveRider;

  // DOM Elements
  const canvas = document.getElementById('gameCanvas');
  const hud = document.getElementById('hud');
  const scorePill = document.getElementById('score-pill');
  const hudScore = document.getElementById('hud-score');
  const hudCombo = document.getElementById('hud-combo');
  const comboPill = document.getElementById('combo-pill');
  const hudBest = document.getElementById('hud-best');
  const hudLevel = document.getElementById('hud-level');
  const hudMarkers = document.getElementById('hud-markers');
  const hudSwitches = document.getElementById('hud-switches');
  const hudActiveSwitch = document.getElementById('hud-active-switch');

  const timerCard = document.getElementById('timer-card');
  const hudTimer = document.getElementById('hud-timer');
  const hudTimerFill = document.getElementById('hud-timer-fill');

  const balanceCard = document.getElementById('balance-card');
  const hudBalanceFill = document.getElementById('hud-balance-fill');
  const hudBalanceVal = document.getElementById('hud-balance-val');

  const energyCard = document.getElementById('energy-card');
  const hudEnergyFill = document.getElementById('hud-energy-fill');
  const hudEnergyPct = document.getElementById('hud-energy-pct');

  const hudLives = document.getElementById('hud-lives');
  const trickBanner = document.getElementById('trick-banner');

  const overlayStart = document.getElementById('overlay-start');
  const overlayLevels = document.getElementById('overlay-levels');
  const levelCardsGrid = document.getElementById('level-cards-grid');
  const overlayInstructions = document.getElementById('overlay-instructions');
  const overlayCredits = document.getElementById('overlay-credits');
  const overlaySettings = document.getElementById('overlay-settings');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayLevelComplete = document.getElementById('overlay-level-complete');
  const overlayVictory = document.getElementById('overlay-victory');
  const overlayGameOver = document.getElementById('overlay-gameover');

  const levelChips = document.querySelectorAll('.level-chip');
  const startBest = document.getElementById('start-best');

  // Level Complete elements
  const completeTitle = document.getElementById('complete-title');
  const completeScore = document.getElementById('complete-score');
  const completeTime = document.getElementById('complete-time');
  const completeMarkers = document.getElementById('complete-markers');
  const completeSwitches = document.getElementById('complete-switches');
  const btnReplayComplete = document.getElementById('btn-replay-complete');
  const btnContinue = document.getElementById('btn-continue');
  const btnHomeComplete = document.getElementById('btn-home-complete');

  // Victory elements
  const victoryScore = document.getElementById('victory-score');
  const victoryTime = document.getElementById('victory-time');
  const victoryMarkers = document.getElementById('victory-markers');
  const victorySwitchesFlips = document.getElementById('victory-switches-flips');
  const victoryRecordBadge = document.getElementById('victory-record-badge');
  const btnVictoryReplay = document.getElementById('btn-victory-replay');
  const btnVictoryHome = document.getElementById('btn-victory-home');

  // Game Over elements
  const gameOverTitle = document.getElementById('gameover-title');
  const gameOverReason = document.getElementById('gameover-reason');
  const finalScore = document.getElementById('final-score');
  const finalBest = document.getElementById('final-best');
  const finalMarkers = document.getElementById('final-markers');
  const finalSwitches = document.getElementById('final-switches');
  const newRecordBadge = document.getElementById('new-record-badge');

  const btnStart = document.getElementById('btn-start');
  const btnOpenLevels = document.getElementById('btn-open-levels');
  const btnLevelsContinue = document.getElementById('btn-levels-continue');
  const btnLevelsBack = document.getElementById('btn-levels-back');
  const btnInstructions = document.getElementById('btn-instructions');
  const btnInstructionsBack = document.getElementById('btn-instructions-back');
  const btnCredits = document.getElementById('btn-credits');
  const btnCreditsBack = document.getElementById('btn-credits-back');
  const btnSettings = document.getElementById('btn-settings');
  const btnSettingsBack = document.getElementById('btn-settings-back');
  const btnResume = document.getElementById('btn-resume');
  const btnRestartPause = document.getElementById('btn-restart-pause');
  const btnHomePause = document.getElementById('btn-home-pause');
  const btnRestart = document.getElementById('btn-restart');
  const btnHomeGameOver = document.getElementById('btn-home-gameover');
  const btnMute = document.getElementById('btn-mute');
  const muteIcon = document.getElementById('mute-icon');
  const btnHudRestart = document.getElementById('btn-hud-restart');
  const btnPause = document.getElementById('btn-pause');

  const setSfx = document.getElementById('set-sfx');
  const setVolume = document.getElementById('set-volume');
  const setShake = document.getElementById('set-shake');
  const setParticles = document.getElementById('set-particles');
  const setDifficulty = document.getElementById('set-difficulty');

  const touchControls = document.getElementById('touch-controls');
  const touchDive = document.getElementById('touch-dive');
  const touchBoost = document.getElementById('touch-boost');
  const touchRecover = document.getElementById('touch-recover');
  const touchJump = document.getElementById('touch-jump');

  const audio = new SoundEngine();
  const wave = new WaveSystem();
  const particles = new ParticleSystem();
  const entities = new EntityManager();
  const player = new Player();
  const renderer = new Renderer(canvas);

  const input = { left: false, right: false, dive: false };

  let settings = loadSettings();
  let unlockedLevel = Math.max(1, Math.min(3, Number(localStorage.getItem(C.UNLOCK_KEY) || 1)));
  let levelBestScores = loadLevelBests();
  let selectedLevel = 1;
  let currentLevelIndex = 0;

  let gameState = 'START'; // START | PLAYING | PAUSED | LEVEL_COMPLETE | VICTORY | GAMEOVER
  let score = 0;
  let bestScore = Number(localStorage.getItem(C.STORAGE_KEY) || 0);
  let sessionBest = bestScore;
  let combo = 1;
  let comboTimer = 0;
  let timeRemaining = 90;
  let markersPassed = 0;
  let switchesActivated = 0;
  let switchCooldowns = { calm: 0, speed: 0, spawn: 0 };
  let powerupCooldowns = { balanceShield: 0, energyCell: 0 };
  let activeSwitchLabel = '';
  let activeSwitchTimer = 0;
  let rafId = null;
  let finalChallengeWarned = false;
  let lowWarnCooldown = 0;
  let objectiveHintCooldown = 0;

  let balancedStreakTimer = 0;
  let highWaveTimer = 0;
  let lastDisplayedScore = -1;
  let lastDisplayedBest = -1;
  let lastDisplayedCombo = -1;
  let bannerTimer = 0;
  let lastTime = performance.now();

  applySettingsToUI();
  refreshLevelChips();
  startBest.textContent = bestScore.toLocaleString();
  hudBest.textContent = sessionBest.toLocaleString();

  function getLevelConfig() {
    return C.LEVELS[currentLevelIndex] || C.LEVELS[0];
  }

  function loadLevelBests() {
    try {
      const saved = JSON.parse(localStorage.getItem(C.LEVEL_BESTS_KEY) || '{}');
      return { 1: Number(saved[1] || 0), 2: Number(saved[2] || 0), 3: Number(saved[3] || 0) };
    } catch {
      return { 1: 0, 2: 0, 3: 0 };
    }
  }

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(C.SETTINGS_KEY) || '{}');
      return {
        sfx: saved.sfx !== undefined ? saved.sfx : true,
        volume: saved.volume !== undefined ? Number(saved.volume) : 70,
        shake: saved.shake !== undefined ? saved.shake : true,
        particles: saved.particles !== undefined ? saved.particles : true,
        difficulty: saved.difficulty || 'arcade',
      };
    } catch {
      return { sfx: true, volume: 70, shake: true, particles: true, difficulty: 'arcade' };
    }
  }

  function saveSettings() {
    settings.sfx = setSfx.checked;
    settings.volume = Number(setVolume.value);
    settings.shake = setShake.checked;
    settings.particles = setParticles.checked;
    settings.difficulty = setDifficulty.value;
    localStorage.setItem(C.SETTINGS_KEY, JSON.stringify(settings));
    applySettingsToUI();
  }

  function applySettingsToUI() {
    setSfx.checked = settings.sfx;
    setVolume.value = String(settings.volume);
    setShake.checked = settings.shake;
    setParticles.checked = settings.particles;
    setDifficulty.value = settings.difficulty;
    audio.setVolume(settings.volume / 100);
    audio.setMuted(!settings.sfx);
    muteIcon.textContent = audio.muted ? '🔇' : '🔊';
  }

  function renderLevelCards() {
    levelCardsGrid.innerHTML = '';
    for (const cfg of C.LEVELS) {
      const locked = cfg.id > unlockedLevel;
      const best = levelBestScores[cfg.id] || 0;
      const card = document.createElement('div');
      card.className = `level-card ${locked ? 'locked' : 'unlocked'}`;
      card.innerHTML = `
        <div>
          <div class="level-card-head">
            <span>LEVEL ${cfg.id}</span>
            <span>${locked ? '🔒 LOCKED' : '✓ UNLOCKED'}</span>
          </div>
          <div class="level-card-title">${cfg.name}</div>
          <p class="level-card-obj">${cfg.markersGoal} Markers · ${cfg.switchesGoal} Switches · ${cfg.timeLimit}s</p>
        </div>
        <div>
          <div class="level-card-best">Best: ${best.toLocaleString()}</div>
          <button class="level-card-btn" type="button" ${locked ? 'disabled' : ''}>
            ${locked ? 'LOCKED' : best > 0 ? 'REPLAY' : 'PLAY'}
          </button>
        </div>
      `;
      const btn = card.querySelector('.level-card-btn');
      if (!locked) {
        btn.addEventListener('click', () => {
          selectedLevel = cfg.id;
          refreshLevelChips();
          startLevel(cfg.id, false);
        });
      }
      levelCardsGrid.appendChild(card);
    }
    btnLevelsContinue.textContent = `CONTINUE (LV ${unlockedLevel})`;
  }

  function refreshLevelChips() {
    levelChips.forEach((chip) => {
      const lvl = Number(chip.dataset.level);
      const locked = lvl > unlockedLevel;
      chip.classList.toggle('locked', locked);
      chip.classList.toggle('selected', lvl === selectedLevel);
      const names = { 1: 'LV 1 · Coastal', 2: 'LV 2 · Reef', 3: 'LV 3 · Storm' };
      chip.textContent = locked ? `🔒 ${names[lvl]}` : names[lvl];
    });
  }

  function formatTime(sec) {
    const clamped = Math.max(0, Math.ceil(sec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function popScorePill() {
    scorePill.classList.remove('pop');
    void scorePill.offsetWidth;
    scorePill.classList.add('pop');
  }

  function awardScore(points, popupText = null, popupColor = '#ffe66d') {
    if (points <= 0) return;
    score += points;
    popScorePill();
    if (popupText && settings.particles) {
      particles.popups.push({
        x: player.x,
        y: player.y - 36,
        text: popupText,
        life: 0.9,
        maxLife: 0.9,
        color: popupColor,
      });
    }
  }

  function penalizeWipeout(reason = 'WIPEOUT') {
    const penalty = 150;
    score = Math.max(0, score - penalty);
    combo = 1;
    comboTimer = 0;
    balancedStreakTimer = 0;
    highWaveTimer = 0;
    updateLivesHUD();
    maybeShake(12, 0.35);
    showBanner(`${reason}! -${penalty}`);
    if (settings.particles) {
      particles.popups.push({
        x: player.x,
        y: player.y - 36,
        text: `-${penalty}`,
        life: 0.95,
        maxLife: 0.95,
        color: '#ff5e7e',
      });
    }
    updateHUD();
    if (player.lives <= 0) {
      triggerGameOver('OUT OF SHIELDS!', 'Your surfer wiped out on the waves.');
    }
  }

  function showBanner(text) {
    trickBanner.textContent = text;
    trickBanner.classList.remove('hidden');
    bannerTimer = 1.6;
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

  function hideAllOverlays() {
    overlayStart.classList.add('hidden');
    overlayLevels.classList.add('hidden');
    overlayInstructions.classList.add('hidden');
    overlayCredits.classList.add('hidden');
    overlaySettings.classList.add('hidden');
    overlayPause.classList.add('hidden');
    overlayLevelComplete.classList.add('hidden');
    overlayVictory.classList.add('hidden');
    overlayGameOver.classList.add('hidden');
  }

  function startLoop() {
    if (rafId !== null) return;
    lastTime = performance.now();
    rafId = global.requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId !== null) {
      global.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function returnToTitle() {
    gameState = 'START';
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    trickBanner.classList.add('hidden');
    hideAllOverlays();
    refreshLevelChips();
    overlayStart.classList.remove('hidden');
    startLoop();
  }

  function startLevel(levelNum, preserveScore = false) {
    audio.startAfterInteraction();

    currentLevelIndex = Math.max(0, Math.min(C.LEVELS.length - 1, levelNum - 1));
    const cfg = getLevelConfig();

    wave.reset();
    particles.reset();
    entities.reset();
    player.reset();

    if (!preserveScore) score = 0;
    combo = 1;
    comboTimer = 0;
    timeRemaining = cfg.timeLimit;
    markersPassed = 0;
    switchesActivated = 0;
    switchCooldowns = { calm: 0, speed: 0, spawn: 0 };
    powerupCooldowns = { balanceShield: 0, energyCell: 0 };
    activeSwitchLabel = '';
    activeSwitchTimer = 0;
    finalChallengeWarned = false;
    lowWarnCooldown = 0;
    objectiveHintCooldown = 0;
    balancedStreakTimer = 0;
    highWaveTimer = 0;
    lastDisplayedScore = -1;
    lastDisplayedBest = -1;
    lastDisplayedCombo = -1;
    bannerTimer = 0;

    gameState = 'PLAYING';
    hideAllOverlays();
    hud.classList.remove('hidden');
    hudActiveSwitch.classList.add('hidden');

    if ('ontouchstart' in global || navigator.maxTouchPoints > 0) {
      touchControls.classList.remove('hidden');
    }

    updateLivesHUD();
    updateHUD();
    showBanner(`LEVEL ${cfg.id}: ${cfg.name.toUpperCase()}`);
    startLoop();
  }

  function togglePause() {
    if (gameState === 'PLAYING') {
      gameState = 'PAUSED';
      stopLoop();
      overlayPause.classList.remove('hidden');
    } else if (gameState === 'PAUSED') {
      gameState = 'PLAYING';
      overlayPause.classList.add('hidden');
      startLoop();
    }
  }

  function saveHighScore() {
    const cfg = getLevelConfig();
    const roundedScore = Math.floor(score);
    if (roundedScore > (levelBestScores[cfg.id] || 0)) {
      levelBestScores[cfg.id] = roundedScore;
      localStorage.setItem(C.LEVEL_BESTS_KEY, JSON.stringify(levelBestScores));
    }
    const isRecord = roundedScore > bestScore;
    if (isRecord) {
      bestScore = roundedScore;
      localStorage.setItem(C.STORAGE_KEY, String(bestScore));
      startBest.textContent = bestScore.toLocaleString();
    }
    return { roundedScore, isRecord };
  }

  function triggerLevelComplete() {
    const cfg = getLevelConfig();
    audio.playBoost();
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    trickBanner.classList.add('hidden');

    // Time bonus
    awardScore(Math.floor(timeRemaining) * 15);
    const { roundedScore, isRecord } = saveHighScore();

    const timeTaken = Math.max(0, cfg.timeLimit - timeRemaining);

    if (cfg.id >= C.LEVELS.length) {
      gameState = 'VICTORY';
      stopLoop();
      victoryScore.textContent = roundedScore.toLocaleString();
      victoryTime.textContent = formatTime(timeTaken);
      victoryMarkers.textContent = `${markersPassed}/${cfg.markersGoal}`;
      victorySwitchesFlips.textContent = `${switchesActivated} · ${player.totalFlips}`;
      victoryRecordBadge.classList.toggle('hidden', !isRecord);
      overlayVictory.classList.remove('hidden');
      return;
    }

    gameState = 'LEVEL_COMPLETE';
    stopLoop();
    if (unlockedLevel < cfg.id + 1) {
      unlockedLevel = cfg.id + 1;
      localStorage.setItem(C.UNLOCK_KEY, String(unlockedLevel));
    }

    completeTitle.textContent = `LEVEL ${cfg.id} COMPLETE!`;
    completeScore.textContent = roundedScore.toLocaleString();
    completeTime.textContent = formatTime(timeTaken);
    completeMarkers.textContent = `${markersPassed}/${cfg.markersGoal}`;
    completeSwitches.textContent = `${switchesActivated}/${cfg.switchesGoal}`;
    btnContinue.textContent = `CONTINUE TO LEVEL ${cfg.id + 1}`;
    overlayLevelComplete.classList.remove('hidden');
  }

  function triggerGameOver(titleText = 'LEVEL FAILED!', reasonText = 'Your surfer wiped out.') {
    gameState = 'GAMEOVER';
    stopLoop();
    audio.playGameOver();
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    trickBanner.classList.add('hidden');

    const cfg = getLevelConfig();
    const { roundedScore, isRecord } = saveHighScore();

    gameOverTitle.textContent = titleText;
    gameOverReason.textContent = reasonText;
    finalScore.textContent = roundedScore.toLocaleString();
    finalBest.textContent = bestScore.toLocaleString();
    finalMarkers.textContent = `${markersPassed}/${cfg.markersGoal}`;
    finalSwitches.textContent = `${switchesActivated}/${cfg.switchesGoal}`;
    newRecordBadge.classList.toggle('hidden', !isRecord);
    overlayGameOver.classList.remove('hidden');
  }

  function intersectsCircleRect(cx, cy, r, rx, ry, halfW, halfH) {
    const closestX = Math.max(rx - halfW, Math.min(cx, rx + halfW));
    const closestY = Math.max(ry - halfH, Math.min(cy, ry + halfH));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= r * r;
  }

  function activateSwitch(e) {
    const type = e.switchType;
    if (switchCooldowns[type] > 0) {
      showBanner(`${type.toUpperCase()} SWITCH ON COOLDOWN!`);
      return;
    }

    e.collected = true;
    switchesActivated += 1;
    switchCooldowns[type] = C.SWITCH_COOLDOWN;
    awardScore(120, '+120 SWITCH', '#00f5d4');
    audio.playSwitch();

    if (type === 'calm') {
      wave.activateCalm(C.CALM_WAVE_DURATION);
      activeSwitchLabel = 'CALM WAVE';
      activeSwitchTimer = C.CALM_WAVE_DURATION;
      if (settings.particles) particles.emitCollectionBurst(e.x, e.y, 'CALM WAVE!');
      showBanner('CALM WAVE ACTIVATED!');
    } else if (type === 'speed') {
      player.boostTimer = Math.max(player.boostTimer, C.SPEED_SWITCH_DURATION);
      activeSwitchLabel = 'SPEED SURGE';
      activeSwitchTimer = C.SPEED_SWITCH_DURATION;
      if (settings.particles) particles.emitCollectionBurst(e.x, e.y, 'SPEED SURGE!');
      showBanner('SPEED BOOST ACTIVATED!');
    } else if (type === 'spawn') {
      entities.spawnMarkerCluster(wave);
      activeSwitchLabel = 'MARKERS SPAWNED';
      activeSwitchTimer = 2.5;
      if (settings.particles) particles.emitCollectionBurst(e.x, e.y, 'MARKERS!');
      showBanner('MARKER SPAWN ACTIVATED!');
    }
    updateHUD();
  }

  function checkCollisions(dt) {
    for (const e of entities.items) {
      if (e.collected || e.hit) continue;

      if (e.kind === 'finishLine') {
        if (player.x >= e.x - 24) {
          e.collected = true;
          triggerLevelComplete();
          return;
        }
        continue;
      }

      if (e.kind === 'dangerZone') {
        if (
          player.wipeoutTimer <= 0 &&
          player.invulnTimer <= 0 &&
          player.boostTimer <= 0 &&
          intersectsCircleRect(player.x, player.y, C.PLAYER_RADIUS, e.x, e.y, e.halfW, e.halfH)
        ) {
          player.balance = Math.max(0, player.balance - 46 * dt);
          player.energy = Math.max(0, player.energy - 14 * dt);
          player.balanceTilt = Math.sin(wave.time * 28) * 0.85;
          if (settings.particles && Math.random() < 0.65) {
            particles.emit(player.x, player.y + 8, 2, {
              vxMin: -180,
              vxMax: 80,
              vyMin: -160,
              vyMax: -40,
              sizeMin: 2.5,
              sizeMax: 5,
              lifeMin: 0.2,
              lifeMax: 0.45,
              color: '#ff5e7e',
              gravity: 540,
            });
          }
          if (player.energy <= 0) {
            triggerGameOver('ENERGY DEPLETED!', 'Dangerous wave zones drained all your energy.');
            return;
          }
          if (player.balance <= 0) {
            player.applyObstacleCollision(0, wave, {
              onBalanceWipeout: () => penalizeWipeout('DANGER ZONE WIPEOUT'),
            });
          }
          updateHUD();
        }
        continue;
      }

      const ey = e.y + (e.kind === 'marker' ? 0 : e.bobOffset || 0);
      const isRect = e.kind === 'debris' || e.kind === 'barrier';
      const collided = isRect
        ? intersectsCircleRect(player.x, player.y, C.PLAYER_RADIUS - 2, e.x, ey, e.halfW, e.halfH)
        : (e.x - player.x) ** 2 + (ey - player.y) ** 2 <= (e.radius + C.PLAYER_RADIUS - 2) ** 2;

      if (collided) {
        if (e.kind === 'marker') {
          e.collected = true;
          markersPassed += 1;
          comboTimer = Math.max(comboTimer, 3.6);
          player.addEnergy(C.ENERGY_MARKER_GAIN);
          awardScore(100);
          if (settings.particles) particles.emitCollectionBurst(e.x, e.y, '+100');
          audio.playMarker();
          showBanner(`MARKER ${e.label} +100!`);
          updateHUD();
        } else if (e.kind === 'switch') {
          activateSwitch(e);
        } else if (e.kind === 'orb') {
          e.collected = true;
          comboTimer = 3.2;
          player.addEnergy(C.ENERGY_ORB_GAIN);
          awardScore(50 * combo, `+${50 * combo}`, '#ffe66d');
          if (settings.particles) particles.emitSparkle(e.x, e.y, '#ffe66d');
          audio.playOrb(combo);
          updateHUD();
        } else if (e.kind === 'boostRing') {
          e.collected = true;
          player.activateBoost();
          player.addEnergy(25);
          combo = Math.min(10, combo + 1);
          comboTimer = 4.0;
          awardScore(150 * combo, `+${150 * combo}`, '#00f5d4');
          if (settings.particles) particles.emitSparkle(e.x, e.y, '#00f5d4');
          audio.playBoost();
          showBanner(`BOOST RING! x${combo}`);
          updateHUD();
        } else if (e.kind === 'balanceShield') {
          e.collected = true;
          if (powerupCooldowns.balanceShield <= 0) {
            player.balanceProtectTimer = 6.0;
            powerupCooldowns.balanceShield = 12.0;
            awardScore(90, '+90 BALANCE SHIELD', '#38bdf8');
            showBanner('BALANCE PROTECTION (6s)!');
          } else {
            awardScore(50, '+50', '#38bdf8');
          }
          if (settings.particles) particles.emitSparkle(e.x, e.y, '#38bdf8');
          audio.playShield();
          updateHUD();
        } else if (e.kind === 'energyCell') {
          e.collected = true;
          if (powerupCooldowns.energyCell <= 0) {
            player.addEnergy(45);
            powerupCooldowns.energyCell = 10.0;
            awardScore(90, '+45 ENERGY', '#e879f9');
            showBanner('ENERGY REFILLED!');
          } else {
            player.addEnergy(18);
            awardScore(40, '+18 ENERGY', '#e879f9');
          }
          if (settings.particles) particles.emitSparkle(e.x, e.y, '#e879f9');
          audio.playOrb(combo + 1);
          updateHUD();
        } else if (e.kind === 'shield') {
          e.collected = true;
          if (player.lives < C.MAX_LIVES) {
            player.lives += 1;
            updateLivesHUD();
          } else {
            awardScore(200, '+200', '#72efdd');
          }
          if (settings.particles) particles.emitSparkle(e.x, e.y, '#72efdd');
          audio.playShield();
          showBanner('SHIELD RESTORED!');
          updateHUD();
        } else {
          e.hit = true;
          if (player.boostTimer > 0) {
            awardScore(100 * combo, `+${100 * combo}`, '#ff5e7e');
            if (settings.particles) particles.emitSparkle(e.x, ey, '#ff5e7e');
            maybeShake(5, 0.14);
          } else {
            const penalty = e.kind === 'debris' ? 32 : 42;
            const hitApplied = player.applyObstacleCollision(penalty, wave, {
              onBalanceWipeout: () => penalizeWipeout('BALANCE WIPEOUT'),
            });
            if (hitApplied) {
              combo = 1;
              comboTimer = 0;
              if (settings.particles) {
                particles.emitSplash(player.x, player.y, 1.9);
                particles.emitSparkle(e.x, ey, '#ff5e7e');
              }
              maybeShake(10, 0.28);
              audio.playHit();
              if (player.balance > 0) {
                showBanner(`HIT! -${penalty}% BALANCE`);
              }
              updateHUD();
            }
          }
        }
      } else if (
        !e.nearMissed &&
        (e.kind === 'rock' || e.kind === 'debris' || e.kind === 'barrier' || e.kind === 'mine' || e.kind === 'buoy' || e.kind === 'drone')
      ) {
        const dxN = e.x - player.x;
        const dyN = ey - player.y;
        const nearDist = (e.radius || e.halfW || 22) + C.PLAYER_RADIUS + 42;
        if (dxN < -10 && dxN > -60 && dxN * dxN + dyN * dyN <= nearDist * nearDist) {
          e.nearMissed = true;
          const pts = 75 * combo;
          awardScore(pts, `+${pts} NEAR MISS!`, '#00f5d4');
          audio.playOrb(combo);
          updateHUD();
        }
      }
    }
  }

  function updateHUD() {
    const cfg = getLevelConfig();
    const roundedScore = Math.floor(score);
    if (roundedScore > sessionBest) sessionBest = roundedScore;

    if (roundedScore !== lastDisplayedScore) {
      lastDisplayedScore = roundedScore;
      hudScore.textContent = roundedScore.toLocaleString();
    }
    if (sessionBest !== lastDisplayedBest) {
      lastDisplayedBest = sessionBest;
      hudBest.textContent = sessionBest.toLocaleString();
    }
    if (combo !== lastDisplayedCombo) {
      lastDisplayedCombo = combo;
      hudCombo.textContent = `x${combo}`;
      comboPill.classList.toggle('active', combo > 1);
    }

    hudLevel.textContent = `${cfg.id}/${C.LEVELS.length}`;
    hudMarkers.textContent = `${markersPassed}/${cfg.markersGoal}`;
    hudSwitches.textContent = `${switchesActivated}/${cfg.switchesGoal}`;

    // Timer bar
    const timePct = Math.max(0, Math.min(100, (timeRemaining / cfg.timeLimit) * 100));
    hudTimer.textContent = formatTime(timeRemaining);
    hudTimerFill.style.width = `${timePct}%`;
    const timeLow = timeRemaining <= 15;
    hudTimerFill.classList.toggle('low', timeLow);
    timerCard.classList.toggle('warn-pulse', timeLow);

    // Balance bar (0-100)
    const bal = Math.round(player.balance);
    hudBalanceFill.style.width = `${bal}%`;
    hudBalanceVal.textContent = `${bal}%`;
    hudBalanceFill.classList.toggle('mid', bal < 65 && bal >= 30);
    hudBalanceFill.classList.toggle('low', bal < 30);
    hudBalanceVal.classList.toggle('warn', bal < 30);
    balanceCard.classList.toggle('warn-pulse', bal < 25);

    // Energy bar (0-100)
    const energyPct = Math.round((player.energy / C.ENERGY_MAX) * 100);
    hudEnergyFill.style.width = `${energyPct}%`;
    hudEnergyPct.textContent = `${energyPct}%`;
    const energyLow = energyPct < 25;
    hudEnergyFill.classList.toggle('low', energyLow);
    energyCard.classList.toggle('warn-pulse', energyLow);

    if (activeSwitchTimer > 0) {
      hudActiveSwitch.textContent = `${activeSwitchLabel} ${Math.ceil(activeSwitchTimer)}s`;
      hudActiveSwitch.classList.remove('hidden');
    } else {
      hudActiveSwitch.classList.add('hidden');
    }
  }

  function update(dt) {
    const cfg = getLevelConfig();

    if (gameState === 'START') {
      wave.update(dt, 180, C.LEVELS[selectedLevel - 1] || C.LEVELS[0]);
      player.animTime += dt;
      player.y = wave.getHeightAt(player.x) - 12;
      player.angle = wave.getAngleAt(player.x);
      return;
    }

    if (gameState !== 'PLAYING') return;

    // Countdown timer
    timeRemaining -= dt;
    if (timeRemaining <= 0) {
      timeRemaining = 0;
      updateHUD();
      triggerGameOver('TIME EXHAUSTED!', 'You ran out of time before reaching the Finish Line.');
      return;
    }

    // Switch & powerup cooldowns
    for (const k of Object.keys(switchCooldowns)) {
      if (switchCooldowns[k] > 0) switchCooldowns[k] = Math.max(0, switchCooldowns[k] - dt);
    }
    for (const k of Object.keys(powerupCooldowns)) {
      if (powerupCooldowns[k] > 0) powerupCooldowns[k] = Math.max(0, powerupCooldowns[k] - dt);
    }
    if (activeSwitchTimer > 0) activeSwitchTimer = Math.max(0, activeSwitchTimer - dt);
    if (lowWarnCooldown > 0) lowWarnCooldown = Math.max(0, lowWarnCooldown - dt);
    if (objectiveHintCooldown > 0) objectiveHintCooldown = Math.max(0, objectiveHintCooldown - dt);

    const preset = C.DIFFICULTY[settings.difficulty] || C.DIFFICULTY.arcade;
    const difficulty = Math.min(1, wave.scrollDistance / cfg.finishDistance);
    const baseSpeed = Math.min(
      C.MAX_SPEED,
      (cfg.baseSpeed + (wave.scrollDistance / 1000) * C.SPEED_RAMP) * preset.speedMult
    );
    const speed = Math.max(
      240,
      baseSpeed + player.waveMomentum + (player.boostTimer > 0 ? C.BOOST_SPEED_BONUS : 0)
    );

    wave.update(dt, speed, cfg);

    // Level 3 Final Surfing Challenge alert
    if (cfg.id === 3 && !finalChallengeWarned && wave.scrollDistance >= cfg.finishDistance * 0.72) {
      finalChallengeWarned = true;
      showBanner('FINAL SURFING CHALLENGE!');
    }

    // Spawn Finish Line once distance & objectives are met
    if (wave.scrollDistance >= cfg.finishDistance && !entities.finishSpawned) {
      if (markersPassed >= cfg.markersGoal && switchesActivated >= cfg.switchesGoal) {
        entities.spawnFinishLine(wave);
        showBanner('FINISH LINE AHEAD!');
      } else if (objectiveHintCooldown <= 0) {
        objectiveHintCooldown = 4.0;
        const needM = Math.max(0, cfg.markersGoal - markersPassed);
        const needS = Math.max(0, cfg.switchesGoal - switchesActivated);
        showBanner(
          needM > 0
            ? `COLLECT ${needM} MORE MARKER${needM > 1 ? 'S' : ''}!`
            : `ACTIVATE ${needS} MORE SWITCH${needS > 1 ? 'ES' : ''}!`
        );
      }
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
          const pts = 250 * count * combo;
          awardScore(pts, `+${pts}`, '#00f5d4');
          audio.playBoost();
          showBanner(`CLEAN LANDING! x${combo}`);
        },
        onRoughLanding() {
          combo = 1;
          comboTimer = 0;
          balancedStreakTimer = 0;
          maybeShake(7, 0.2);
          showBanner('ROUGH LANDING!');
        },
        onSlamBoost() {
          const pts = 80 * combo;
          awardScore(pts, `+${pts}`, '#ffe66d');
          audio.playBoost();
          showBanner('WAVE CARVE BOOST!');
        },
        onBalanceWipeout: () => penalizeWipeout('BALANCE WIPEOUT'),
        onEnergyEmpty: () =>
          triggerGameOver('ENERGY DEPLETED!', 'You ran out of surfing energy.'),
      },
      settings.particles,
      cfg
    );

    if (gameState !== 'PLAYING') return;

    entities.update(dt, speed, wave, difficulty, player.lives, preset.spawnMult, cfg);
    particles.update(dt, speed);
    checkCollisions(dt);

    if (gameState !== 'PLAYING') return;

    // High-speed surfing water spray particles
    if (settings.particles && speed > 620 && player.onWave && Math.random() < 0.7) {
      particles.emit(player.x - 24, player.y + 8, 2, {
        vxMin: -260,
        vxMax: -120,
        vyMin: -110,
        vyMax: -20,
        sizeMin: 2,
        sizeMax: 4.5,
        lifeMin: 0.16,
        lifeMax: 0.34,
        color: '#e0fbfc',
        gravity: 380,
      });
    }

    // Low resource warnings
    if (lowWarnCooldown <= 0) {
      if (player.energy < 22) {
        lowWarnCooldown = 3.5;
        showBanner('WARNING: LOW ENERGY!');
      } else if (player.balance < 22) {
        lowWarnCooldown = 3.5;
        showBanner('WARNING: LOW BALANCE! PRESS SPACE');
      } else if (timeRemaining <= 12) {
        lowWarnCooldown = 4.0;
        showBanner('HURRY! TIME RUNNING LOW!');
      }
    }

    score += speed * dt * 0.08 * combo;

    if (player.onWave && player.wipeoutTimer <= 0 && player.balance >= 70) {
      balancedStreakTimer += dt;
      if (balancedStreakTimer >= 3.0) {
        balancedStreakTimer = 0;
        combo = Math.min(10, combo + 1);
        comboTimer = 4.0;
        const pts = 75 * combo;
        awardScore(pts, `+${pts} BALANCED`, '#00f5d4');
        showBanner(`BALANCED STREAK! x${combo}`);
      }
    } else {
      balancedStreakTimer = 0;
    }

    const onHighWave = wave.getIntensity() >= 1.2 || wave.getHeightAt(player.x) < C.WAVE_BASE_Y - 50;
    if (player.wipeoutTimer <= 0 && onHighWave) {
      highWaveTimer += dt;
      if (highWaveTimer >= 2.5) {
        highWaveTimer = 0;
        const pts = 60 * combo;
        awardScore(pts, `+${pts} HIGH WAVE`, '#ffe66d');
      }
    } else {
      highWaveTimer = Math.max(0, highWaveTimer - dt * 0.5);
    }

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
    if (gameState !== 'PLAYING' && gameState !== 'START') {
      rafId = null;
      return;
    }

    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    const activeCfg = gameState === 'START' ? C.LEVELS[selectedLevel - 1] : getLevelConfig();
    renderer.render(dt, { wave, entities, player, particles, levelConfig: activeCfg });

    if (gameState === 'PLAYING' || gameState === 'START') {
      rafId = global.requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  // Input Listeners
  global.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (gameState === 'PLAYING') {
        player.queueJump();
      } else if (gameState === 'GAMEOVER') {
        startLevel(currentLevelIndex + 1, false);
      }
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (gameState === 'PLAYING') {
        if (player.recoverBalance(audio, wave)) {
          showBanner('BALANCE RECOVERED!');
          updateHUD();
        }
      } else if (gameState === 'GAMEOVER') {
        startLevel(currentLevelIndex + 1, false);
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
        updateHUD();
      }
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (gameState === 'PLAYING' || gameState === 'PAUSED') togglePause();
    } else if (e.code === 'KeyR') {
      if (gameState === 'PLAYING' || gameState === 'PAUSED') startLevel(currentLevelIndex + 1, false);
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
      updateHUD();
    }
  });
  touchRecover.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (gameState === 'PLAYING' && player.recoverBalance(audio, wave)) {
      showBanner('BALANCE RECOVERED!');
      updateHUD();
    }
  });

  // Level Select Chips
  levelChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const lvl = Number(chip.dataset.level);
      if (lvl <= unlockedLevel) {
        selectedLevel = lvl;
        refreshLevelChips();
      }
    });
  });

  // UI Buttons
  btnStart.addEventListener('click', () => startLevel(selectedLevel, false));
  btnOpenLevels.addEventListener('click', () => {
    audio.startAfterInteraction();
    renderLevelCards();
    overlayStart.classList.add('hidden');
    overlayLevels.classList.remove('hidden');
  });
  btnLevelsContinue.addEventListener('click', () => startLevel(unlockedLevel, false));
  btnLevelsBack.addEventListener('click', () => {
    overlayLevels.classList.add('hidden');
    overlayStart.classList.remove('hidden');
  });
  btnContinue.addEventListener('click', () => startLevel(currentLevelIndex + 2, true));
  btnReplayComplete.addEventListener('click', () => startLevel(currentLevelIndex + 1, false));
  btnRestart.addEventListener('click', () => startLevel(currentLevelIndex + 1, false));
  btnRestartPause.addEventListener('click', () => startLevel(currentLevelIndex + 1, false));
  btnHudRestart.addEventListener('click', () => startLevel(currentLevelIndex + 1, false));
  btnVictoryReplay.addEventListener('click', () => startLevel(1, false));
  btnResume.addEventListener('click', togglePause);
  btnPause.addEventListener('click', togglePause);
  btnHomePause.addEventListener('click', returnToTitle);
  btnHomeComplete.addEventListener('click', returnToTitle);
  btnHomeGameOver.addEventListener('click', returnToTitle);
  btnVictoryHome.addEventListener('click', returnToTitle);

  btnCredits.addEventListener('click', () => {
    overlayStart.classList.add('hidden');
    overlayCredits.classList.remove('hidden');
  });
  btnCreditsBack.addEventListener('click', () => {
    overlayCredits.classList.add('hidden');
    overlayStart.classList.remove('hidden');
  });

  setVolume.addEventListener('input', () => {
    settings.volume = Number(setVolume.value);
    audio.setVolume(settings.volume / 100);
  });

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
  startLoop();
})(window);
