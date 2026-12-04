/**
 * player.js
 * Mouse and keyboard input manager + player aim reticle.
 * - Mouse move & click (left button) to aim and fire
 * - Arrow keys + Space as keyboard alternative
 * - Tracks "just pressed" events per frame and canvas-relative mouse coordinates
 */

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

export const PlayerState = {
  x: 480,
  y: 270,
  radius: 14,
  fireFlashTimer: 0,
  lastFireX: 480,
  lastFireY: 270,
};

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
    PlayerState.fireFlashTimer = 0.18;
    PlayerState.lastFireX = PlayerState.x;
    PlayerState.lastFireY = PlayerState.y;
  }

  if (PlayerState.fireFlashTimer > 0) {
    PlayerState.fireFlashTimer = Math.max(0, PlayerState.fireFlashTimer - dt);
  }
}

/**
 * Renders the neon aim reticle and brief fire pulse on the canvas.
 * @param {CanvasRenderingContext2D} ctx
 */
export function renderPlayer(ctx) {
  const { x, y, radius, fireFlashTimer, lastFireX, lastFireY } = PlayerState;

  ctx.save();

  // Fire feedback ring at last shot location
  if (fireFlashTimer > 0) {
    const progress = 1 - fireFlashTimer / 0.18;
    const ringRadius = radius + progress * 24;
    ctx.beginPath();
    ctx.arc(lastFireX, lastFireY, ringRadius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 43, 214, ${1 - progress})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Outer reticle ring
  ctx.shadowColor = '#00f5ff';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = '#00f5ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair ticks
  const inner = 5;
  const outer = radius + 6;
  ctx.beginPath();
  ctx.moveTo(x - outer, y);
  ctx.lineTo(x - inner, y);
  ctx.moveTo(x + inner, y);
  ctx.lineTo(x + outer, y);
  ctx.moveTo(x, y - outer);
  ctx.lineTo(x, y - inner);
  ctx.moveTo(x, y + inner);
  ctx.lineTo(x, y + outer);
  ctx.stroke();

  // Center dot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
