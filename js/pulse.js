/**
 * pulse.js
 * Expanding/contracting pulse ring indicator for targets.
 * Supports ping-pong and repeat loop modes, a visible highlighted correct zone,
 * and green neon glow when the pulse is inside the valid zone.
 */

export const PULSE_LOOP_MODES = Object.freeze({
  PING_PONG: 'ping-pong',
  REPEAT: 'repeat',
});

export class Pulse {
  /**
   * @param {object} [config]
   * @param {number} [config.speed=0.85] - Normalized phase units per second
   * @param {number} [config.phase=0] - Initial normalized phase in [0, 1]
   * @param {string} [config.loopMode='ping-pong'] - 'ping-pong' or 'repeat'
   * @param {number} [config.zoneMin=0.38] - Lower bound of valid zone in [0, 1]
   * @param {number} [config.zoneMax=0.62] - Upper bound of valid zone in [0, 1]
   * @param {number} [config.minRadiusScale=0.55] - Innermost pulse radius multiplier
   * @param {number} [config.maxRadiusScale=1.85] - Outermost pulse radius multiplier
   */
  constructor({
    speed = 0.85,
    phase = 0,
    loopMode = PULSE_LOOP_MODES.PING_PONG,
    zoneMin = 0.38,
    zoneMax = 0.62,
    minRadiusScale = 0.55,
    maxRadiusScale = 1.85,
  } = {}) {
    this.speed = speed;
    this.phase = Math.max(0, Math.min(1, phase));
    this.loopMode = loopMode;
    this.direction = 1;

    this.zoneMin = zoneMin;
    this.zoneMax = zoneMax;
    this.minRadiusScale = minRadiusScale;
    this.maxRadiusScale = maxRadiusScale;
  }

  /**
   * Advances the pulse phase according to speed and loopMode.
   * @param {number} dt - Delta time in seconds
   */
  update(dt) {
    if (this.loopMode === PULSE_LOOP_MODES.REPEAT) {
      this.phase = (this.phase + this.speed * dt) % 1;
      if (this.phase < 0) {
        this.phase += 1;
      }
      return;
    }

    // Ping-pong mode: bounce cleanly between 0 and 1
    this.phase += this.speed * dt * this.direction;

    if (this.phase >= 1) {
      this.phase = Math.max(0, 1 - (this.phase - 1));
      this.direction = -1;
    } else if (this.phase <= 0) {
      this.phase = Math.min(1, -this.phase);
      this.direction = 1;
    }
  }

  /**
   * Returns true when the pulse phase is inside the valid hit zone.
   * @returns {boolean}
   */
  isInZone() {
    return this.phase >= this.zoneMin && this.phase <= this.zoneMax;
  }

  /**
   * Converts a normalized phase value [0, 1] to a pixel radius around a target.
   * @param {number} targetRadius
   * @param {number} [t=this.phase]
   * @returns {number}
   */
  getRadiusAt(targetRadius, t = this.phase) {
    const scale =
      this.minRadiusScale + (this.maxRadiusScale - this.minRadiusScale) * t;
    return targetRadius * scale;
  }

  /**
   * Draws the highlighted correct-zone band and the moving pulse ring.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x - Target center X
   * @param {number} y - Target center Y
   * @param {number} targetRadius - Base radius of the target
   */
  draw(ctx, x, y, targetRadius) {
    const inZone = this.isInZone();
    const zoneInner = this.getRadiusAt(targetRadius, this.zoneMin);
    const zoneOuter = this.getRadiusAt(targetRadius, this.zoneMax);
    const zoneMid = (zoneInner + zoneOuter) / 2;
    const zoneThickness = Math.max(2, zoneOuter - zoneInner);
    const pulseRadius = this.getRadiusAt(targetRadius, this.phase);

    ctx.save();

    // 1. Highlighted correct-zone band
    ctx.beginPath();
    ctx.arc(x, y, zoneMid, 0, Math.PI * 2);
    ctx.strokeStyle = inZone
      ? 'rgba(0, 255, 157, 0.28)'
      : 'rgba(0, 245, 255, 0.14)';
    ctx.lineWidth = zoneThickness;
    ctx.stroke();

    // Crisp zone boundary rings
    ctx.strokeStyle = inZone
      ? 'rgba(0, 255, 157, 0.7)'
      : 'rgba(0, 245, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);

    ctx.beginPath();
    ctx.arc(x, y, zoneInner, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, zoneOuter, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);

    // 2. Active pulse ring (glows green when inside the correct zone)
    const pulseColor = inZone ? '#00ff9d' : '#38bdf8';
    ctx.shadowColor = pulseColor;
    ctx.shadowBlur = inZone ? 20 : 8;
    ctx.strokeStyle = pulseColor;
    ctx.lineWidth = inZone ? 3.5 : 2.2;

    ctx.beginPath();
    ctx.arc(x, y, pulseRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}

/**
 * Factory helper for creating a Pulse instance.
 * @param {object} [config]
 * @returns {Pulse}
 */
export function createPulse(config = {}) {
  return new Pulse(config);
}
