/**
 * game.js
 * Central GameState object, state machine (setState), requestAnimationFrame loop
 * with delta-time, input integration (aim/fire/pause/restart/FPS), and rendering.
 */

import {
  drawHUD,
  drawDebugFPS,
  drawDebugHitboxes,
  drawPauseOverlay,
  drawScoreBreakdown,
  drawGuidedOverlay,
  drawLevelBanner,
  drawMenuScreen,
  getMenuButtons,
  drawInstructionsScreen,
  getInstructionsButtons,
  getEndScreenButtons,
  getInGameRestartButton,
  drawInGameRestartButton,
  getMuteButton,
  drawMuteButton,
} from './ui.js';
import { Feedback } from './feedback.js';
import { AudioFX } from './audio.js';
import { HIT_RESULTS, TARGET_STATES, TargetSpawner, tryHit } from './target.js';
import { pointInCircle, pointInAABB } from './sprite.js';
import { createSwitch } from './switches.js';
import { getLevelConfig, TOTAL_LEVELS } from './levels.js';
import {
  initInput,
  wasKeyPressed,
  wasFirePressed,
  clearJustPressed,
  updatePlayer,
  renderPlayer,
  PlayerState,
} from './player.js';

const MAX_DT_SECONDS = 0.1;
const FPS_SAMPLE_INTERVAL = 0.25;

export const SCORE_CONFIG = {
  PERFECT_POINTS: 200,
  GOOD_POINTS: 100,
  BONUS_POINTS: 500,
  DECOY_PENALTY: 150,
  COMBO_STEP: 0.5,
  MAX_MULTIPLIER: 5,
  TIME_BONUS_PER_SECOND: 25,
};

/**
 * Valid game states for Target Pulse.
 */
export const STATES = Object.freeze({
  MENU: 'MENU',
  TUTORIAL: 'TUTORIAL',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  WIN: 'WIN',
  LOSE: 'LOSE',
});

const VALID_STATE_SET = new Set(Object.values(STATES));

/**
 * Central game-state object storing all run metrics, level/timer data,
 * loop timing, and state machine status.
 */
export const GameState = {
  width: 960,
  height: 540,
  dpr: 1,

  // State machine
  currentState: STATES.MENU,
  previousState: null,

  // Core gameplay metrics
  score: 0,
  hitScore: 0,
  timeBonus: 0,
  timer: 45,
  level: 1,
  shotsLeft: Infinity,
  maxShots: 0,
  misses: 0,
  maxMisses: 5,
  combo: 0,
  maxCombo: 0,
  targetsHit: 0,
  perfectHits: 0,
  goodHits: 0,
  targetGoal: 8,

  // Snapshot at start of current level so Restart cleanly resets only this level
  _levelStartSnapshot: null,

  // Loop & debug flags
  guided: false,
  tutorialStep: 0,
  guidedTarget: null,
  loseReason: '',
  paused: false,
  showFps: false,
  debugMode: false,
  timeScale: 1,
  targets: [],
  switches: [],
  pulseTickTimer: 0,
  uiTransition: 1,
  elapsedTime: 0,
  lastDt: 0,
  fps: 0,
  _fpsFrames: 0,
  _fpsAccumulator: 0,
  _lastTimestamp: 0,
  _rafId: null,
};

export const spawner = new TargetSpawner();

/**
 * Transitions GameState to a new valid state.
 * Preserves previousState when entering PAUSED so resuming restores it.
 * @param {string} nextState - One of STATES.*
 * @returns {string} The active state after transition
 */
export function setState(nextState) {
  if (!VALID_STATE_SET.has(nextState)) {
    throw new Error(`Invalid GameState transition target: "${nextState}"`);
  }

  if (nextState === GameState.currentState) {
    return GameState.currentState;
  }

  if (nextState === STATES.PAUSED) {
    GameState.previousState = GameState.currentState;
    GameState.paused = true;
  } else {
    if (GameState.currentState === STATES.PAUSED) {
      GameState.paused = false;
    }
    GameState.previousState = GameState.currentState;
  }

  GameState.currentState = nextState;
  GameState.uiTransition = 0;
  return GameState.currentState;
}

/**
 * Loads level `n` from levels.js, resetting entities, spawner, switches,
 * timer, shot/miss limits, and target goal.
 * @param {number} n - 1-based level number
 * @param {{ resetScore?: boolean }} [options]
 */
