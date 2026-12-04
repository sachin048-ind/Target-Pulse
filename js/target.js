/**
 * target.js
 * Procedural glowing neon Target entity extending Sprite.
 */

import { Sprite } from './sprite.js';

export class Target extends Sprite {
  /**
   * @param {object} [config]
   * @param {number} [config.x=480]
   * @param {number} [config.y=270]
   * @param {number} [config.radius=28]
   * @param {string} [config.color='#ff2bd6']
   * @param {boolean} [config.locked=false]
   */
  constructor({
    x = 480,
    y = 270,
    radius = 28,
    color = '#ff2bd6',
    locked = false,
    ...rest
  } = {}) {
    super({
      x,
      y,
      w: radius * 2,
      h: radius * 2,
      color,
      glow: 16,
      ...rest,
    });
    this.radius = radius;
    this.locked = locked;
    this.hit = false;
    this.hitFlash = 0;
  }

  /**
   * Draws the target procedurally with concentric glowing neon rings.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.visible) {
      return;
    }

    const activeColor = this.locked ? '#64748b' : this.color;
    ctx.save();
    ctx.shadowColor = activeColor;
    ctx.shadowBlur = this.locked ? 4 : this.glow;

    // Subtle translucent core fill
    ctx.fillStyle = this.locked
      ? 'rgba(100, 116, 139, 0.14)'
      : 'rgba(255, 43, 214, 0.14)';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Outer neon ring
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bullseye ring
    ctx.strokeStyle = this.locked ? '#94a3b8' : '#00f5ff';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * 0.52, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing center node
    ctx.fillStyle = this.locked ? '#94a3b8' : '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Factory helper for creating a Target instance.
 * @param {object} [config]
 * @returns {Target}
 */
export function createTarget(config = {}) {
  return new Target(config);
}
