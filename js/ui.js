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

/**
 * Debug mode overlay: draws AABB hitboxes, circular target hitboxes,
 * and pulse correct-zone boundaries for all active entities.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ player?: object, targets?: Array, switches?: Array }} entities
 */
export function drawDebugHitboxes(ctx, { player, targets = [], switches = [] } = {}) {
  ctx.save();
  ctx.font = '600 11px "Consolas", "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Player crosshair AABB + center point
  if (player && typeof player.getBounds === 'function') {
    const b = player.getBounds();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.setLineDash([]);

    ctx.fillStyle = '#facc15';
    ctx.fillRect(player.x - 1.5, player.y - 1.5, 3, 3);
    ctx.fillText(`(${Math.round(player.x)}, ${Math.round(player.y)})`, b.right + 4, b.top);
  }

  // Targets: AABB, circle hitbox, and exact pulse zone boundaries
  for (const target of targets) {
    if (!target || target.done) {
      continue;
    }

    const b = target.getBounds();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.setLineDash([]);

    // Circle hitbox
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.9)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Pulse zone inner/outer boundaries
    if (target.pulse) {
      const innerR = target.pulse.getRadiusAt(target.radius, target.pulse.zoneMin);
      const outerR = target.pulse.getRadiusAt(target.radius, target.pulse.zoneMax);

      ctx.strokeStyle = 'rgba(163, 230, 53, 0.9)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(target.x, target.y, innerR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(target.x, target.y, outerR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#a3e635';
      ctx.fillText(
        `p:${target.pulse.phase.toFixed(2)} [${target.pulse.zoneMin}..${target.pulse.zoneMax}]`,
        b.left,
        b.bottom + 4
      );
    }
  }

  // Environmental switches AABB
  for (const sw of switches) {
    if (!sw || !sw.visible) {
      continue;
    }
    const b = sw.getBounds();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.setLineDash([]);
  }

  ctx.restore();
}