export function loadLevel(n, { resetScore = n === 1 } = {}) {
  const config = getLevelConfig(n) || getLevelConfig(1);
  if (!config) {
    throw new Error(`Unable to load level ${n}`);
  }

  GameState.level = config.id;
  GameState.levelName = config.name;
  GameState.guided = Boolean(config.guided);
  GameState.timer = config.timer;
  GameState.targetGoal = config.targetGoal;
  GameState.maxShots = config.maxShots;
  GameState.shotsLeft = config.maxShots > 0 ? config.maxShots : Infinity;
  GameState.maxMisses = config.maxMisses;
  GameState.zoneMin = config.zoneMin;
  GameState.zoneMax = config.zoneMax;

  if (resetScore) {
    GameState.score = 0;
    GameState.hitScore = 0;
    GameState.timeBonus = 0;
    GameState.perfectHits = 0;
    GameState.goodHits = 0;
    GameState.maxCombo = 0;
  }

  GameState._levelStartSnapshot = {
    score: GameState.score,
    hitScore: GameState.hitScore,
    timeBonus: GameState.timeBonus,
    perfectHits: GameState.perfectHits,
    goodHits: GameState.goodHits,
    maxCombo: GameState.maxCombo,
  };

  GameState.misses = 0;
  GameState.combo = 0;
  GameState.targetsHit = 0;
  GameState.targets = [];
  GameState.switches = config.switches.map((sw) => createSwitch(sw));
  GameState.tutorialStep = 0;
  GameState.guidedTarget = null;
  GameState.loseReason = '';
  GameState.pulseTickTimer = 0;
  GameState.elapsedTime = 0;
  GameState.paused = false;
  PlayerState.cooldownTimer = 0;
  PlayerState.fireFlashTimer = 0;
  PlayerState.recoil = 0;
  PlayerState.justFired = false;
  Feedback.reset();

  spawner.reset({
    ...config.spawner,
    zoneMin: config.zoneMin,
    zoneMax: config.zoneMax,
  });
}

/**
 * Starts or restarts a full run from Level 1 into PLAYING state.
 */
export function startGame() {
  loadLevel(1, { resetScore: true });
  setState(STATES.PLAYING);
}

/**
 * Cleanly restarts the current level (restoring pre-level score snapshot,
 * clearing all targets, switches, timers, and feedback) with no leftover state.
 */
export function restartCurrentLevel() {
  if (GameState.currentState === STATES.MENU || GameState.currentState === STATES.TUTORIAL) {
    return;
  }

  if (GameState.currentState === STATES.WIN) {
    startGame();
    return;
  }

  const snap = GameState._levelStartSnapshot;
  if (snap) {
    GameState.score = snap.score;
    GameState.hitScore = snap.hitScore;
    GameState.timeBonus = snap.timeBonus;
    GameState.perfectHits = snap.perfectHits;
    GameState.goodHits = snap.goodHits;
    GameState.maxCombo = snap.maxCombo;
  }

  loadLevel(GameState.level, { resetScore: GameState.level === 1 });
  setState(STATES.PLAYING);
}

/**
 * Alias kept for backward compatibility.
 */
export function restartGame() {
  restartCurrentLevel();
}

/**
 * Computes the combo multiplier for a given streak count.
 * @param {number} combo
 * @returns {number}
 */
export function getComboMultiplier(combo) {
  if (combo <= 1) {
    return 1;
  }
  return Math.min(
    SCORE_CONFIG.MAX_MULTIPLIER,
    1 + (combo - 1) * SCORE_CONFIG.COMBO_STEP
  );
}

/**
 * Applies a shot evaluation result to GameState (points, combo, misses)
 * and spawns accuracy + floating score feedback.
 * @param {'PERFECT'|'GOOD'|'EARLY'|'LATE'|'MISS'} result
 * @param {number} x
 * @param {number} y
 * @param {import('./target.js').Target|null} [target=null]
 * @returns {number} Points awarded for this shot
 */
