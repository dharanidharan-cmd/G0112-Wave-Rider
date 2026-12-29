(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});

  WaveRider.CONSTANTS = {
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    STORAGE_KEY: 'wave_rider_best_score_v1',
    SETTINGS_KEY: 'wave_rider_settings_v1',
    UNLOCK_KEY: 'wave_rider_unlocked_level_v1',

    // Physics
    GRAVITY: 1950,
    DIVE_GRAVITY_MULT: 2.35,
    JUMP_VELOCITY: -760,
    CREST_LAUNCH_BONUS: 190,
    COYOTE_TIME: 0.11,
    JUMP_BUFFER_TIME: 0.12,
    FLIP_SPEED: 7.4,

    // Smooth horizontal movement
    PLAYER_ACCEL: 1550,
    PLAYER_DRAG: 7.5,
    PLAYER_MAX_VX: 340,
    PLAYER_MIN_X: 110,
    PLAYER_DEFAULT_X: 280,
    PLAYER_MAX_X: 620,
    PLAYER_MIN_Y: 68,
    PLAYER_RADIUS: 22,
    MAX_LIVES: 3,

    // Speed & Progression
    BASE_SPEED: 410,
    MAX_SPEED: 940,
    SPEED_RAMP: 4.5,
    BOOST_SPEED_BONUS: 250,
    BOOST_DURATION: 2.4,

    // Energy & Balance (0..100)
    ENERGY_MAX: 100,
    ENERGY_BOOST_COST: 28,
    ENERGY_RECOVERY_COST: 12,
    ENERGY_SAFE_REGEN: 7.5,
    ENERGY_ORB_GAIN: 9,
    ENERGY_MARKER_GAIN: 16,

    // Environmental Switches
    SWITCH_COOLDOWN: 8.0,
    CALM_WAVE_DURATION: 6.0,
    SPEED_SWITCH_DURATION: 4.5,

    // Wave baseline
    WAVE_BASE_Y: 475,

    // Difficulty presets
    DIFFICULTY: {
      chill: { speedMult: 0.88, spawnMult: 1.2 },
      arcade: { speedMult: 1.0, spawnMult: 1.0 },
      pro: { speedMult: 1.15, spawnMult: 0.85 },
    },

    // 3 Structured Levels
    LEVELS: [
      {
        id: 1,
        name: 'Coastal Training',
        theme: 'coastal',
        subtitle: 'Small predictable waves · Collect 10 Markers & reach the Finish Line',
        timeLimit: 90,
        markersGoal: 10,
        switchesGoal: 0,
        finishDistance: 9200,
        baseSpeed: 390,
        waveIntensity: 0.65,
        waveSpeedMult: 0.85,
        energyDrainMult: 0.55,
        balanceDrainMult: 0.65,
        allowedHazards: ['rock', 'debris'],
      },
      {
        id: 2,
        name: 'Cloudy Reef',
        theme: 'cloudy',
        subtitle: 'Faster swells & Danger Zones · 15 Markers, 2 Switches & Finish Line',
        timeLimit: 82,
        markersGoal: 15,
        switchesGoal: 2,
        finishDistance: 13200,
        baseSpeed: 455,
        waveIntensity: 1.08,
        waveSpeedMult: 1.12,
        energyDrainMult: 1.1,
        balanceDrainMult: 1.05,
        allowedHazards: ['rock', 'debris', 'barrier', 'dangerZone', 'drone'],
      },
      {
        id: 3,
        name: 'Stormy Sunset Finale',
        theme: 'storm',
        subtitle: 'Giant unpredictable waves · 20 Markers, 3 Switches & Final Challenge',
        timeLimit: 88,
        markersGoal: 20,
        switchesGoal: 3,
        finishDistance: 17500,
        baseSpeed: 510,
        waveIntensity: 1.48,
        waveSpeedMult: 1.35,
        energyDrainMult: 1.35,
        balanceDrainMult: 1.3,
        allowedHazards: ['rock', 'debris', 'barrier', 'dangerZone', 'mine', 'drone'],
      },
    ],
  };
})(window);
