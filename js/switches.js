/**
 * switches.js
 * Environmental Switch class (toggle buttons/levers) that players click or shoot.
 * Effects: SLOW_PULSES, SHIFT_ZONE, FREEZE_PULSE, HIDE_DECOY, REVERSE_PULSE.
 * Each switch has a cooldown or ammo cost, a procedural neon icon, and a visual
 * link to the target(s) it controls.
 */

import { Sprite } from './sprite.js';

export const SWITCH_EFFECTS = Object.freeze({
  SLOW_PULSES: 'SLOW_PULSES',
  SHIFT_ZONE: 'SHIFT_ZONE',
  FREEZE_PULSE: 'FREEZE_PULSE',
  HIDE_DECOY: 'HIDE_DECOY',
  REVERSE_PULSE: 'REVERSE_PULSE',
});

const EFFECT_META = {
  [SWITCH_EFFECTS.SLOW_PULSES]: {
    label: 'SLOW',
    color: '#38bdf8',
    popup: 'PULSES SLOWED!',
  },
  [SWITCH_EFFECTS.SHIFT_ZONE]: {
    label: 'SHIFT',
    color: '#a855f7',
    popup: 'ZONE SHIFTED!',
  },
  [SWITCH_EFFECTS.FREEZE_PULSE]: {
    label: 'FREEZE',
    color: '#00f5ff',
    popup: 'PULSE FROZEN!',
  },
  [SWITCH_EFFECTS.HIDE_DECOY]: {
    label: 'PURGE',
    color: '#ffaa00',
    popup: 'DECOY CLEARED!',
  },
  [SWITCH_EFFECTS.REVERSE_PULSE]: {
    label: 'REV',
    color: '#00ff9d',
    popup: 'PULSE REVERSED!',
  },
};

export class Switch extends Sprite {
  /**
   * @param {object} [config]
   * @param {number} [config.x=150]
   * @param {number} [config.y=180]
   * @param {number} [config.size=42]
   * @param {string} [config.effect='SLOW_PULSES']
   * @param {number} [config.cooldown=6] - Seconds before switch can trigger again
   * @param {number} [config.duration=4] - Seconds for timed effects (0 = instant)
   * @param {number} [config.cost=0] - Extra shot/ammo cost to activate
   * @param {number} [config.maxUses=0] - Max activations per level (0 = unlimited)
   * @param {string} [config.label]
   * @param {boolean} [config.activated=false]
   */
  constructor({
    x = 150,
    y = 180,
    size = 42,
    effect = SWITCH_EFFECTS.SLOW_PULSES,
    cooldown = 6,
    duration = 4,
    cost = 0,
    maxUses = 0,
    label,
    activated = false,
    ...rest
  } = {}) {
    const meta = EFFECT_META[effect] || EFFECT_META[SWITCH_EFFECTS.SLOW_PULSES];
    super({
      x,
      y,
      w: size,
      h: size,
      color: meta.color,
      glow: 14,
      ...rest,
    });

    this.size = size;
    this.effect = effect;
    this.cooldown = cooldown;
    this.duration = duration;
    this.cost = cost;
    this.maxUses = maxUses;
    this.usesLeft = maxUses > 0 ? maxUses : Infinity;
    this.label = label || meta.label;
    this.activated = activated;

    this.cooldownTimer = 0;
    this.activeTimer = 0;
    this.linkedTarget = null;
    this._affectedTargets = [];
  }

  /**
   * Returns true if the switch is off cooldown and affordable.
   * @param {number} [shotsLeft=Infinity]
   * @returns {boolean}
   */
  canActivate(shotsLeft = Infinity) {
    if (Number.isFinite(this.usesLeft) && this.usesLeft <= 0) {
      return false;
    }
    if (this.cooldownTimer > 0) {
      return false;
    }
    if (this.cost > 0 && Number.isFinite(shotsLeft) && shotsLeft < this.cost) {
      return false;
    }
    return true;
  }

  /**
   * Resolves which alive targets this switch currently controls for visual linking.
   * @param {Array} targets
   * @returns {Array}
   */
  getControlledTargets(targets = []) {
    if (this.linkedTarget && this.linkedTarget.isAlive()) {
      return [this.linkedTarget];
    }

    const alive = targets.filter((t) => t.isAlive());
    if (this.effect === SWITCH_EFFECTS.HIDE_DECOY) {
      const decoys = alive.filter((t) => t.isDecoy);
      return decoys.length > 0 ? [decoys[0]] : [];
    }
    if (this.effect === SWITCH_EFFECTS.FREEZE_PULSE) {
      const normal = alive.filter((t) => !t.isDecoy);
      if (normal.length === 0) {
        return [];
      }
      // Target the fastest active target
      const fastest = normal.reduce((best, cur) =>
        cur.pulse.speed > best.pulse.speed ? cur : best
      );
      return [fastest];
    }
    return alive;
  }