export function applyShotResult(result, x, y, target = null) {
  Feedback.triggerResult(result, x, y, target);

  if (result === HIT_RESULTS.PERFECT || result === HIT_RESULTS.GOOD) {
    GameState.combo += 1;
    GameState.maxCombo = Math.max(GameState.maxCombo, GameState.combo);
    GameState.targetsHit += 1;

    if (result === HIT_RESULTS.PERFECT) {
      GameState.perfectHits += 1;
    } else {
      GameState.goodHits += 1;
    }

    const basePoints = target?.isBonus
      ? SCORE_CONFIG.BONUS_POINTS
      : result === HIT_RESULTS.PERFECT
        ? SCORE_CONFIG.PERFECT_POINTS
        : SCORE_CONFIG.GOOD_POINTS;
    const multiplier = getComboMultiplier(GameState.combo);
    const points = Math.round(basePoints * multiplier);

    GameState.hitScore += points;
    GameState.score += points;

    const popupColor = target?.isBonus
      ? '#ffd700'
      : result === HIT_RESULTS.PERFECT
        ? '#00ff9d'
        : '#00f5ff';
    if (target?.isBonus) {
      Feedback.spawnPopup('BONUS!', x, y - 16, '#ffd700');
    }
    Feedback.spawnScorePopup(points, x, y, multiplier, popupColor);
    AudioFX.playHit(result === HIT_RESULTS.PERFECT);
    return points;
  }

  // Decoy hit costs points and a miss, and resets combo
  if (result === HIT_RESULTS.DECOY) {
    GameState.combo = 0;
    GameState.misses += 1;
    GameState.score = Math.max(0, GameState.score - SCORE_CONFIG.DECOY_PENALTY);
    Feedback.spawnPopup(`-${SCORE_CONFIG.DECOY_PENALTY}`, x, y + 12, '#ff3b5c');
    AudioFX.playMiss();
    return -SCORE_CONFIG.DECOY_PENALTY;
  }

  // Miss / bad timing resets combo
  GameState.combo = 0;
  GameState.misses += 1;
  AudioFX.playMiss();
  return 0;
}

/**
 * Awards time bonus points based on remaining countdown seconds.
 * @returns {number} Time bonus awarded
 */
export function awardTimeBonus() {
  const remainingSeconds = Math.max(0, Math.ceil(GameState.timer));
  const bonus = remainingSeconds * SCORE_CONFIG.TIME_BONUS_PER_SECOND;
  GameState.timeBonus += bonus;
  GameState.score += bonus;
  return bonus;
}

/**
 * Returns a snapshot of the run's score breakdown.
 * @returns {{ perfectHits: number, goodHits: number, misses: number, maxCombo: number, hitScore: number, timeBonus: number, totalScore: number }}
 */
export function getScoreBreakdown() {
  return {
    perfectHits: GameState.perfectHits,
    goodHits: GameState.goodHits,
    misses: GameState.misses,
    maxCombo: GameState.maxCombo,
    hitScore: GameState.hitScore,
    timeBonus: GameState.timeBonus,
    totalScore: GameState.score,
  };
}

/**
 * Toggles between PAUSED and the previous active state.
 * @returns {boolean} New paused state
 */
export function togglePause() {
  if (GameState.currentState === STATES.PAUSED) {
    setState(GameState.previousState || STATES.MENU);
  } else {
    setState(STATES.PAUSED);
  }
  return GameState.paused;
}

/**
 * Toggles the debug FPS counter visibility.
 * @returns {boolean} New showFps state
 */
export function toggleFps() {
  GameState.showFps = !GameState.showFps;
  return GameState.showFps;
}

/**
 * Toggles debug hitbox and pulse-zone boundary rendering.
 * @returns {boolean} New debugMode state
 */
export function toggleDebugMode() {
  GameState.debugMode = !GameState.debugMode;
  return GameState.debugMode;
}

/**
 * Debug helper: skips to the next level or triggers WIN if on the final level.
 */
export function debugSkipLevel() {
  if (GameState.level < TOTAL_LEVELS) {
    loadLevel(GameState.level + 1, { resetScore: false });
    setState(STATES.PLAYING);
    Feedback.spawnPopup(`SKIPPED TO LVL ${GameState.level}`, GameState.width / 2, 120, '#00f5ff');
  } else {
    awardTimeBonus();
    AudioFX.playWin();
    setState(STATES.WIN);
  }
}

/**
 * Debug helper: refills shots/ammo to the current level cap.
 */
