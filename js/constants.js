(function (global) {
  'use strict';

  const WaveRider = (global.WaveRider = global.WaveRider || {});

  WaveRider.CONSTANTS = {
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    STORAGE_KEY: 'wave_rider_best_score_v1',

    // Physics
    GRAVITY: 1950,
    DIVE_GRAVITY_MULT: 2.35,
    JUMP_VELOCITY: -760,
    CREST_LAUNCH_BONUS: 190,
    COYOTE_TIME: 0.11,
    JUMP_BUFFER_TIME: 0.12,
    FLIP_SPEED: 7.4, // rad/s

    // Speed & progression
    BASE_SPEED: 430,
    MAX_SPEED: 880,
    SPEED_RAMP: 5.5,
    BOOST_SPEED_BONUS: 260,
    BOOST_DURATION: 2.6,

    // Player placement
    PLAYER_MIN_X: 160,
    PLAYER_DEFAULT_X: 280,
    PLAYER_MAX_X: 460,
    PLAYER_RADIUS: 22,
    MAX_LIVES: 3,

    // Wave baseline
    WAVE_BASE_Y: 475,
  };
})(window);
