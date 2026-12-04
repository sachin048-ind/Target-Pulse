/**
 * switches.js
 * Procedural glowing neon environmental switch entity extending Sprite.
 * Used in Level 2 to toggle shields/gates or activate target groups.
 */

import { Sprite } from './sprite.js';

export class EnvSwitch extends Sprite {
  /**
   * @param {object} [config]
   * @param {number} [config.x=200]
   * @param {number} [config.y=200]
   * @param {number} [config.size=34]
   * @param {boolean} [config.activated=false]
   * @param {string} [config.label='SW']
   */
  constructor({
    x = 200,
    y = 200,
    size = 34,
    activated = false,
    label = 'SW',
    ...rest
  } = {}) {
    super({
      x,
      y,
      w: size,
      h: size,
      color: activated ? '#00ff9d' : '#ffaa00',
      glow: 14,
      ...rest,
    });
    this.activated = activated;
    this.label = label;
  }

  /**
   * Toggles the switch state and updates its neon color.
   * @returns {boolean}
   */
  toggle() {
    this.activated = !this.activated;
    this.color = this.activated ? '#00ff9d' : '#ffaa00';
    return this.activated;
  }

  /**
   * Draws a procedural glowing neon diamond/pad switch.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.visible) {
      return;
    }

    const halfW = this.w / 2;
    const halfH = this.h / 2;
    const activeColor = this.activated ? '#00ff9d' : '#ffaa00';

    ctx.save();
    ctx.shadowColor = activeColor;
    ctx.shadowBlur = this.glow;

    // Diamond housing
    ctx.beginPath();
    ctx.moveTo(this.x, this.y - halfH);
    ctx.lineTo(this.x + halfW, this.y);
    ctx.lineTo(this.x, this.y + halfH);
    ctx.lineTo(this.x - halfW, this.y);
    ctx.closePath();

    ctx.fillStyle = this.activated
      ? 'rgba(0, 255, 157, 0.2)'
      : 'rgba(255, 170, 0, 0.16)';
    ctx.fill();

    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner status core
    ctx.fillStyle = activeColor;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Factory helper for creating an EnvSwitch instance.
 * @param {object} [config]
 * @returns {EnvSwitch}
 */
export function createSwitch(config = {}) {
  return new EnvSwitch(config);
}