export function debugRefillShots() {
  if (GameState.maxShots > 0) {
    GameState.shotsLeft = GameState.maxShots;
    Feedback.spawnPopup('AMMO REFILLED', GameState.width / 2, 120, '#00ff9d');
  } else {
    Feedback.spawnPopup('AMMO UNLIMITED', GameState.width / 2, 120, '#00f5ff');
  }
}

/**
 * Debug helper: toggles slow-time simulation scale (1.0x <-> 0.4x).
 * @returns {number}
 */
export function toggleSlowTime() {
  GameState.timeScale = GameState.timeScale < 1 ? 1 : 0.4;
  Feedback.spawnPopup(
    `TIME ${GameState.timeScale}x`,
    GameState.width / 2,
    120,
    '#ffaa00'
  );
  return GameState.timeScale;
}

/**
 * Updates smoothed FPS metrics using raw frame delta-time.
 * @param {number} dt - Frame delta in seconds
 */
function updateFpsMetrics(dt) {
  GameState.lastDt = dt;
  GameState._fpsFrames += 1;
  GameState._fpsAccumulator += dt;

  if (GameState._fpsAccumulator >= FPS_SAMPLE_INTERVAL) {
    GameState.fps = Math.round(GameState._fpsFrames / GameState._fpsAccumulator);
    GameState._fpsFrames = 0;
    GameState._fpsAccumulator = 0;
  }
}

/**
 * Processes global "just pressed" actions that work regardless of pause state.
 */
function handleGlobalActions() {
  if (wasKeyPressed('KeyP')) {
    togglePause();
  }
  if (wasKeyPressed('KeyR')) {
    restartGame();
  }
  if (wasKeyPressed('KeyF')) {
    toggleFps();
  }
  if (wasKeyPressed('KeyH')) {
    toggleDebugMode();
  }
  if (wasKeyPressed('KeyM')) {
    AudioFX.toggleMute();
  }
  if (wasKeyPressed('KeyN')) {
    debugSkipLevel();
  }
  if (wasKeyPressed('KeyA')) {
    debugRefillShots();
  }
  if (wasKeyPressed('KeyT')) {
    toggleSlowTime();
  }
}

/**
 * Updates Level 1 guided tutorial steps based on player aiming and pulse timing.
 */
function updateGuidedTutorial() {
  if (!GameState.guided || GameState.tutorialStep >= 3) {
    return;
  }

  if (!GameState.guidedTarget && GameState.targets.length > 0) {
    GameState.guidedTarget = GameState.targets[0];
  }

  const target = GameState.guidedTarget;
  if (!target || !target.isAlive()) {
    return;
  }

  const aimed = pointInCircle(
    PlayerState.x,
    PlayerState.y,
    target.x,
    target.y,
    target.radius
  );

  if (GameState.tutorialStep === 0 && aimed) {
    GameState.tutorialStep = 1;
  }

  if (GameState.tutorialStep >= 1) {
    GameState.tutorialStep = target.pulse.isInZone() ? 2 : 1;
  }
}

/**
 * Handles firing against switches or active targets, updating score, combo, and ammo.
 */
function handlePlayerShot() {
  // Check switches first so clicking/shooting a switch triggers its tactical effect
  for (const sw of GameState.switches) {
    if (sw.visible && sw.containsPoint(PlayerState.x, PlayerState.y)) {
      if (!sw.canActivate(GameState.shotsLeft)) {
        Feedback.spawnPopup('COOLDOWN', sw.x, sw.y, '#94a3b8');
        return;
      }
      if (sw.cost > 0 && Number.isFinite(GameState.shotsLeft)) {
        GameState.shotsLeft -= sw.cost;
      }
      const outcome = sw.activate(GameState.targets);
      Feedback.spawnBurst(sw.x, sw.y, outcome.color, 12);
      Feedback.spawnPopup(outcome.message, sw.x, sw.y, outcome.color);
      AudioFX.playSwitch();
      return;
    }
  }

  if (Number.isFinite(GameState.shotsLeft)) {
    if (GameState.shotsLeft <= 0) {
      return;
    }
    GameState.shotsLeft -= 1;
  }

  // Find the closest alive unlocked target under the crosshair
  let hitTarget = null;
  let bestDistSq = Infinity;
  let shotResult = HIT_RESULTS.MISS;

  for (let i = GameState.targets.length - 1; i >= 0; i -= 1) {
    const target = GameState.targets[i];
    if (!target.isAlive() || target.locked) {
      continue;
    }
    if (pointInCircle(PlayerState.x, PlayerState.y, target.x, target.y, target.radius)) {
      const dx = PlayerState.x - target.x;
      const dy = PlayerState.y - target.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        hitTarget = target;
      }
    }
  }

  if (hitTarget) {
    shotResult = tryHit(hitTarget, PlayerState);
  }

  applyShotResult(shotResult, PlayerState.x, PlayerState.y, hitTarget);

  if (
    GameState.guided &&
    GameState.tutorialStep < 3 &&
    (shotResult === HIT_RESULTS.PERFECT || shotResult === HIT_RESULTS.GOOD)
  ) {
    GameState.tutorialStep = 3;
  }
}

