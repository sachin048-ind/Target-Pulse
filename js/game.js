/**
 * game.js
 * Central game-state object and Phase 1 canvas rendering (dark neon arcade
 * background + placeholder title).
 */

export const gameState = {
  width: 960,
  height: 540,
  status: 'title', // Placeholder state for Phase 1
};

/**
 * Draws the dark neon arcade background grid and subtle vignette.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function drawArcadeBackground(ctx, width, height) {
  // Deep dark base fill
  const bgGradient = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    40,
    width * 0.5,
    height * 0.5,
    width * 0.72
  );
  bgGradient.addColorStop(0, '#101833');
  bgGradient.addColorStop(0.55, '#090d1f');
  bgGradient.addColorStop(1, '#050711');

  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  // Subtle neon grid
  const gridSize = 40;
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.07)';
  ctx.lineWidth = 1;

  ctx.beginPath();
  for (let x = gridSize; x < width; x += gridSize) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = gridSize; y < height; y += gridSize) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Inner arcade frame accent
  ctx.strokeStyle = 'rgba(255, 43, 214, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, width - 28, height - 28);
  ctx.restore();
}

/**
 * Draws the placeholder title centered on the canvas.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function drawPlaceholderTitle(ctx, width, height) {
  const cx = width / 2;
  const cy = height / 2;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Neon outer glow title
  ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#00f5ff';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#e8fbff';
  ctx.fillText('TARGET PULSE', cx, cy - 18);

  // Subtitle / game code
  ctx.shadowColor = '#ff2bd6';
  ctx.shadowBlur = 12;
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ff6be6';
  ctx.fillText('G0107  •  NEON ARCADE PROTOTYPE', cx, cy + 36);

  ctx.restore();
}

/**
 * Renders the current Phase 1 frame.
 * @param {CanvasRenderingContext2D} ctx
 */
export function render(ctx) {
  const { width, height } = gameState;
  drawArcadeBackground(ctx, width, height);
  drawPlaceholderTitle(ctx, width, height);
}

/**
 * Initializes the game canvas and renders the initial Phase 1 screen.
 * @param {HTMLCanvasElement} canvas
 * @param {CanvasRenderingContext2D} ctx
 */
export function initGame(canvas, ctx) {
  gameState.width = canvas.width;
  gameState.height = canvas.height;
  render(ctx);
}
