/**
 * player.js
 * Mouse and keyboard input manager + procedural neon CrosshairSprite.
 */

import { Sprite } from './sprite.js';

const RETICLE_SPEED = 440; // px/sec for arrow-key aiming
const PLAYFIELD_MARGIN = 20;

export const InputState = {
  mouseX: 480,
  mouseY: 270,
  mouseDown: false,
  mouseJustPressed: false,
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
    this.fireFlashTimer = 0;
    this.lastFireX = this.x;
    this.lastFireY = this.y;
  }

  /**
   * Triggers a brief neon fire-ring animation at the current aim coordinates.
   */
  triggerFireFlash() {
    this.fireFlashTimer = 0.18;
    this.lastFireX = this.x;
    this.lastFireY = this.y;
  }

  /**
   * Draws the procedural neon crosshair and fire pulse ring.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.visible) {
      return;
    }

    const radius = this.w * 0.44;
    ctx.save();

    if (this.fireFlashTimer > 0) {
      const progress = 1 - this.fireFlashTimer / 0.18;
      const ringRadius = radius + progress * 24;
      ctx.beginPath();
      ctx.arc(this.lastFireX, this.lastFireY, ringRadius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 43, 214, ${1 - progress})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.shadowColor = this.color;
    ctx.shadowBlur = this.glow;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;

    // Outer neon ring
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshair ticks
    const inner = 5;
    const outer = radius + 6;
    ctx.beginPath();
    ctx.moveTo(this.x - outer, this.y);
    ctx.lineTo(this.x - inner, this.y);
    ctx.moveTo(this.x + inner, this.y);
    ctx.lineTo(this.x + outer, this.y);
    ctx.moveTo(this.x, this.y - outer);
    ctx.lineTo(this.x, this.y - inner);
    ctx.moveTo(this.x, this.y + inner);
    ctx.lineTo(this.x, this.y + outer);
    ctx.stroke();

    // Center precision dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, 2.2, 0, Math.PI * 2);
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
  const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
  const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;

  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;

  return {
    x: Math.max(0, Math.min(canvas.width, x)),
    y: Math.max(0, Math.min(canvas.height, y)),
  };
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
    PlayerState.x = pos.x;
    PlayerState.y = pos.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) {
      return;
    }
    const pos = getCanvasMousePos(canvas, event);
    InputState.mouseX = pos.x;
    InputState.mouseY = pos.y;
    PlayerState.x = pos.x;
    PlayerState.y = pos.y;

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
 * Updates player aim position (arrow keys) and fire flash timer.
 * @param {number} dt - Delta time in seconds
 * @param {number} canvasWidth
 * @param {number} canvasHeight
 */
export function updatePlayer(dt, canvasWidth, canvasHeight) {
  let moveX = 0;
  let moveY = 0;

  if (isKeyDown('ArrowLeft')) moveX -= 1;
  if (isKeyDown('ArrowRight')) moveX += 1;
  if (isKeyDown('ArrowUp')) moveY -= 1;
  if (isKeyDown('ArrowDown')) moveY += 1;

  if (moveX !== 0 || moveY !== 0) {
    const length = Math.hypot(moveX, moveY);
    PlayerState.x += (moveX / length) * RETICLE_SPEED * dt;
    PlayerState.y += (moveY / length) * RETICLE_SPEED * dt;

    PlayerState.x = Math.max(
      PLAYFIELD_MARGIN,
      Math.min(canvasWidth - PLAYFIELD_MARGIN, PlayerState.x)
    );
    PlayerState.y = Math.max(
      PLAYFIELD_MARGIN,
      Math.min(canvasHeight - PLAYFIELD_MARGIN, PlayerState.y)
    );
  }

  if (wasFirePressed()) {
    PlayerState.triggerFireFlash();
  }

  if (PlayerState.fireFlashTimer > 0) {
    PlayerState.fireFlashTimer = Math.max(0, PlayerState.fireFlashTimer - dt);
  }
}

/**
 * Renders the player crosshair sprite.
 * @param {CanvasRenderingContext2D} ctx
 */
export function renderPlayer(ctx) {
  PlayerState.draw(ctx);
}