/**
 * Emits a rhythmic pulse tick for the closest active non-decoy target,
 * rising in pitch as its pulse approaches the valid green zone.
 * @param {number} dt
 */
function updatePulseAudio(dt) {
  GameState.pulseTickTimer -= dt;
  if (GameState.pulseTickTimer > 0) {
    return;
  }

  const candidates = GameState.targets.filter(
    (t) => t.isAlive() && !t.isDecoy && !t.locked
  );
  if (candidates.length === 0) {
    return;
  }

  const focus = candidates.reduce((best, cur) => {
    const dBest = Math.hypot(best.x - PlayerState.x, best.y - PlayerState.y);
    const dCur = Math.hypot(cur.x - PlayerState.x, cur.y - PlayerState.y);
    return dCur < dBest ? cur : best;
  });

  const { pulse } = focus;
  const zoneCenter = (pulse.zoneMin + pulse.zoneMax) / 2;
  const dist = Math.abs(pulse.phase - zoneCenter);
  const closeness = Math.max(0, 1 - dist / 0.5);

  AudioFX.playPulseTick(closeness, pulse.isInZone());
  GameState.pulseTickTimer = 0.28;
}

/**
 * Updates active gameplay: timer, spawner, targets, shots, and win/lose checks.
 * @param {number} dt
 */
function updatePlaying(dt) {
  if (GameState.currentState !== STATES.PLAYING) {
    return;
  }

  GameState.timer = Math.max(0, GameState.timer - dt);

  spawner.update(dt, GameState.targets, {
    width: GameState.width,
    height: GameState.height,
    avoid: GameState.switches,
  });

  updateGuidedTutorial();
  updatePulseAudio(dt);

  if (PlayerState.justFired) {
    const muteBtn = getMuteButton(GameState.height);
    if (pointInAABB(PlayerState.x, PlayerState.y, muteBtn)) {
      AudioFX.toggleMute();
      return;
    }
    const restartBtn = getInGameRestartButton(GameState.width, GameState.height);
    if (pointInAABB(PlayerState.x, PlayerState.y, restartBtn)) {
      restartCurrentLevel();
      return;
    }
    handlePlayerShot();
  }

  for (const sw of GameState.switches) {
    sw.update(dt);
  }

  for (let i = GameState.targets.length - 1; i >= 0; i -= 1) {
    const target = GameState.targets[i];
    const wasAlive = target.isAlive();
    target.update(dt);

    if (
      wasAlive &&
      target.state === TARGET_STATES.EXPIRED &&
      !target.isDecoy &&
      !target.isBonus
    ) {
      GameState.combo = 0;
      GameState.misses += 1;
      AudioFX.playMiss();
    }

    if (target.done) {
      GameState.targets.splice(i, 1);
    }
  }

  // Low-resource audio warning
  const lowAmmo =
    Number.isFinite(GameState.shotsLeft) &&
    GameState.shotsLeft > 0 &&
    GameState.shotsLeft <= Math.max(3, Math.ceil(GameState.maxShots * 0.25));
  const lowMisses = GameState.maxMisses - GameState.misses === 1;
  const lowTime = GameState.timer > 0 && GameState.timer <= 5;
  if (lowAmmo || lowMisses || lowTime) {
    AudioFX.playLowWarning();
  }

  // Win / Level Complete check
  if (GameState.targetsHit >= GameState.targetGoal) {
    awardTimeBonus();
    AudioFX.playWin();
    if (GameState.level < TOTAL_LEVELS) {
      setState(STATES.LEVEL_COMPLETE);
    } else {
      setState(STATES.WIN);
    }
    return;
  }

  // Lose check (time up, too many misses, or out of capped ammo)
  const outOfAmmo =
    Number.isFinite(GameState.shotsLeft) &&
    GameState.shotsLeft <= 0 &&
    GameState.targetsHit < GameState.targetGoal;

  if (outOfAmmo) {
    GameState.loseReason = 'OUT OF AMMO!';
    AudioFX.playLose();
    setState(STATES.LOSE);
  } else if (GameState.misses >= GameState.maxMisses) {
    GameState.loseReason = 'MISS LIMIT REACHED!';
    AudioFX.playLose();
    setState(STATES.LOSE);
  } else if (GameState.timer <= 0) {
    GameState.loseReason = 'TIME EXPIRED!';
    AudioFX.playLose();
    setState(STATES.LOSE);
  }
}

