(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});

  WaveRider.CONSTANTS = {
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    STORAGE_KEY: 'wave_rider_best_score_v1',
    SETTINGS_KEY: 'wave_rider_settings_v1',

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
    BASE_SPEED: 430,
    MAX_SPEED: 920,
    SPEED_RAMP: 5.5,
    BOOST_SPEED_BONUS: 260,
    BOOST_DURATION: 2.4,
    LEVEL_DISTANCE_STEP: 5500,

    // Energy & Balance
    ENERGY_MAX: 100,
    ENERGY_BOOST_COST: 30,
    ENERGY_PASSIVE_REGEN: 4.5,
    ENERGY_ORB_GAIN: 8,
    ENERGY_MARKER_GAIN: 22,

    // Wave baseline
    WAVE_BASE_Y: 475,

    // Difficulty presets
    DIFFICULTY: {
      chill: { speedMult: 0.85, spawnMult: 1.25 },
      arcade: { speedMult: 1.0, spawnMult: 1.0 },
      pro: { speedMult: 1.18, spawnMult: 0.82 },
    },
  };
})(window);
