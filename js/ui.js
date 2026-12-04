/**
 * ui.js
 * HUD (score, timer, resource cap), debug overlays, restart button, and win/lose states.
 */

/**
 * Draws the toggleable debug FPS counter in the top-left corner.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ fps: number, lastDt: number, paused: boolean }} state
 */
export function drawDebugFPS(ctx, state) {
  const dtMs = (state.lastDt * 1000).toFixed(1);
  const label = `FPS: ${state.fps}  |  dt: ${dtMs}ms${state.paused ? '  [PAUSED]' : ''}`;

  ctx.save();
  ctx.font = '600 13px "Consolas", "Courier New", monospace';
  const paddingX = 10;
  const boxWidth = ctx.measureText(label).width + paddingX * 2;
  const boxHeight = 26;
  const x = 22;
  const y = 22;

  ctx.fillStyle = 'rgba(5, 8, 20, 0.82)';
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.65)';
  ctx.lineWidth = 1;
  ctx.fillRect(x, y, boxWidth, boxHeight);
  ctx.strokeRect(x, y, boxWidth, boxHeight);

  ctx.fillStyle = '#00f5ff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + paddingX, y + boxHeight / 2);
  ctx.restore();
}

/**
 * Draws a subtle pause banner when the game loop is paused.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
export function drawPauseOverlay(ctx, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 16, 0.55)';
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#ff2bd6';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', width / 2, height - 88);
  ctx.restore();
}