/**
 * Updates game simulation state by dt seconds.
 * Skips simulation progression while paused.
 * @param {number} dt - Clamped delta-time in seconds
 */
export function update(dt) {
  handleGlobalActions();

  if (GameState.uiTransition < 1) {
    GameState.uiTransition = Math.min(1, GameState.uiTransition + dt * 4.2);
  }

  if (GameState.paused || GameState.currentState === STATES.PAUSED) {
    return;
  }

  GameState.elapsedTime += dt;
  updatePlayer(dt, GameState.width, GameState.height);
  Feedback.update(dt);

  if (wasFirePressed()) {
    AudioFX.unlock();
  }

  if (Feedback.hitStopTimer > 0) {
    Feedback.hitStopTimer = Math.max(0, Feedback.hitStopTimer - dt);
    return;
  }

  if (GameState.currentState === STATES.MENU) {
    if (wasKeyPressed('KeyI')) {
      setState(STATES.TUTORIAL);
      return;
    }
    if (wasKeyPressed('Enter') || wasKeyPressed('Space')) {
      startGame();
      return;
    }
    if (wasFirePressed()) {
      const buttons = getMenuButtons(GameState.width, GameState.height);
      const clickedPlay = buttons.find(
        (b) => b.id === 'play' && pointInAABB(PlayerState.x, PlayerState.y, b)
      );
      const clickedInstructions = buttons.find(
        (b) => b.id === 'instructions' && pointInAABB(PlayerState.x, PlayerState.y, b)
      );
      if (clickedPlay) {
        startGame();
      } else if (clickedInstructions) {
        setState(STATES.TUTORIAL);
      }
    }
    return;
  }

  if (GameState.currentState === STATES.TUTORIAL) {
    if (wasKeyPressed('Escape')) {
      setState(STATES.MENU);
      return;
    }
    if (wasKeyPressed('Enter') || wasKeyPressed('Space')) {
      startGame();
      return;
    }
    if (wasFirePressed()) {
      const buttons = getInstructionsButtons(GameState.width, GameState.height);
      const clickedPlay = buttons.find(
        (b) => b.id === 'play' && pointInAABB(PlayerState.x, PlayerState.y, b)
      );
      const clickedMenu = buttons.find(
        (b) => b.id === 'menu' && pointInAABB(PlayerState.x, PlayerState.y, b)
      );
      if (clickedPlay) {
        startGame();
      } else if (clickedMenu) {
        setState(STATES.MENU);
      }
    }
    return;
  }

  if (GameState.currentState === STATES.LEVEL_COMPLETE) {
    if (wasFirePressed()) {
      const buttons = getEndScreenButtons(
        GameState.width,
        GameState.height,
        STATES.LEVEL_COMPLETE
      );
      const clickedRestart = buttons.find(
        (b) => b.id === 'restart' && pointInAABB(PlayerState.x, PlayerState.y, b)
      );
      if (clickedRestart) {
        restartCurrentLevel();
        return;
      }
      const clickedNext = buttons.find(
        (b) => b.id === 'next' && pointInAABB(PlayerState.x, PlayerState.y, b)
      );
      if (clickedNext || wasKeyPressed('Space')) {
        loadLevel(GameState.level + 1, { resetScore: false });
        setState(STATES.PLAYING);
      }
    } else if (wasKeyPressed('Enter')) {
      loadLevel(GameState.level + 1, { resetScore: false });
      setState(STATES.PLAYING);
    }
    return;
  }

  if (GameState.currentState === STATES.WIN || GameState.currentState === STATES.LOSE) {
    if (wasKeyPressed('Enter') || wasKeyPressed('Space')) {
      if (GameState.currentState === STATES.LOSE) {
        restartCurrentLevel();
      } else {
        startGame();
      }
      return;
    }
    if (wasFirePressed()) {
      const buttons = getEndScreenButtons(
        GameState.width,
        GameState.height,
        GameState.currentState
      );
      if (buttons.some((b) => pointInAABB(PlayerState.x, PlayerState.y, b))) {
        if (GameState.currentState === STATES.LOSE) {
          restartCurrentLevel();
        } else {
          startGame();
        }
      }
    }
    return;
  }

  if (GameState.currentState === STATES.PLAYING) {
    updatePlaying(dt * GameState.timeScale);
  }
}

