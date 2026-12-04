/**
 * ui.js
 * HUD (score, level, countdown timer, shots/ammo, misses allowed, combo meter,
 * target-goal progress bar), clickable Restart / Next Level buttons,
 * win/lose score breakdowns, guided overlay, and debug overlays.
 */

import { pointInAABB } from './sprite.js';

/**
 * Formats seconds as MM:SS (or SS.ds when under 10 seconds).
 * @param {number} seconds
 * @returns {string}
 */
function formatTimer(seconds) {
  const clamped = Math.max(0, seconds);
  if (clamped < 10) {
    return `${clamped.toFixed(1)}s`;
  }
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Draws the layered neon HUD above the playfield.
 * Displays level, score, combo meter, countdown timer, target-goal progress bar,
 * shots/ammo remaining, and misses allowed.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - GameState
 */
export function drawHUD(ctx, state) {
  const {
    width,
    score = 0,
    level = 1,
    timer = 0,
    shotsLeft = null,
    maxShots = 0,
    misses = 0,
    maxMisses = 5,
    combo = 0,
    targetsHit = 0,
    targetGoal = 1,
  } = state;

  const barX = 18;
  const barY = 12;
  const barW = width - 36;
  const barH = 56;

  ctx.save();

  // High-contrast dark glass backdrop
  ctx.fillStyle = 'rgba(5, 9, 22, 0.86)';
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 8);
  ctx.fill();
  ctx.stroke();

  // --- LEFT CLUSTER: Level, Score, Combo ---
  // Level pill
  ctx.fillStyle = 'rgba(255, 43, 214, 0.18)';
  ctx.strokeStyle = '#ff2bd6';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(barX + 12, barY + 11, 68, 34, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ff8cf0';
  ctx.fillText(`LVL ${level}`, barX + 46, barY + 28);

  // Score
  const scoreX = barX + 96;
  ctx.textAlign = 'left';
  ctx.font = '600 11px "Consolas", "Courier New", monospace';
  ctx.fillStyle = 'rgba(148, 226, 255, 0.78)';
  ctx.fillText('SCORE', scoreX, barY + 16);

  ctx.font = 'bold 21px "Consolas", "Courier New", monospace';
  ctx.shadowColor = '#00f5ff';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#e8fbff';
  ctx.fillText(String(score).padStart(6, '0'), scoreX, barY + 38);
  ctx.shadowBlur = 0;

  // Combo Meter
  const comboX = scoreX + 108;
  const comboActive = combo > 1;
  ctx.font = '600 11px "Consolas", "Courier New", monospace';
  ctx.fillStyle = comboActive ? '#00ff9d' : 'rgba(148, 226, 255, 0.78)';
  ctx.fillText('COMBO', comboX, barY + 16);

  ctx.font = 'bold 18px "Consolas", "Courier New", monospace';
  ctx.fillStyle = comboActive ? '#00ff9d' : '#94a3b8';
  ctx.fillText(`x${combo}`, comboX, barY + 37);

  // Combo bar
  const comboBarW = 46;
  const comboFill = Math.min(1, combo / 8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(comboX + 34, barY + 33, comboBarW, 6);
  if (comboFill > 0) {
    ctx.fillStyle = combo >= 5 ? '#ff2bd6' : '#00ff9d';
    ctx.fillRect(comboX + 34, barY + 33, comboBarW * comboFill, 6);
  }

  // --- CENTER CLUSTER: Countdown Timer & Target-Goal Progress Bar ---
  const centerX = width / 2;
  const timerColor =
    timer <= 5 ? '#ff3b5c' : timer <= 10 ? '#ffaa00' : '#ffffff';

  ctx.textAlign = 'center';
  ctx.font = 'bold 20px "Consolas", "Courier New", monospace';
  ctx.shadowColor = timer <= 10 ? timerColor : '#00f5ff';
  ctx.shadowBlur = timer <= 5 ? 12 : 6;
  ctx.fillStyle = timerColor;
  ctx.fillText(formatTimer(timer), centerX, barY + 18);
  ctx.shadowBlur = 0;

  // Target-goal progress bar
  const goalW = 210;
  const goalH = 11;
  const goalX = centerX - goalW / 2;
  const goalY = barY + 35;
  const safeGoal = Math.max(1, targetGoal);
  const progress = Math.min(1, targetsHit / safeGoal);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(goalX, goalY, goalW, goalH, 4);
  ctx.fill();
  ctx.stroke();

  if (progress > 0) {
    ctx.fillStyle = progress >= 1 ? '#00ff9d' : '#00f5ff';
    ctx.beginPath();
    ctx.roundRect(goalX + 1, goalY + 1, Math.max(4, (goalW - 2) * progress), goalH - 2, 3);
    ctx.fill();
  }

  ctx.font = 'bold 10px "Consolas", "Courier New", monospace';
  ctx.fillStyle = '#e8fbff';
  ctx.fillText(`TARGETS ${targetsHit}/${safeGoal}`, centerX, goalY + goalH / 2 + 0.5);

  // --- RIGHT CLUSTER: Shots/Ammo, Misses Allowed, & Optional Switch Uses ---
  const rightEdge = barX + barW - 14;
  const flashLow = Math.sin((state.elapsedTime || 0) * 10) > 0;

  // Misses allowed
  const missesRemaining = Math.max(0, maxMisses - misses);
  const missesLow = missesRemaining <= 1;
  const missColor = missesLow
    ? flashLow
      ? '#ff3b5c'
      : '#ff99aa'
    : missesRemaining <= 2
      ? '#ffaa00'
      : '#e8fbff';

  ctx.textAlign = 'right';
  ctx.font = '600 11px "Consolas", "Courier New", monospace';
  ctx.fillStyle = missesLow ? '#ff6b81' : 'rgba(148, 226, 255, 0.78)';
  ctx.fillText('MISSES', rightEdge, barY + 16);

  ctx.font = 'bold 18px "Consolas", "Courier New", monospace';
  if (missesLow) {
    ctx.shadowColor = '#ff3b5c';
    ctx.shadowBlur = flashLow ? 12 : 4;
  }
  ctx.fillStyle = missColor;
  ctx.fillText(`${misses}/${maxMisses}`, rightEdge, barY + 38);
  ctx.shadowBlur = 0;

  // Shots / Ammo remaining
  const ammoX = rightEdge - 86;
  const hasCap = typeof shotsLeft === 'number' && Number.isFinite(shotsLeft) && maxShots > 0;
  const ammoLow = hasCap && shotsLeft <= Math.max(3, Math.ceil(maxShots * 0.25));
  const ammoText = hasCap ? `${shotsLeft}/${maxShots}` : '∞';
  const ammoColor = ammoLow
    ? flashLow
      ? '#ff3b5c'
      : '#ff99aa'
    : hasCap && shotsLeft <= Math.ceil(maxShots * 0.45)
      ? '#ffaa00'
      : '#00f5ff';

  ctx.font = '600 11px "Consolas", "Courier New", monospace';
  ctx.fillStyle = ammoLow ? '#ff6b81' : 'rgba(148, 226, 255, 0.78)';
  ctx.fillText('AMMO', ammoX, barY + 16);

  ctx.font = 'bold 18px "Consolas", "Courier New", monospace';
  if (ammoLow) {
    ctx.shadowColor = '#ff3b5c';
    ctx.shadowBlur = flashLow ? 12 : 4;
  }
  ctx.fillStyle = ammoColor;
  ctx.fillText(ammoText, ammoX, barY + 38);
  ctx.shadowBlur = 0;

  // Optional capped switch uses indicator
  const cappedSwitches = (state.switches || []).filter(
    (sw) => Number.isFinite(sw.usesLeft) && sw.maxUses > 0
  );
  if (cappedSwitches.length > 0) {
    const usesLeft = cappedSwitches.reduce((sum, sw) => sum + sw.usesLeft, 0);
    const maxUses = cappedSwitches.reduce((sum, sw) => sum + sw.maxUses, 0);
    const swX = ammoX - 78;
    const swLow = usesLeft <= 1;

    ctx.font = '600 11px "Consolas", "Courier New", monospace';
    ctx.fillStyle = swLow ? '#ff6b81' : 'rgba(148, 226, 255, 0.78)';
    ctx.fillText('SWITCH', swX, barY + 16);

    ctx.font = 'bold 18px "Consolas", "Courier New", monospace';
    ctx.fillStyle = swLow ? (flashLow ? '#ff3b5c' : '#ff99aa') : '#a855f7';
    ctx.fillText(`${usesLeft}/${maxUses}`, swX, barY + 38);
  }

  ctx.restore();
}

/**
 * Draws the toggleable debug FPS counter below the HUD bar.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ fps: number, lastDt: number, paused: boolean }} state
 */
export function drawDebugFPS(ctx, state) {
  const dtMs = (state.lastDt * 1000).toFixed(1);
  const slowTag = state.timeScale && state.timeScale < 1 ? `  [${state.timeScale}x]` : '';
  const label = `FPS: ${state.fps}  |  dt: ${dtMs}ms${slowTag}${state.paused ? '  [PAUSED]' : ''}`;

  ctx.save();
  ctx.font = '600 13px "Consolas", "Courier New", monospace';
  const paddingX = 10;
  const boxWidth = ctx.measureText(label).width + paddingX * 2;
  const boxHeight = 26;
  const x = 20;
  const y = 76;

  ctx.fillStyle = 'rgba(5, 8, 20, 0.84)';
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
export function drawPauseOverlay(ctx, width, height, transition = 1) {
  const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, transition)), 3);
  ctx.save();
  ctx.globalAlpha = ease;
  ctx.fillStyle = 'rgba(4, 6, 16, 0.58)';
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#00f5ff';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', width / 2, height - 88 + (1 - ease) * 10);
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

    ctx.strokeStyle = 'rgba(244, 63, 94, 0.9)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
    ctx.stroke();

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

/**
 * Returns the bounding box of the in-game Restart button (bottom-right).
 * @param {number} width
 * @param {number} height
 * @returns {{ id: string, label: string, x: number, y: number, w: number, h: number, left: number, right: number, top: number, bottom: number }}
 */
export function getInGameRestartButton(width, height) {
  const w = 104;
  const h = 30;
  const x = width - w - 18;
  const y = height - h - 14;
  return {
    id: 'restart',
    label: 'RESTART [R]',
    x,
    y,
    w,
    h,
    left: x,
    right: x + w,
    top: y,
    bottom: y + h,
  };
}

/**
 * Draws the clickable in-game Restart button.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {number} mouseX
 * @param {number} mouseY
 */
export function drawInGameRestartButton(ctx, width, height, mouseX, mouseY) {
  const btn = getInGameRestartButton(width, height);
  const hovered = pointInAABB(mouseX, mouseY, btn);

  ctx.save();
  ctx.fillStyle = hovered ? 'rgba(0, 245, 255, 0.22)' : 'rgba(6, 10, 24, 0.84)';
  ctx.strokeStyle = hovered ? '#00f5ff' : 'rgba(0, 245, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 11px "Consolas", "Courier New", monospace';
  ctx.fillStyle = hovered ? '#ffffff' : '#00f5ff';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
  ctx.restore();
}

/**
 * Returns the bounding box of the bottom-left Mute toggle button.
 * @param {number} height
 * @returns {{ id: string, x: number, y: number, w: number, h: number, left: number, right: number, top: number, bottom: number }}
 */
export function getMuteButton(height) {
  const w = 104;
  const h = 30;
  const x = 18;
  const y = height - h - 14;
  return {
    id: 'mute',
    x,
    y,
    w,
    h,
    left: x,
    right: x + w,
    top: y,
    bottom: y + h,
  };
}

/**
 * Draws the clickable Mute / Audio toggle button.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} height
 * @param {boolean} muted
 * @param {number} mouseX
 * @param {number} mouseY
 */
export function drawMuteButton(ctx, height, muted, mouseX, mouseY) {
  const btn = getMuteButton(height);
  const hovered = pointInAABB(mouseX, mouseY, btn);
  const color = muted ? '#ffaa00' : '#00f5ff';

  ctx.save();
  ctx.fillStyle = hovered ? `${color}33` : 'rgba(6, 10, 24, 0.84)';
  ctx.strokeStyle = hovered ? color : `${color}88`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 11px "Consolas", "Courier New", monospace';
  ctx.fillStyle = hovered ? '#ffffff' : color;
  ctx.fillText(muted ? 'MUTED [M]' : 'AUDIO [M]', btn.x + btn.w / 2, btn.y + btn.h / 2);
  ctx.restore();
}

/**
 * Returns clickable button definitions for LEVEL_COMPLETE, WIN, and LOSE screens.
 * @param {number} width
 * @param {number} height
 * @param {string} currentState
 * @returns {Array<{ id: 'next'|'restart', label: string, color: string, x: number, y: number, w: number, h: number, left: number, right: number, top: number, bottom: number }>}
 */
export function getEndScreenButtons(width, height, currentState) {
  const panelH = 304;
  const panelY = (height - panelH) / 2 + 10;
  const btnY = panelY + panelH + 16;
  const btnH = 38;

  if (currentState === 'LEVEL_COMPLETE') {
    const w = 168;
    const gap = 16;
    const startX = width / 2 - (w * 2 + gap) / 2;
    return [
      {
        id: 'next',
        label: 'NEXT LEVEL',
        color: '#00ff9d',
        x: startX,
        y: btnY,
        w,
        h: btnH,
        left: startX,
        right: startX + w,
        top: btnY,
        bottom: btnY + btnH,
      },
      {
        id: 'restart',
        label: 'RESTART',
        color: '#00f5ff',
        x: startX + w + gap,
        y: btnY,
        w,
        h: btnH,
        left: startX + w + gap,
        right: startX + w * 2 + gap,
        top: btnY,
        bottom: btnY + btnH,
      },
    ];
  }

  const w = 190;
  const x = width / 2 - w / 2;
  return [
    {
      id: 'restart',
      label: currentState === 'WIN' ? 'PLAY AGAIN' : 'RESTART',
      color: currentState === 'WIN' ? '#00ff9d' : '#ff3b5c',
      x,
      y: btnY,
      w,
      h: btnH,
      left: x,
      right: x + w,
      top: btnY,
      bottom: btnY + btnH,
    },
  ];
}

/**
 * Draws the final score breakdown panel and clickable Restart / Next Level buttons
 * for LEVEL_COMPLETE, WIN, or LOSE states.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {object} breakdown
 * @param {string} [title='SCORE BREAKDOWN']
 * @param {string} [accentColor='#00f5ff']
 * @param {string} [subtitle='']
 * @param {string} [currentState='WIN']
 * @param {number} [mouseX=-1]
 * @param {number} [mouseY=-1]
 */
export function drawScoreBreakdown(
  ctx,
  width,
  height,
  breakdown,
  title = 'SCORE BREAKDOWN',
  accentColor = '#00f5ff',
  subtitle = '',
  currentState = 'WIN',
  mouseX = -1,
  mouseY = -1,
  transition = 1
) {
  const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, transition)), 3);
  const slideY = (1 - ease) * 16;
  const panelW = 390;
  const panelH = 304;
  const panelX = (width - panelW) / 2;
  const panelY = (height - panelH) / 2 + 10 + slideY;

  ctx.save();
  ctx.globalAlpha = ease;

  ctx.fillStyle = 'rgba(4, 7, 18, 0.72)';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(7, 12, 28, 0.94)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 10);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = accentColor;
  ctx.fillText(title, width / 2, subtitle ? panelY + 28 : panelY + 34);

  if (subtitle) {
    ctx.font = '600 12px "Consolas", "Courier New", monospace';
    ctx.fillStyle = '#ff99aa';
    ctx.fillText(subtitle, width / 2, panelY + 47);
  }

  // Divider
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(panelX + 26, panelY + 58);
  ctx.lineTo(panelX + panelW - 26, panelY + 58);
  ctx.stroke();

  const rows = [
    ['PERFECT HITS', String(breakdown.perfectHits), '#00ff9d'],
    ['GOOD HITS', String(breakdown.goodHits), '#00f5ff'],
    ['MISSES', String(breakdown.misses), '#ff3b5c'],
    ['MAX COMBO', `x${breakdown.maxCombo}`, '#ff8cf0'],
    ['HIT SCORE', String(breakdown.hitScore), '#e8fbff'],
    ['TIME BONUS', `+${breakdown.timeBonus}`, '#ffaa00'],
  ];

  let rowY = panelY + 82;
  for (const [label, value, color] of rows) {
    ctx.textAlign = 'left';
    ctx.font = '600 13px "Consolas", "Courier New", monospace';
    ctx.fillStyle = 'rgba(180, 225, 255, 0.8)';
    ctx.fillText(label, panelX + 34, rowY);

    ctx.textAlign = 'right';
    ctx.font = 'bold 15px "Consolas", "Courier New", monospace';
    ctx.fillStyle = color;
    ctx.fillText(value, panelX + panelW - 34, rowY);
    rowY += 26;
  }

  // Total divider
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.3)';
  ctx.beginPath();
  ctx.moveTo(panelX + 26, rowY + 2);
  ctx.lineTo(panelX + panelW - 26, rowY + 2);
  ctx.stroke();

  // Total Score
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px "Consolas", "Courier New", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('TOTAL SCORE', panelX + 34, rowY + 26);

  ctx.textAlign = 'right';
  ctx.font = 'bold 22px "Consolas", "Courier New", monospace';
  ctx.shadowColor = '#00ff9d';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#00ff9d';
  ctx.fillText(String(breakdown.totalScore), panelX + panelW - 34, rowY + 26);

  // Interactive Restart / Next Level buttons
  const buttons = getEndScreenButtons(width, height, currentState);
  for (const btn of buttons) {
    const hovered = pointInAABB(mouseX, mouseY, btn);
    ctx.save();
    ctx.fillStyle = hovered ? `${btn.color}33` : 'rgba(8, 14, 32, 0.92)';
    ctx.strokeStyle = btn.color;
    ctx.lineWidth = hovered ? 2.4 : 1.8;
    ctx.shadowColor = btn.color;
    ctx.shadowBlur = hovered ? 16 : 8;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = hovered ? '#ffffff' : btn.color;
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws the Level 1 guided step-by-step overlay and a pulsing arrow
 * pointing at the first target until the player completes the guided hit.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - GameState
 * @param {import('./target.js').Target|null} firstTarget
 */
export function drawGuidedOverlay(ctx, state, firstTarget) {
  if (!state.guided || state.tutorialStep >= 3) {
    return;
  }

  const steps = [
    {
      text: 'STEP 1/3: Aim at the target & watch the pulsing ring',
      color: '#00f5ff',
    },
    {
      text: 'STEP 2/3: Wait until the ring enters the glowing green zone',
      color: '#ffaa00',
    },
    {
      text: 'STEP 3/3: CLICK NOW!',
      color: '#00ff9d',
    },
  ];

  const activeStep = steps[state.tutorialStep] || steps[0];
  const bannerW = 540;
  const bannerH = 38;
  const bannerX = (state.width - bannerW) / 2;
  const bannerY = 82;

  ctx.save();

  // Step-by-step instruction pill
  ctx.fillStyle = 'rgba(6, 11, 26, 0.88)';
  ctx.strokeStyle = activeStep.color;
  ctx.lineWidth = 1.6;
  ctx.shadowColor = activeStep.color;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = activeStep.color;
  ctx.fillText(activeStep.text, state.width / 2, bannerY + bannerH / 2);

  // Pulsing arrow above the first target
  if (firstTarget && firstTarget.isAlive()) {
    const bob = Math.sin(state.elapsedTime * 6) * 6;
    const tipY = firstTarget.y - firstTarget.radius - 18 + bob;
    const ax = firstTarget.x;
    const arrowColor = state.tutorialStep === 2 ? '#00ff9d' : '#00f5ff';

    ctx.shadowColor = arrowColor;
    ctx.shadowBlur = 14;
    ctx.fillStyle = arrowColor;
    ctx.beginPath();
    ctx.moveTo(ax, tipY);
    ctx.lineTo(ax - 10, tipY - 14);
    ctx.lineTo(ax - 4, tipY - 14);
    ctx.lineTo(ax - 4, tipY - 26);
    ctx.lineTo(ax + 4, tipY - 26);
    ctx.lineTo(ax + 4, tipY - 14);
    ctx.lineTo(ax + 10, tipY - 14);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws a brief tactical banner at the start of Level 2.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state
 */
export function drawLevelBanner(ctx, state) {
  if (state.guided || state.elapsedTime > 5.0) {
    return;
  }

  const alpha =
    state.elapsedTime > 4.0 ? Math.max(0, 1 - (state.elapsedTime - 4.0)) : 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(6, 11, 26, 0.86)';
  ctx.strokeStyle = '#ff2bd6';
  ctx.lineWidth = 1.5;

  const w = 590;
  const h = 34;
  const x = (state.width - w) / 2;
  const y = 80;

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ff8cf0';
  ctx.fillText(
    `LEVEL ${state.level}: ${state.levelName.toUpperCase()} — Flip switches to tame fast pulses. Plan your shots!`,
    state.width / 2,
    y + h / 2
  );
  ctx.restore();
}

/**
 * Returns clickable button definitions for the MENU screen.
 * @param {number} width
 * @param {number} height
 * @returns {Array<{ id: 'play'|'instructions', label: string, color: string, x: number, y: number, w: number, h: number, left: number, right: number, top: number, bottom: number }>}
 */
export function getMenuButtons(width, height) {
  const w = 188;
  const h = 42;
  const gap = 18;
  const startX = width / 2 - (w * 2 + gap) / 2;
  const y = height / 2 + 78;

  return [
    {
      id: 'play',
      label: 'PLAY LEVEL 1',
      color: '#00ff9d',
      x: startX,
      y,
      w,
      h,
      left: startX,
      right: startX + w,
      top: y,
      bottom: y + h,
    },
    {
      id: 'instructions',
      label: 'INSTRUCTIONS',
      color: '#00f5ff',
      x: startX + w + gap,
      y,
      w,
      h,
      left: startX + w + gap,
      right: startX + w * 2 + gap,
      top: y,
      bottom: y + h,
    },
  ];
}

/**
 * Draws the main MENU screen with animated title and clickable PLAY / INSTRUCTIONS buttons.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {number} elapsedTime
 * @param {number} mouseX
 * @param {number} mouseY
 */
export function drawMenuScreen(
  ctx,
  width,
  height,
  elapsedTime,
  mouseX,
  mouseY,
  transition = 1
) {
  const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, transition)), 3);
  const cx = width / 2;
  const cy = height / 2 - 20 + (1 - ease) * 12;
  const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 3);

  ctx.save();
  ctx.globalAlpha = ease;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#00f5ff';
  ctx.shadowBlur = 16 + pulse * 14;
  ctx.fillStyle = '#e8fbff';
  ctx.fillText('TARGET PULSE', cx, cy - 16);

  ctx.shadowColor = '#ff2bd6';
  ctx.shadowBlur = 12;
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ff6be6';
  ctx.fillText('G0107  •  TIMING & PRECISION ARCADE', cx, cy + 36);

  // Interactive Menu buttons
  const buttons = getMenuButtons(width, height);
  for (const btn of buttons) {
    const hovered = pointInAABB(mouseX, mouseY, btn);
    ctx.save();
    ctx.fillStyle = hovered ? `${btn.color}33` : 'rgba(8, 14, 32, 0.9)';
    ctx.strokeStyle = btn.color;
    ctx.lineWidth = hovered ? 2.4 : 1.8;
    ctx.shadowColor = btn.color;
    ctx.shadowBlur = hovered ? 16 : 8;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = hovered ? '#ffffff' : btn.color;
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
    ctx.restore();
  }

  ctx.shadowBlur = 0;
  ctx.font = '500 12px "Consolas", "Courier New", monospace';
  ctx.fillStyle = 'rgba(180, 225, 255, 0.65)';
  ctx.fillText(
    '[SPACE/ENTER] Play   •   [I] Instructions   •   [P] Pause   •   [R] Restart   •   [F] FPS   •   [H] Hitboxes',
    cx,
    height - 32
  );

  ctx.restore();
}

