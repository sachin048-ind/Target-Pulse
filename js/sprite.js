/**
 * sprite.js
 * Base Sprite class and 2D collision utilities (circle-vs-point,
 * circle-vs-circle, and AABB) for Target Pulse.
 */

/**
 * Checks whether point (px, py) lies inside or on circle (cx, cy, radius).
 * @param {number} px
 * @param {number} py
 * @param {number} cx
 * @param {number} cy
 * @param {number} radius
 * @returns {boolean}
 */
export function pointInCircle(px, py, cx, cy, radius) {
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * Checks whether two circles overlap, with optional extra spacing padding.
 * @param {number} ax
 * @param {number} ay
 * @param {number} ar
 * @param {number} bx
 * @param {number} by
 * @param {number} br
 * @param {number} [padding=0]
 * @returns {boolean}
 */
export function circleOverlapsCircle(ax, ay, ar, bx, by, br, padding = 0) {
  const dx = ax - bx;
  const dy = ay - by;
  const minDist = ar + br + padding;
  return dx * dx + dy * dy < minDist * minDist;
}

/**
 * Checks whether two axis-aligned bounding boxes overlap.
 * Boxes must expose { left, right, top, bottom }.
 * @param {{ left: number, right: number, top: number, bottom: number }} a
 * @param {{ left: number, right: number, top: number, bottom: number }} b
 * @returns {boolean}
 */
export function aabbIntersects(a, b) {
  return (
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top
  );
}

/**
 * Checks whether point (px, py) lies inside an AABB { left, right, top, bottom }.
 * @param {number} px
 * @param {number} py
 * @param {{ left: number, right: number, top: number, bottom: number }} box
 * @returns {boolean}
 */
export function pointInAABB(px, py, box) {
  return px >= box.left && px <= box.right && py >= box.top && py <= box.bottom;
}

export class Sprite {
  /**
   * @param {object} [config]
   * @param {number} [config.x=0] - Center X position
   * @param {number} [config.y=0] - Center Y position
   * @param {number} [config.w=32] - Bounding width
   * @param {number} [config.h=32] - Bounding height
   * @param {string} [config.color='#00f5ff'] - Primary neon color
   * @param {number} [config.glow=12] - Canvas shadowBlur intensity
   * @param {boolean} [config.visible=true]
   * @param {boolean} [config.active=true]
   */
  constructor({
    x = 0,
    y = 0,
    w = 32,
    h = 32,
    color = '#00f5ff',
    glow = 12,
    visible = true,
    active = true,
  } = {}) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.color = color;
    this.glow = glow;
    this.visible = visible;
    this.active = active;
  }

  /**
   * Returns axis-aligned bounding box for sprite collision checks.
   * @returns {{ x: number, y: number, w: number, h: number, left: number, right: number, top: number, bottom: number, cx: number, cy: number }}
   */
  getBounds() {
    const halfW = this.w / 2;
    const halfH = this.h / 2;
    return {
      x: this.x - halfW,
      y: this.y - halfH,
      w: this.w,
      h: this.h,
      left: this.x - halfW,
      right: this.x + halfW,
      top: this.y - halfH,
      bottom: this.y + halfH,
      cx: this.x,
      cy: this.y,
    };
  }

  /**
   * Checks AABB overlap with another Sprite.
   * @param {Sprite} other
   * @returns {boolean}
   */
  intersects(other) {
    return aabbIntersects(this.getBounds(), other.getBounds());
  }

  /**
   * Checks whether a point (px, py) lies within this sprite's bounding box.
   * @param {number} px
   * @param {number} py
   * @returns {boolean}
   */
  containsPoint(px, py) {
    return pointInAABB(px, py, this.getBounds());
  }

  /**
   * Procedural fallback draw method; subclasses override for custom neon shapes
   * or image-based assets.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.visible) {
      return;
    }

    const b = this.getBounds();
    ctx.save();
    ctx.shadowColor = this.color;
    ctx.shadowBlur = this.glow;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.restore();
  }
}
