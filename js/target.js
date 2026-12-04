/**
 * target.js
 * Target entity extending Sprite with position, radius, lifetime,
 * lifecycle states (SPAWNING, ACTIVE, HIT, MISSED, EXPIRED),
 * scale-in spawn animation, and shatter destroy animation.
 */

import { Sprite } from './sprite.js';

export const TARGET_STATES = Object.freeze({
  SPAWNING: 'SPAWNING',
  ACTIVE: 'ACTIVE',
  HIT: 'HIT',
  MISSED: 'MISSED',
  EXPIRED: 'EXPIRED',
});

const SHARD_COUNT = 10;

export class Target extends Sprite {
  /**
   * @param {object} [config]
   * @param {number} [config.x=480]
   * @param {number} [config.y=270]
   * @param {number} [config.radius=28]
   * @param {number} [config.lifetime=4.5] - Active seconds before expiring (0 = infinite)
   * @param {number} [config.spawnDuration=0.25] - Scale-in duration in seconds
   * @param {number} [config.destroyDuration=0.32] - Shatter duration in seconds
   * @param {string} [config.color='#ff2bd6']
   * @param {boolean} [config.locked=false]
   */
  constructor({
    x = 480,
    y = 270,
    radius = 28,
    lifetime = 4.5,
    spawnDuration = 0.25,
    destroyDuration = 0.32,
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
    this.lifetime = lifetime;
    this.spawnDuration = spawnDuration;
    this.destroyDuration = destroyDuration;
    this.locked = locked;

    this.state = TARGET_STATES.SPAWNING;
    this.age = 0;
    this.stateTimer = 0;
    this.scale = 0.01;
    this.shards = [];
    this.done = false;
  }

  /**
   * Returns true while the target can still be interacted with or is spawning.
   * @returns {boolean}
   */
  isAlive() {
    return (
      this.state === TARGET_STATES.SPAWNING ||
      this.state === TARGET_STATES.ACTIVE
    );
  }

  /**
   * Transitions target into a shatter state (HIT, MISSED, or EXPIRED).
   * @param {string} nextState
   * @param {string} shardColor
   */
  _beginShatter(nextState, shardColor) {
    if (!this.isAlive()) {
      return;
    }

    this.state = nextState;
    this.stateTimer = 0;
    this.active = false;
    this.shards = [];

    for (let i = 0; i < SHARD_COUNT; i += 1) {
      const baseAngle = (Math.PI * 2 * i) / SHARD_COUNT;
      const angle = baseAngle + (Math.random() - 0.5) * 0.35;
      const speed = 90 + Math.random() * 140;
      this.shards.push({
        x: this.x + Math.cos(angle) * (this.radius * 0.35),
        y: this.y + Math.sin(angle) * (this.radius * 0.35),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 4 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: i % 2 === 0 ? shardColor : '#ffffff',
      });
    }
  }

  /**
   * Marks the target as HIT and triggers cyan/white shatter.
   */
  hit() {
    this._beginShatter(TARGET_STATES.HIT, '#00ff9d');
  }

  /**
   * Marks the target as MISSED (bad timing) and triggers red shatter.
   */
  miss() {
    this._beginShatter(TARGET_STATES.MISSED, '#ff3b5c');
  }

  /**
   * Marks the target as EXPIRED (lifetime elapsed) and triggers dim shatter.
   */
  expire() {
    this._beginShatter(TARGET_STATES.EXPIRED, '#64748b');
  }

  /**
   * Updates spawn scale-in, active lifetime, or destroy shatter animation.
   * @param {number} dt - Delta time in seconds
   */
  update(dt) {
    if (this.done) {
      return;
    }

    if (this.state === TARGET_STATES.SPAWNING) {
      this.stateTimer += dt;
      const t = Math.min(1, this.stateTimer / this.spawnDuration);
      // Smooth back-out overshoot from 0 -> ~1.08 -> 1.0
      const inv = t - 1;
      const c1 = 1.70158;
      const c3 = c1 + 1;
      this.scale = Math.max(0.01, 1 + c3 * inv * inv * inv + c1 * inv * inv);

      if (t >= 1) {
        this.scale = 1;
        this.state = TARGET_STATES.ACTIVE;
        this.stateTimer = 0;
      }
      return;
    }

    if (this.state === TARGET_STATES.ACTIVE) {
      this.age += dt;
      if (this.lifetime > 0 && this.age >= this.lifetime) {
        this.expire();
      }
      return;
    }

    // Shatter animation for HIT, MISSED, or EXPIRED
    this.stateTimer += dt;
    for (const shard of this.shards) {
      shard.x += shard.vx * dt;
      shard.y += shard.vy * dt;
      shard.vx *= 0.94;
      shard.vy *= 0.94;
      shard.rot += shard.vrot * dt;
    }

    if (this.stateTimer >= this.destroyDuration) {
      this.done = true;
      this.visible = false;
    }
  }

  /**
   * Draws either the scaled target (rings + center) or the shatter shards.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.visible || this.done) {
      return;
    }

    if (this.isAlive()) {
      this._drawTargetBody(ctx);
    } else {
      this._drawShatter(ctx);
    }
  }

  /**
   * Renders the target's concentric neon rings, center dot, and lifetime arc.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawTargetBody(ctx) {
    const activeColor = this.locked ? '#64748b' : this.color;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.scale, this.scale);

    ctx.shadowColor = activeColor;
    ctx.shadowBlur = this.locked ? 4 : this.glow;

    // Translucent core fill
    ctx.fillStyle = this.locked
      ? 'rgba(100, 116, 139, 0.14)'
      : 'rgba(255, 43, 214, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Outer neon ring
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bullseye ring
    ctx.strokeStyle = this.locked ? '#94a3b8' : '#00f5ff';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 0.52, 0, Math.PI * 2);
    ctx.stroke();

    // Center node
    ctx.fillStyle = this.locked ? '#94a3b8' : '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Subtle remaining-lifetime arc when ACTIVE
    if (this.state === TARGET_STATES.ACTIVE && this.lifetime > 0 && !this.locked) {
      const remaining = Math.max(0, 1 - this.age / this.lifetime);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        this.radius + 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * remaining
      );
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Renders the shatter animation (expanding shockwave + rotating neon shards).
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawShatter(ctx) {
    const progress = Math.min(1, this.stateTimer / this.destroyDuration);
    const alpha = 1 - progress;

    const ringColor =
      this.state === TARGET_STATES.HIT
        ? `rgba(0, 255, 157, ${alpha})`
        : this.state === TARGET_STATES.MISSED
          ? `rgba(255, 59, 92, ${alpha})`
          : `rgba(148, 163, 184, ${alpha * 0.7})`;

    ctx.save();

    // Shockwave ring
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2.5 * alpha;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * (1 + progress * 0.9), 0, Math.PI * 2);
    ctx.stroke();

    // Flying neon shards
    ctx.globalAlpha = alpha;
    for (const shard of this.shards) {
      ctx.save();
      ctx.translate(shard.x, shard.y);
      ctx.rotate(shard.rot);
      ctx.shadowColor = shard.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = shard.color;
      ctx.beginPath();
      ctx.moveTo(0, -shard.size);
      ctx.lineTo(shard.size * 0.7, shard.size * 0.6);
      ctx.lineTo(-shard.size * 0.7, shard.size * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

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