/**
 * Returns clickable button definitions for the Instructions screen.
 * @param {number} width
 * @param {number} height
 * @returns {Array<{ id: 'play'|'menu', label: string, color: string, x: number, y: number, w: number, h: number, left: number, right: number, top: number, bottom: number }>}
 */
export function getInstructionsButtons(width, height) {
  const w = 176;
  const h = 38;
  const gap = 16;
  const startX = width / 2 - (w * 2 + gap) / 2;
  const y = height - 74;

  return [
    {
      id: 'play',
      label: 'START LEVEL 1',
      color: '#00ff9d',
      x: startX,
      y,
      w,
      h,
      left: startX,
      right: startX + w,
      top: y,
      bottom: y + h,
    },
    {
      id: 'menu',
      label: 'BACK TO MENU',
      color: '#00f5ff',
      x: startX + w + gap,
      y,
      w,
      h,
      left: startX + w + gap,
      right: startX + w * 2 + gap,
      top: y,
      bottom: y + h,
    },
  ];
}

/**
 * Draws the Instructions screen explaining mechanics, switches, decoys, and controls.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {number} mouseX
 * @param {number} mouseY
 */
export function drawInstructionsScreen(
  ctx,
  width,
  height,
  mouseX,
  mouseY,
  transition = 1
) {
  const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, transition)), 3);
  const panelW = 660;
  const panelH = 386;
  const panelX = (width - panelW) / 2;
  const panelY = 44 + (1 - ease) * 14;

  ctx.save();
  ctx.globalAlpha = ease;
  ctx.fillStyle = 'rgba(6, 11, 26, 0.92)';
  ctx.strokeStyle = '#00f5ff';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#00f5ff';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 10);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#00f5ff';
  ctx.fillText('HOW TO PLAY — TARGET PULSE', width / 2, panelY + 34);

  const lines = [
    ['AIM & FIRE', 'Move with Mouse (or Arrow Keys). Left-Click (or SPACE) to fire.', '#e8fbff'],
    ['PULSE TIMING', 'Fire ONLY when the pulsing ring glows GREEN inside the target zone.', '#00ff9d'],
    ['SCORING & COMBO', 'PERFECT > GOOD points. Consecutive hits build up to a 5x multiplier!', '#00f5ff'],
    ['LEVEL 2 SWITCHES', 'Shoot tactical switches (SLOW, FREEZE, REV) to tame fast targets.', '#a855f7'],
    ['DECOYS & BONUS', 'Avoid red X DECOY targets (-150 pts & miss). Hit gold BONUS targets!', '#ffaa00'],
    ['STRICT CAPS', 'Clear the target goal before the timer, ammo, or miss limit runs out.', '#ff6be6'],
    ['SHORTCUTS', '[P] Pause   •   [R] Restart Level   •   [F] FPS   •   [H] Hitboxes', '#94a3b8'],
  ];

  let rowY = panelY + 80;
  for (const [heading, desc, color] of lines) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px "Consolas", "Courier New", monospace';
    ctx.fillStyle = color;
    ctx.fillText(heading, panelX + 32, rowY);

    ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#e2f1ff';
    ctx.fillText(desc, panelX + 178, rowY);
    rowY += 40;
  }

  const buttons = getInstructionsButtons(width, height);
  for (const btn of buttons) {
    const hovered = pointInAABB(mouseX, mouseY, btn);
    ctx.save();
    ctx.fillStyle = hovered ? `${btn.color}33` : 'rgba(8, 14, 32, 0.92)';
    ctx.strokeStyle = btn.color;
    ctx.lineWidth = hovered ? 2.4 : 1.8;
    ctx.shadowColor = btn.color;
    ctx.shadowBlur = hovered ? 16 : 8;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = hovered ? '#ffffff' : btn.color;
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
    ctx.restore();
  }

  ctx.restore();
}
