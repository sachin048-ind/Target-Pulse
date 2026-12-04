/**
 * player.js
 * Mouse and keyboard input manager + procedural neon CrosshairSprite (Player).
 * Features optional mouse-follow smoothing, canvas clamping, fire cooldown,
 * and recoil + flash animations on shot.
 */

import { Sprite } from './sprite.js';

export const CONFIG = {
  LOGICAL_WIDTH: 960,
  LOGICAL_HEIGHT: 540,
  RETICLE_SPEED: 440,        // Arrow-key movement speed (px/s)
  PLAYFIELD_MARGIN: 20,      // Clamp margin inside canvas bounds (px)
  USE_SMOOTHING: true,       // Slight smoothing when following mouse
  SMOOTH_FACTOR: 20,         // Exponential follow rate (higher = snappier)
  FIRE_COOLDOWN: 0.22,       // Minimum seconds between shots
  FIRE_FLASH_DURATION: 0.16, // Seconds for fire flash & pulse ring
  RECOIL_OFFSET: 7,          // Crosshair tick expansion / kick on fire (px)
  RECOIL_RECOVERY: 38,       // Recoil recovery speed (px/s)
};

export const InputState = {
  mouseX: 480,
  mouseY: 270,
  mouseDown: false,
  mouseJustPressed: false,
  usingMouse: true,
  keysDown: new Set(),
  keysJustPressed: new Set(),
  _initialized: false,
};

/**
 * Procedural glowing neon crosshair extending Sprite.
 */
export class CrosshairSprite extends Sprite {
  constructor(config = {}) {
    super({
      x: 480,
      y: 270,
      w: 32,
      h: 32,
      color: '#00f5ff',
      glow: 12,
      ...config,
    });
    this.cooldownTimer = 0;
    this.fireFlashTimer = 0;
    this.recoil = 0;
    this.justFired = false;
    this.lastFireX = this.x;
    this.lastFireY = this.y;
  }

  /**
   * Returns true when fire cooldown has elapsed.
   * @returns {boolean}
   */
  canFire() {
    return this.cooldownTimer <= 0;
  }

  /**
   * Attempts to fire a shot. Triggers cooldown, recoil, and flash animation.
   * @returns {boolean} True if shot fired, false if on cooldown
   */
  tryFire() {
    if (!this.canFire()) {
      return false;
    }
    this.cooldownTimer = CONFIG.FIRE_COOLDOWN;
    this.fireFlashTimer = CONFIG.FIRE_FLASH_DURATION;
    this.recoil = CONFIG.RECOIL_OFFSET;
    this.lastFireX = this.x;
    this.lastFireY = this.y;
    this.justFired = true;
    return true;
  }

  /**
   * Draws the procedural neon crosshair, recoil kick, cooldown arc, and fire flash.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.visible) {
      return;
    }

    const baseRadius = this.w * 0.44;
    const radius = baseRadius + this.recoil * 0.55;

    ctx.save();

    // Expanding pulse ring at the exact shot coordinates
    if (this.fireFlashTimer > 0) {
      const progress = 1 - this.fireFlashTimer / CONFIG.FIRE_FLASH_DURATION;
      const ringRadius = baseRadius + progress * 26;
      const alpha = 1 - progress;

      ctx.beginPath();
      ctx.arc(this.lastFireX, this.lastFireY, ringRadius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 43, 214, ${alpha})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Brief neon flash core
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
      ctx.beginPath();
      ctx.arc(this.lastFireX, this.lastFireY, 7 * (1 - progress * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle recoil kick upward on the reticle visual
    const drawY = this.y - this.recoil * 0.45;

    ctx.shadowColor = this.color;
    ctx.shadowBlur = this.glow;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;

    // Outer neon ring
    ctx.beginPath();
    ctx.arc(this.x, drawY, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Cooldown indicator arc while recharging
    if (this.cooldownTimer > 0) {
      const ratio = 1 - this.cooldownTimer / CONFIG.FIRE_COOLDOWN;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 43, 214, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(
        this.x,
        drawY,
        radius + 4,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * ratio
      );
      ctx.stroke();
      ctx.restore();
    }

    // Crosshair ticks (expand outward with recoil)
    const inner = 5 + this.recoil * 0.35;
    const outer = radius + 6 + this.recoil * 0.6;
    ctx.beginPath();
    ctx.moveTo(this.x - outer, drawY);
    ctx.lineTo(this.x - inner, drawY);
    ctx.moveTo(this.x + inner, drawY);
    ctx.lineTo(this.x + outer, drawY);
    ctx.moveTo(this.x, drawY - outer);
    ctx.lineTo(this.x, drawY - inner);
    ctx.moveTo(this.x, drawY + inner);
    ctx.lineTo(this.x, drawY + outer);
    ctx.stroke();

    // Center precision dot
    ctx.fillStyle = this.fireFlashTimer > 0 ? '#ff6be6' : '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x, drawY, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export const PlayerState = new CrosshairSprite();

/**
 * Converts client mouse coordinates to logical canvas coordinates,
 * accounting for CSS scaling of the 960x540 canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {MouseEvent} event
 * @returns {{ x: number, y: number }}
 */
function getCanvasMousePos(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = rect.width > 0 ? CONFIG.LOGICAL_WIDTH / rect.width : 1;
  const scaleY = rect.height > 0 ? CONFIG.LOGICAL_HEIGHT / rect.height : 1;

  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;

  return {
    x: Math.max(0, Math.min(CONFIG.LOGICAL_WIDTH, x)),
    y: Math.max(0, Math.min(CONFIG.LOGICAL_HEIGHT, y)),
  };
}

/**
 * Clamps player coordinates inside the playfield margins.
 * @param {CrosshairSprite} player
 * @param {number} canvasWidth
 * @param {number} canvasHeight
 */
function clampToCanvas(player, canvasWidth, canvasHeight) {
  const m = CONFIG.PLAYFIELD_MARGIN;
  player.x = Math.max(m, Math.min(canvasWidth - m, player.x));
  player.y = Math.max(m, Math.min(canvasHeight - m, player.y));
}

/**
 * Binds mouse and keyboard listeners to the canvas and window.
 * @param {HTMLCanvasElement} canvas
 */
export function initInput(canvas) {
  if (InputState._initialized) {
    return;
  }
  InputState._initialized = true;

  canvas.addEventListener('mousemove', (event) => {
    const pos = getCanvasMousePos(canvas, event);
    InputState.mouseX = pos.x;
    InputState.mouseY = pos.y;
    InputState.usingMouse = true;
  });

  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) {
      return;
    }
    const pos = getCanvasMousePos(canvas, event);
    InputState.mouseX = pos.x;
    InputState.mouseY = pos.y;
    InputState.usingMouse = true;