/**
 * Draws the dark neon arcade background with dual-layer parallax grid and bloom frame.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function drawArcadeBackground(ctx, width, height) {
  const bgGradient = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    40,
    width * 0.5,
    height * 0.5,
    width * 0.72
  );
  bgGradient.addColorStop(0, '#121b3a');
  bgGradient.addColorStop(0.55, '#090d1f');
  bgGradient.addColorStop(1, '#04060e');

  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  // Subtle parallax offset driven by crosshair position
  const normX = (PlayerState.x - width / 2) / (width / 2);
  const normY = (PlayerState.y - height / 2) / (height / 2);

  ctx.save();

  // Far parallax grid layer
  const farSize = 64;
  const farOffX = ((-normX * 10) % farSize + farSize) % farSize;
  const farOffY = ((-normY * 10) % farSize + farSize) % farSize;
  ctx.strokeStyle = 'rgba(168, 85, 247, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = farOffX; x < width; x += farSize) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = farOffY; y < height; y += farSize) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Near parallax grid layer
  const nearSize = 40;
  const nearOffX = ((-normX * 22) % nearSize + nearSize) % nearSize;
  const nearOffY = ((-normY * 22) % nearSize + nearSize) % nearSize;
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = nearOffX; x < width; x += nearSize) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = nearOffY; y < height; y += nearSize) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Glowing inner neon cabinet frame
  ctx.shadowColor = '#00f5ff';
  ctx.shadowBlur = 12;
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 12, width - 24, height - 24);
  ctx.restore();
}

/**
 * Draws a subtle dark vignette around the canvas edges for arcade depth.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function drawVignette(ctx, width, height) {
  const vignette = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    height * 0.35,
    width * 0.5,
    height * 0.5,
    width * 0.68
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(2, 3, 10, 0.68)');

  ctx.save();
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/**
 * Draws the placeholder title and current state indicator.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function drawPlaceholderTitle(ctx, width, height) {
  const cx = width / 2;
  const cy = height / 2;
  const pulse = 0.5 + 0.5 * Math.sin(GameState.elapsedTime * 3);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#00f5ff';
  ctx.shadowBlur = 16 + pulse * 14;
  ctx.fillStyle = '#e8fbff';
  ctx.fillText('TARGET PULSE', cx, cy - 18);

  ctx.shadowColor = '#ff2bd6';
  ctx.shadowBlur = 12;
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ff6be6';
  ctx.fillText('G0107  •  CLICK OR PRESS SPACE TO START', cx, cy + 36);

  ctx.shadowBlur = 0;
  ctx.font = '500 13px "Consolas", "Courier New", monospace';
  ctx.fillStyle = 'rgba(180, 225, 255, 0.65)';
  ctx.fillText(
    'Mouse / Arrows + Space: Aim & Fire   •   [P] Pause   •   [R] Restart   •   [F] FPS   •   [H] Hitboxes',
    cx,
    height - 34
  );

  ctx.restore();
}

/**
 * Renders the current frame to the canvas.
 * @param {CanvasRenderingContext2D} ctx
 */
