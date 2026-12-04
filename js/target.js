/**
 * target.js
 * Target entity extending Sprite with position, radius, lifetime,
 * lifecycle states (SPAWNING, ACTIVE, HIT, MISSED, EXPIRED),
 * scale-in spawn animation, shatter destroy animation, integrated Pulse,
 * and tryHit(target, click) evaluation.
 */

import { Sprite, pointInCircle, circleOverlapsCircle } from './sprite.js';
import { Pulse, PULSE_LOOP_MODES } from './pulse.js';

export const CONFIG = {
  PERFECT_TOLERANCE: 0.05, // Max phase distance from zone center for PERFECT
  ZONE_TOLERANCE: 0.02,    // Forgiving edge tolerance around pulse correct zone
};

export const TARGET_STATES = Object.freeze({
  SPAWNING: 'SPAWNING',
  ACTIVE: 'ACTIVE',
  HIT: 'HIT',
  MISSED: 'MISSED',
  EXPIRED: 'EXPIRED',
});

export const HIT_RESULTS = Object.freeze({
  PERFECT: 'PERFECT',
  GOOD: 'GOOD',
  EARLY: 'EARLY',
  LATE: 'LATE',
  MISS: 'MISS',
  DECOY: 'DECOY',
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
   * @param {boolean} [config.isDecoy=false]
   * @param {boolean} [config.isBonus=false]
   * @param {Pulse|object} [config.pulse] - Pulse instance or config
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
    isDecoy = false,
    isBonus = false,
    pulse = null,
    ...rest
  } = {}) {
    super({
      x,
      y,
      w: radius * 2,
      h: radius * 2,
      color: isDecoy ? '#ff3b5c' : isBonus ? '#ffd700' : color,
      glow: isBonus ? 20 : 16,
      ...rest,
    });

    this.radius = radius;
    this.lifetime = lifetime;
    this.spawnDuration = spawnDuration;
    this.destroyDuration = destroyDuration;
    this.locked = locked;
    this.isDecoy = isDecoy;
    this.isBonus = isBonus;
    this.pulse = pulse instanceof Pulse ? pulse : new Pulse(pulse || {});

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
   * Marks the target as HIT and triggers green/white shatter.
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
   * Updates spawn scale-in, active lifetime, pulse, or destroy shatter animation.
   * @param {number} dt - Delta time in seconds
   */
  update(dt) {
    if (this.done) {
      return;
    }

    if (this.state === TARGET_STATES.SPAWNING) {
      this.stateTimer += dt;
      const t = Math.min(1, this.stateTimer / this.spawnDuration);
      const inv = t - 1;
      const c1 = 1.70158;
      const c3 = c1 + 1;
      this.scale = Math.max(0.01, 1 + c3 * inv * inv * inv + c1 * inv * inv);

      this.pulse.update(dt);

      if (t >= 1) {
        this.scale = 1;
        this.state = TARGET_STATES.ACTIVE;
        this.stateTimer = 0;
      }
      return;
    }

    if (this.state === TARGET_STATES.ACTIVE) {
      this.age += dt;
      this.pulse.update(dt);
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
   * Draws either the scaled target (pulse, rings, center) or the shatter shards.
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
   * Renders the target's pulse ring, concentric neon rings, center dot, and lifetime arc.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawTargetBody(ctx) {
    const activeColor = this.locked ? '#64748b' : this.color;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.scale, this.scale);

    // Draw pulse indicator behind/around the target body when unlocked
    if (!this.locked && !this.isDecoy) {
      this.pulse.draw(ctx, 0, 0, this.radius);
    }

    ctx.shadowColor = activeColor;
    ctx.shadowBlur = this.locked ? 4 : this.glow;

    // Translucent core fill
    ctx.fillStyle = this.locked
      ? 'rgba(100, 116, 139, 0.14)'
      : this.isDecoy
        ? 'rgba(255, 59, 92, 0.18)'
        : this.isBonus
          ? 'rgba(255, 215, 0, 0.18)'
          : 'rgba(255, 43, 214, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Outer neon ring (dashed hazard ring for decoys)
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = this.isBonus ? 3 : 2.5;
    if (this.isDecoy) {
      ctx.setLineDash([6, 4]);
    }
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner bullseye ring (decoy warning X, bonus diamond, or standard ring)
    if (this.isDecoy) {
      ctx.strokeStyle = '#ffaa00';
      ctx.lineWidth = 2.2;
      const r = this.radius * 0.38;
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(r, r);
      ctx.moveTo(r, -r);
      ctx.lineTo(-r, r);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.font = 'bold 9px "Consolas", "Courier New", monospace';
      ctx.fillStyle = '#ff99aa';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('DECOY', 0, this.radius + 5);
    } else if (this.isBonus) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      const d = this.radius * 0.48;
      ctx.beginPath();
      ctx.moveTo(0, -d);
      ctx.lineTo(d, 0);
      ctx.lineTo(0, d);
      ctx.lineTo(-d, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#ffd700';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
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
    }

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
 * Evaluates a shot against a target.
 * Valid only if:
 *  (a) the crosshair/click collides with the target (Sprite AABB or point-in-bounds)
 *  (b) the target's pulse is inside the correct zone (with CONFIG.ZONE_TOLERANCE)
 *
 * @param {Target} target
 * @param {Sprite|{ x: number, y: number }} click - Crosshair sprite or click point
 * @returns {'PERFECT'|'GOOD'|'EARLY'|'LATE'|'MISS'}
 */
export function tryHit(target, click) {
  if (!target || !click || !target.isAlive() || target.locked) {
    return HIT_RESULTS.MISS;
  }

  // (a) Circle-vs-point check from crosshair center to target circle
  const collides = pointInCircle(
    click.x,
    click.y,
    target.x,
    target.y,
    target.radius
  );

  if (!collides) {
    return HIT_RESULTS.MISS;
  }

  // Shooting a decoy always counts as DECOY penalty
  if (target.isDecoy) {
    return HIT_RESULTS.DECOY;
  }

  // (b) Pulse timing check with tolerance
  const { pulse } = target;
  const minZone = Math.max(0, pulse.zoneMin - CONFIG.ZONE_TOLERANCE);
  const maxZone = Math.min(1, pulse.zoneMax + CONFIG.ZONE_TOLERANCE);
  const zoneCenter = (pulse.zoneMin + pulse.zoneMax) / 2;

  if (pulse.phase >= minZone && pulse.phase <= maxZone) {
    const distFromCenter = Math.abs(pulse.phase - zoneCenter);
    return distFromCenter <= CONFIG.PERFECT_TOLERANCE
      ? HIT_RESULTS.PERFECT
      : HIT_RESULTS.GOOD;
  }

  // Outside zone: determine EARLY vs LATE based on pulse travel direction
  if (pulse.direction < 0) {
    return pulse.phase > maxZone ? HIT_RESULTS.EARLY : HIT_RESULTS.LATE;
  }
  return pulse.phase < minZone ? HIT_RESULTS.EARLY : HIT_RESULTS.LATE;
}

/**
 * Finds a non-overlapping (x, y) spawn position for a new target,
 * keeping clear of existing alive targets and optional obstacles/switches.
 * @param {Array<{ x: number, y: number, radius?: number, w?: number }>} existingEntities
 * @param {object} [options]
 * @param {number} [options.radius=28]
 * @param {number} [options.width=960]
 * @param {number} [options.height=540]
 * @param {number} [options.marginX=70]
 * @param {number} [options.topMargin=90]
 * @param {number} [options.bottomMargin=60]
 * @param {number} [options.padding=28] - Extra spacing between targets
 * @param {number} [options.maxAttempts=50]
 * @returns {{ x: number, y: number }}
 */
export function findNonOverlappingPosition(
  existingEntities = [],
  {
    radius = 28,
    width = 960,
    height = 540,
    marginX = 70,
    topMargin = 90,
    bottomMargin = 60,
    padding = 28,
    maxAttempts = 50,
  } = {}
) {
  const minX = marginX + radius;
  const maxX = Math.max(minX + 1, width - marginX - radius);
  const minY = topMargin + radius;
  const maxY = Math.max(minY + 1, height - bottomMargin - radius);

  let bestCandidate = {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2,
  };
  let bestMinClearance = -Infinity;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const x = minX + Math.random() * (maxX - minX);
    const y = minY + Math.random() * (maxY - minY);

    let overlaps = false;
    let minClearance = Infinity;

    for (const entity of existingEntities) {
      if (entity.done) {
        continue;
      }
      const otherRadius = entity.radius ?? (entity.w ? entity.w / 2 : 28);
      if (circleOverlapsCircle(x, y, radius, entity.x, entity.y, otherRadius, padding)) {
        overlaps = true;
      }
      const clearance = Math.hypot(x - entity.x, y - entity.y) - (radius + otherRadius);
      if (clearance < minClearance) {
        minClearance = clearance;
      }
    }

    if (!overlaps) {
      return { x, y };
    }

    if (minClearance > bestMinClearance) {
      bestMinClearance = minClearance;
      bestCandidate = { x, y };
    }
  }

  return bestCandidate;
}

/**
 * Factory helper for creating a Target instance.
 * @param {object} [config]
 * @returns {Target}
 */
export function createTarget(config = {}) {
  return new Target(config);
}

/**
 * Data-driven TargetSpawner supporting scripted positions, random non-overlapping
 * placement, max-concurrent limits, spawn intervals, and per-target pulse speeds.
 */
export class TargetSpawner {
  /**
   * @param {object} [config]
   * @param {'random'|'scripted'|'mixed'} [config.mode='random']
   * @param {number} [config.maxConcurrent=3]
   * @param {number} [config.spawnInterval=1.1]
   * @param {number} [config.initialDelay=0.25]
   * @param {number} [config.minSpacing=30]
   * @param {number} [config.totalTargets=0] - 0 = unlimited (timer/goal-driven)
   * @param {number|[number, number]} [config.pulseSpeed=0.85]
   * @param {string} [config.pulseLoopMode='ping-pong']
   * @param {number} [config.targetRadius=28]
   * @param {number} [config.targetLifetime=4.5]
   * @param {Array<object>} [config.scripted=[]]
   */
  constructor(config = {}) {
    this.reset(config);
  }

  /**
   * Resets the spawner with a new level spawner configuration.
   * @param {object} [config]
   */
  reset(config = {}) {
    this.mode = config.mode ?? 'random';
    this.maxConcurrent = config.maxConcurrent ?? 3;
    this.spawnInterval = config.spawnInterval ?? 1.1;
    this.spawnTimer = config.initialDelay ?? 0.25;
    this.minSpacing = config.minSpacing ?? 30;
    this.totalTargets = config.totalTargets ?? 0;
    this.pulseSpeed = config.pulseSpeed ?? 0.85;
    this.pulseLoopMode = config.pulseLoopMode ?? PULSE_LOOP_MODES.PING_PONG;
    this.targetRadius = config.targetRadius ?? 28;
    this.targetLifetime = config.targetLifetime ?? 4.5;
    this.zoneMin = config.zoneMin ?? 0.38;
    this.zoneMax = config.zoneMax ?? 0.62;
    this.decoyChance = config.decoyChance ?? 0;
    this.bonusChance = config.bonusChance ?? 0;
    this.scriptedQueue = Array.isArray(config.scripted)
      ? config.scripted.map((item) => ({ ...item }))
      : [];
    this.spawnedCount = 0;
  }

  /**
   * Resolves a pulse speed from a scalar or [min, max] range.
   * @param {number|[number, number]} speedSpec
   * @returns {number}
   */
  _resolvePulseSpeed(speedSpec) {
    if (Array.isArray(speedSpec) && speedSpec.length >= 2) {
      const [min, max] = speedSpec;
      return min + Math.random() * (max - min);
    }
    return typeof speedSpec === 'number' ? speedSpec : 0.85;
  }

  /**
   * Returns true if no more targets will be spawned by this spawner.
   * @returns {boolean}
   */
  isFinishedSpawning() {
    if (this.mode === 'scripted') {
      return this.scriptedQueue.length === 0;
    }
    return this.totalTargets > 0 && this.spawnedCount >= this.totalTargets;
  }

  /**
   * Advances spawn timer and places new targets into `targets` when eligible.
   * @param {number} dt
   * @param {Array<Target>} targets
   * @param {{ width: number, height: number, avoid?: Array }} bounds
   * @returns {Target|null} Newly spawned target, or null
   */
  update(dt, targets, { width = 960, height = 540, avoid = [] } = {}) {
    if (this.isFinishedSpawning()) {
      return null;
    }

    const aliveCount = targets.filter((t) => t.isAlive()).length;
    if (aliveCount >= this.maxConcurrent) {
      return null;
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) {
      return null;
    }

    const scriptedItem =
      this.scriptedQueue.length > 0 ? this.scriptedQueue.shift() : null;

    if (!scriptedItem && this.mode === 'scripted') {
      return null;
    }

    let isDecoy = scriptedItem?.isDecoy ?? false;
    let isBonus = scriptedItem?.isBonus ?? false;

    if (!scriptedItem) {
      const normalAlive = targets.filter((t) => t.isAlive() && !t.isDecoy).length;
      const roll = Math.random();
      if (normalAlive >= 1 && roll < this.decoyChance) {
        isDecoy = true;
      } else if (roll < this.decoyChance + this.bonusChance) {
        isBonus = true;
      }
    }

    const radius =
      scriptedItem?.radius ?? (isBonus ? 22 : this.targetRadius);
    const allObstacles = [...targets, ...avoid];
    const pos =
      scriptedItem &&
      typeof scriptedItem.x === 'number' &&
      typeof scriptedItem.y === 'number'
        ? { x: scriptedItem.x, y: scriptedItem.y }
        : findNonOverlappingPosition(allObstacles, {
            radius,
            width,
            height,
            padding: this.minSpacing,
          });

    const speed = isBonus
      ? 1.75
      : this._resolvePulseSpeed(scriptedItem?.pulseSpeed ?? this.pulseSpeed);

    const target = createTarget({
      x: pos.x,
      y: pos.y,
      radius,
      lifetime:
        scriptedItem?.lifetime ?? (isBonus ? 3.2 : this.targetLifetime),
      locked: scriptedItem?.locked ?? false,
      isDecoy,
      isBonus,
      color: scriptedItem?.color ?? '#ff2bd6',
      pulse: {
        speed,
        phase: scriptedItem?.phase ?? 0,
        loopMode: scriptedItem?.loopMode ?? this.pulseLoopMode,
        zoneMin: scriptedItem?.zoneMin ?? this.zoneMin,
        zoneMax: scriptedItem?.zoneMax ?? this.zoneMax,
      },
    });

    targets.push(target);
    this.spawnedCount += 1;
    this.spawnTimer = scriptedItem?.nextDelay ?? this.spawnInterval;
    return target;
  }
}