    if (!InputState.mouseDown) {
      InputState.mouseJustPressed = true;
    }
    InputState.mouseDown = true;
  });

  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) {
      InputState.mouseDown = false;
    }
  });

  // Prevent browser text selection or context menu on rapid double-clicks
  canvas.addEventListener('dblclick', (event) => {
    event.preventDefault();
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  window.addEventListener('keydown', (event) => {
    if (
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'Space'
    ) {
      event.preventDefault();
    }

    if (!event.repeat && !InputState.keysDown.has(event.code)) {
      InputState.keysJustPressed.add(event.code);
    }
    InputState.keysDown.add(event.code);
  });

  window.addEventListener('keyup', (event) => {
    InputState.keysDown.delete(event.code);
  });

  window.addEventListener('blur', () => {
    InputState.mouseDown = false;
    InputState.keysDown.clear();
    clearJustPressed();
  });
}

/**
 * Returns true if the given KeyboardEvent.code is currently held down.
 * @param {string} code
 * @returns {boolean}
 */
export function isKeyDown(code) {
  return InputState.keysDown.has(code);
}

/**
 * Returns true only on the frame the given KeyboardEvent.code was pressed.
 * @param {string} code
 * @returns {boolean}
 */
export function wasKeyPressed(code) {
  return InputState.keysJustPressed.has(code);
}

/**
 * Returns true on the frame the player fired via left-click or Space.
 * @returns {boolean}
 */
export function wasFirePressed() {
  return InputState.mouseJustPressed || wasKeyPressed('Space');
}

/**
 * Clears single-frame "just pressed" flags. Call once at the end of each frame.
 */
export function clearJustPressed() {
  InputState.mouseJustPressed = false;
  InputState.keysJustPressed.clear();
}

/**
 * Updates player aim (mouse follow with optional smoothing, or arrow keys),
 * clamps to canvas, updates cooldown/recoil/flash timers, and handles firing.
 * @param {number} dt - Delta time in seconds
 * @param {number} canvasWidth
 * @param {number} canvasHeight
 * @returns {boolean} True if a shot was fired this frame
 */
export function updatePlayer(dt, canvasWidth, canvasHeight) {
  PlayerState.justFired = false;

  // Update timers
  if (PlayerState.cooldownTimer > 0) {
    PlayerState.cooldownTimer = Math.max(0, PlayerState.cooldownTimer - dt);
  }
  if (PlayerState.fireFlashTimer > 0) {
    PlayerState.fireFlashTimer = Math.max(0, PlayerState.fireFlashTimer - dt);
  }
  if (PlayerState.recoil > 0) {
    PlayerState.recoil = Math.max(0, PlayerState.recoil - CONFIG.RECOIL_RECOVERY * dt);
  }

  // Keyboard arrow movement overrides mouse until mouse moves again
  let moveX = 0;
  let moveY = 0;
  if (isKeyDown('ArrowLeft')) moveX -= 1;
  if (isKeyDown('ArrowRight')) moveX += 1;
  if (isKeyDown('ArrowUp')) moveY -= 1;
  if (isKeyDown('ArrowDown')) moveY += 1;

  if (moveX !== 0 || moveY !== 0) {
    InputState.usingMouse = false;
    const length = Math.hypot(moveX, moveY);
    PlayerState.x += (moveX / length) * CONFIG.RETICLE_SPEED * dt;
    PlayerState.y += (moveY / length) * CONFIG.RETICLE_SPEED * dt;
  } else if (InputState.usingMouse) {
    if (CONFIG.USE_SMOOTHING) {
      const alpha = 1 - Math.exp(-CONFIG.SMOOTH_FACTOR * dt);
      PlayerState.x += (InputState.mouseX - PlayerState.x) * alpha;
      PlayerState.y += (InputState.mouseY - PlayerState.y) * alpha;
    } else {
      PlayerState.x = InputState.mouseX;
      PlayerState.y = InputState.mouseY;
    }
  }

  clampToCanvas(PlayerState, canvasWidth, canvasHeight);

  if (wasFirePressed()) {
    return PlayerState.tryFire();
  }

  return false;
}

/**
 * Renders the player crosshair sprite.
 * @param {CanvasRenderingContext2D} ctx
 */
export function renderPlayer(ctx) {
  PlayerState.draw(ctx);
}