export function render(ctx) {
  const { width, height, dpr } = GameState;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { dx, dy } = Feedback.getShakeOffset();

  ctx.save();
  if (dx !== 0 || dy !== 0) {
    ctx.translate(dx, dy);
  }

  drawArcadeBackground(ctx, width, height);

  if (GameState.currentState === STATES.MENU) {
    drawMenuScreen(
      ctx,
      width,
      height,
      GameState.elapsedTime,
      PlayerState.x,
      PlayerState.y,
      GameState.uiTransition
    );
  } else if (GameState.currentState === STATES.TUTORIAL) {
    drawInstructionsScreen(
      ctx,
      width,
      height,
      PlayerState.x,
      PlayerState.y,
      GameState.uiTransition
    );
  }

  for (const sw of GameState.switches) {
    sw.drawLink(ctx, GameState.targets);
    sw.draw(ctx);
  }

  for (const target of GameState.targets) {
    target.draw(ctx);
  }

  if (GameState.currentState === STATES.PLAYING) {
    drawGuidedOverlay(ctx, GameState, GameState.guidedTarget);
    drawLevelBanner(ctx, GameState);
  }

  Feedback.drawWorld(ctx);
  renderPlayer(ctx);

  if (GameState.debugMode) {
    drawDebugHitboxes(ctx, {
      player: PlayerState,
      targets: GameState.targets,
      switches: GameState.switches,
    });
  }

  ctx.restore();

  drawVignette(ctx, width, height);
  Feedback.drawScreenFlash(ctx, width, height);

  if (
    GameState.currentState === STATES.PLAYING ||
    GameState.currentState === STATES.TUTORIAL ||
    GameState.currentState === STATES.PAUSED ||
    GameState.currentState === STATES.LEVEL_COMPLETE
  ) {
    drawHUD(ctx, GameState);
  }

  if (GameState.currentState === STATES.PLAYING) {
    drawInGameRestartButton(ctx, width, height, PlayerState.x, PlayerState.y);
    drawMuteButton(ctx, height, AudioFX.muted, PlayerState.x, PlayerState.y);
  }

  if (
    GameState.currentState === STATES.LEVEL_COMPLETE ||
    GameState.currentState === STATES.WIN ||
    GameState.currentState === STATES.LOSE
  ) {
    const title =
      GameState.currentState === STATES.WIN
        ? 'VICTORY!'
        : GameState.currentState === STATES.LOSE
          ? 'GAME OVER'
          : `LEVEL ${GameState.level} COMPLETE`;
    const subtitle =
      GameState.currentState === STATES.WIN
        ? 'BOTH LEVELS CLEARED'
        : GameState.currentState === STATES.LOSE
          ? GameState.loseReason
          : `${GameState.levelName.toUpperCase()} CLEARED`;
    const accent =
      GameState.currentState === STATES.WIN
        ? '#00ff9d'
        : GameState.currentState === STATES.LOSE
          ? '#ff3b5c'
          : '#00f5ff';
    drawScoreBreakdown(
      ctx,
      width,
      height,
      getScoreBreakdown(),
      title,
      accent,
      subtitle,
      GameState.currentState,
      PlayerState.x,
      PlayerState.y,
      GameState.uiTransition
    );
  }

  if (GameState.currentState === STATES.PAUSED) {
    drawPauseOverlay(ctx, width, height, GameState.uiTransition);
  }

  // Keep crosshair visible on top of overlays/menus so buttons are easy to click
  renderPlayer(ctx);

  if (GameState.showFps) {
    drawDebugFPS(ctx, GameState);
  }
}

/**
 * Starts the requestAnimationFrame loop.
 * @param {CanvasRenderingContext2D} ctx
 */
function startLoop(ctx) {
  if (GameState._rafId !== null) {
    cancelAnimationFrame(GameState._rafId);
  }

  GameState._lastTimestamp = performance.now();

  const frame = (timestamp) => {
    const rawDt = (timestamp - GameState._lastTimestamp) / 1000;
    GameState._lastTimestamp = timestamp;

    const dt = Math.min(Math.max(rawDt, 0), MAX_DT_SECONDS);

    updateFpsMetrics(dt);
    update(dt);
    render(ctx);
    clearJustPressed();

    GameState._rafId = requestAnimationFrame(frame);
  };

  gameLoopInit(ctx, frame);
}

/**
 * Schedules the first animation frame.
 * @param {CanvasRenderingContext2D} ctx
 * @param {FrameRequestCallback} frame
 */
function gameLoopInit(ctx, frame) {
  GameState._rafId = requestAnimationFrame(frame);
}

/**
 * Initializes the game canvas, input manager, and main animation loop.
 * @param {HTMLCanvasElement} canvas
 * @param {CanvasRenderingContext2D} ctx
 */
export function initGame(canvas, ctx) {
  GameState.width = 960;
  GameState.height = 540;
  initInput(canvas);
  startLoop(ctx);
}