  /**
   * Activates this switch's effect on the provided targets array.
   * @param {Array} targets
   * @returns {{ triggered: boolean, message: string, color: string }}
   */
  activate(targets = []) {
    const meta = EFFECT_META[this.effect] || EFFECT_META[SWITCH_EFFECTS.SLOW_PULSES];
    this.cooldownTimer = this.cooldown;
    this.activeTimer = this.duration;
    this.activated = true;
    this._affectedTargets = [];
    if (Number.isFinite(this.usesLeft)) {
      this.usesLeft = Math.max(0, this.usesLeft - 1);
    }

    const alive = targets.filter((t) => t.isAlive());

    switch (this.effect) {
      case SWITCH_EFFECTS.SLOW_PULSES: {
        for (const t of alive) {
          if (t.pulse._baseSpeed === undefined) {
            t.pulse._baseSpeed = t.pulse.speed;
          }
          t.pulse.speed = t.pulse._baseSpeed * 0.45;
          this._affectedTargets.push(t);
        }
        break;
      }

      case SWITCH_EFFECTS.SHIFT_ZONE: {
        for (const t of alive) {
          const width = t.pulse.zoneMax - t.pulse.zoneMin;
          const nextMin = t.pulse.zoneMin < 0.45 ? 0.56 : 0.24;
          t.pulse.zoneMin = Number(nextMin.toFixed(2));
          t.pulse.zoneMax = Number(Math.min(0.92, nextMin + width).toFixed(2));
        }
        break;
      }

      case SWITCH_EFFECTS.FREEZE_PULSE: {
        const normal = alive.filter((t) => !t.isDecoy);
        const candidate =
          normal.length > 0
            ? normal.reduce((best, cur) =>
                cur.pulse.speed > best.pulse.speed ? cur : best
              )
            : alive[0];
        if (candidate) {
          this.linkedTarget = candidate;
          if (candidate.pulse._baseSpeed === undefined) {
            candidate.pulse._baseSpeed = candidate.pulse.speed;
          }
          candidate.pulse.speed = 0;
          this._affectedTargets.push(candidate);
        }
        break;
      }

      case SWITCH_EFFECTS.HIDE_DECOY: {
        const decoy = alive.find((t) => t.isDecoy) || alive.find((t) => t.locked);
        if (decoy) {
          this.linkedTarget = decoy;
          decoy.expire();
        }
        break;
      }

      case SWITCH_EFFECTS.REVERSE_PULSE: {
        for (const t of alive) {
          t.pulse.direction *= -1;
        }
        break;
      }

      default:
        break;
    }

    return {
      triggered: true,
      message: meta.popup,
      color: meta.color,
    };
  }

  /**
   * Updates cooldown and active effect timers, restoring timed pulse modifiers on expiry.
   * @param {number} dt
   */
  update(dt) {
    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
    }

    if (this.activeTimer > 0) {
      this.activeTimer = Math.max(0, this.activeTimer - dt);
      if (this.activeTimer === 0) {
        this.activated = false;
        this._restoreAffectedTargets();
      }
    }
  }

  /**
   * Restores original pulse speeds when a timed effect expires.
   */
  _restoreAffectedTargets() {
    for (const t of this._affectedTargets) {
      if (t && t.pulse && t.pulse._baseSpeed !== undefined) {
        t.pulse.speed = t.pulse._baseSpeed;
        delete t.pulse._baseSpeed;
      }
    }
    this._affectedTargets = [];
    this.linkedTarget = null;
  }

  /**
   * Draws a visual glowing dashed tether from this switch to the target(s) it controls.
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array} targets
   */
  drawLink(ctx, targets = []) {
    if (!this.visible) {
      return;
    }

    const controlled = this.getControlledTargets(targets);
    if (controlled.length === 0) {
      return;
    }

    const meta = EFFECT_META[this.effect] || EFFECT_META[SWITCH_EFFECTS.SLOW_PULSES];

    ctx.save();
    ctx.strokeStyle = meta.color;
    ctx.globalAlpha = this.activated ? 0.65 : 0.22;
    ctx.lineWidth = this.activated ? 2 : 1.2;
    ctx.setLineDash([6, 6]);

    for (const target of controlled) {
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();

      // Small link node on controlled target edge
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(target.x, target.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Draws the procedural neon switch housing, effect icon, cooldown sweep, and cost/label.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.visible) {
      return;
    }

    const meta = EFFECT_META[this.effect] || EFFECT_META[SWITCH_EFFECTS.SLOW_PULSES];
    const depleted = Number.isFinite(this.usesLeft) && this.usesLeft <= 0;
    const onCooldown = this.cooldownTimer > 0;
    const baseColor = depleted || onCooldown ? '#64748b' : meta.color;
    const half = this.w / 2;

    ctx.save();
    ctx.shadowColor = baseColor;
    ctx.shadowBlur = this.activated ? 20 : onCooldown ? 4 : this.glow;

    // Octagonal / rounded-square arcade button housing
    ctx.fillStyle = this.activated
      ? 'rgba(0, 255, 157, 0.18)'
      : onCooldown
        ? 'rgba(30, 41, 59, 0.65)'
        : 'rgba(10, 16, 36, 0.88)';
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    ctx.roundRect(this.x - half, this.y - half, this.w, this.h, 8);
    ctx.fill();
    ctx.stroke();

    // Draw clear procedural icon for the switch effect
    this._drawIcon(ctx, baseColor);

    // Cooldown progress ring
    if (onCooldown && this.cooldown > 0) {
      const ratio = 1 - this.cooldownTimer / this.cooldown;
      ctx.shadowBlur = 0;
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(
        this.x,
        this.y,
        half + 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * ratio
      );
      ctx.stroke();
    }

    // Label below switch
    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 10px "Consolas", "Courier New", monospace';
    ctx.fillStyle = baseColor;
    let statusText = this.label;
    if (depleted) {
      statusText = `${this.label} (EMPTY)`;
    } else if (onCooldown) {
      statusText = `${this.label} (${this.cooldownTimer.toFixed(1)}s)`;
    } else if (Number.isFinite(this.usesLeft)) {
      statusText = `${this.label} [${this.usesLeft}/${this.maxUses}]`;
    } else if (this.cost > 0) {
      statusText = `${this.label} [-${this.cost}]`;
    }
    ctx.fillText(statusText, this.x, this.y + half + 7);

    ctx.restore();
  }

  /**
   * Draws a distinct neon icon inside the switch body.
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} color
   */
  _drawIcon(ctx, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const cx = this.x;
    const cy = this.y;

    switch (this.effect) {
      case SWITCH_EFFECTS.SLOW_PULSES:
        // Double left-pointing slow-down chevrons
        ctx.beginPath();
        ctx.moveTo(cx - 2, cy - 7);
        ctx.lineTo(cx - 9, cy);
        ctx.lineTo(cx - 2, cy + 7);
        ctx.moveTo(cx + 7, cy - 7);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + 7, cy + 7);
        ctx.stroke();
        break;

      case SWITCH_EFFECTS.SHIFT_ZONE:
        // Horizontal shift arrows
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy - 4);
        ctx.lineTo(cx + 9, cy - 4);
        ctx.lineTo(cx + 5, cy - 8);
        ctx.moveTo(cx + 9, cy + 4);
        ctx.lineTo(cx - 9, cy + 4);
        ctx.lineTo(cx - 5, cy + 8);
        ctx.stroke();
        break;

      case SWITCH_EFFECTS.FREEZE_PULSE:
        // Pause / freeze bars inside a small crystal
        ctx.fillRect(cx - 6, cy - 7, 4, 14);
        ctx.fillRect(cx + 2, cy - 7, 4, 14);
        break;

      case SWITCH_EFFECTS.HIDE_DECOY:
        // Crossed-out X shield
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy - 7);
        ctx.lineTo(cx + 7, cy + 7);
        ctx.moveTo(cx + 7, cy - 7);
        ctx.lineTo(cx - 7, cy + 7);
        ctx.stroke();
        break;

      case SWITCH_EFFECTS.REVERSE_PULSE:
        // Circular reverse arc
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0.3, Math.PI * 1.65);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 4, cy - 10);
        ctx.lineTo(cx + 7, cy - 5);
        ctx.lineTo(cx + 1, cy - 4);
        ctx.stroke();
        break;

      default:
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
    }

    ctx.restore();
  }
}

// Keep backward-compatible alias
export const EnvSwitch = Switch;

/**
 * Factory helper for creating a Switch instance.
 * @param {object} [config]
 * @returns {Switch}
 */
export function createSwitch(config = {}) {
  return new Switch(config);
}
