/**
 * feedback.js
 * Immediate, readable arcade feedback:
 * - Particle bursts
 * - Floating text popups ("PERFECT!", "GOOD!", "TOO EARLY", "TOO LATE", "MISS")
 * - Screen flash overlay
 * - Brief screen shake on misses / bad timing
 */

import { HIT_RESULTS } from './target.js';

const FEEDBACK_PROFILES = {
  [HIT_RESULTS.PERFECT]: {
    label: 'PERFECT!',
    color: '#00ff9d',
    particles: 18,
    flashAlpha: 0.15,
    shakeIntensity: 3.5,
    shakeDuration: 0.1,
    hitStop: 0.045,
  },
  [HIT_RESULTS.GOOD]: {
    label: 'GOOD!',
    color: '#00f5ff',
    particles: 12,
    flashAlpha: 0.08,
    shakeIntensity: 0,
    shakeDuration: 0,
  },
  [HIT_RESULTS.EARLY]: {
    label: 'TOO EARLY',
    color: '#ffaa00',
    particles: 10,
    flashAlpha: 0.14,
    shakeIntensity: 6,
    shakeDuration: 0.18,
  },
  [HIT_RESULTS.LATE]: {
    label: 'TOO LATE',
    color: '#ff6b35',
    particles: 10,
    flashAlpha: 0.14,
    shakeIntensity: 6,
    shakeDuration: 0.18,
  },
  [HIT_RESULTS.MISS]: {
    label: 'MISS',
    color: '#ff3b5c',
    particles: 8,
    flashAlpha: 0.18,
    shakeIntensity: 8,
    shakeDuration: 0.22,
  },
  [HIT_RESULTS.DECOY]: {
    label: 'DECOY!',
    color: '#ff3b5c',
    particles: 14,
    flashAlpha: 0.24,
    shakeIntensity: 10,
    shakeDuration: 0.25,
    hitStop: 0.04,
  },
};

export const Feedback = {
  particles: [],
  popups: [],
  flashColor: '#ffffff',
  flashAlpha: 0,
  shakeTimer: 0,
  shakeDuration: 0,
  shakeIntensity: 0,
  hitStopTimer: 0,

  /**
   * Clears all active feedback effects.
   */
  reset() {
    this.particles.length = 0;
    this.popups.length = 0;
    this.flashAlpha = 0;
    this.shakeTimer = 0;
    this.shakeDuration = 0;
    this.shakeIntensity = 0;
    this.hitStopTimer = 0;
  },

  /**
   * Spawns a burst of glowing particles at (x, y).
   * @param {number} x
   * @param {number} y
   * @param {string} color
   * @param {number} [count=12]
   */
  spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 80 + Math.random() * 190;
      const maxLife = 0.28 + Math.random() * 0.22;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.2 + Math.random() * 2.8,
        color: i % 3 === 0 ? '#ffffff' : color,
        life: maxLife,
        maxLife,
      });
    }
  },

  /**
   * Spawns a floating neon popup label at (x, y).
   * @param {string} text
   * @param {number} x
   * @param {number} y
   * @param {string} color
   */
  spawnPopup(text, x, y, color) {
    this.popups.push({
      text,
      x,
      y: y - 16,
      vy: -52,
      color,
      life: 0.75,
      maxLife: 0.75,
      fontSize: 20,
    });
  },

  /**
   * Spawns a floating score delta popup (e.g. "+300") offset below the hit label.
   * @param {number} points
   * @param {number} x
   * @param {number} y
   * @param {number} [multiplier=1]
   * @param {string} [color='#e8fbff']
   */
  spawnScorePopup(points, x, y, multiplier = 1, color = '#e8fbff') {
    const multTag = multiplier > 1 ? ` x${multiplier}` : '';
    this.popups.push({
      text: `+${points}${multTag}`,
      x,
      y: y + 12,
      vy: -38,
      color,
      life: 0.8,
      maxLife: 0.8,
      fontSize: 15,
    });
  },

  /**
   * Triggers a brief full-screen color flash.
   * @param {string} color
   * @param {number} alpha
   */
  triggerFlash(color, alpha) {
    if (alpha <= 0) {
      return;
    }
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  },

  /**
   * Triggers a brief camera shake.
   * @param {number} intensity - Max pixel offset
   * @param {number} duration - Seconds
   */
  triggerShake(intensity, duration) {
    if (intensity <= 0 || duration <= 0) {
      return;
    }
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeDuration = Math.max(this.shakeDuration, duration);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  },

  /**
   * Triggers a brief hit-stop freeze for tactile impact.
   * @param {number} duration - Seconds
   */
  triggerHitStop(duration) {
    if (duration <= 0) {
      return;
    }
    this.hitStopTimer = Math.max(this.hitStopTimer, duration);
  },

  /**
   * Triggers full feedback (popup, burst, flash, shake, and target color/state)
   * for a tryHit() result.
   * @param {'PERFECT'|'GOOD'|'EARLY'|'LATE'|'MISS'} result
   * @param {number} x
   * @param {number} y
   * @param {import('./target.js').Target|null} [target=null]
   */
  triggerResult(result, x, y, target = null) {
    const profile = FEEDBACK_PROFILES[result] || FEEDBACK_PROFILES[HIT_RESULTS.MISS];

    this.spawnBurst(x, y, profile.color, profile.particles);
    this.spawnPopup(profile.label, x, y, profile.color);
    this.triggerFlash(profile.color, profile.flashAlpha);
    this.triggerShake(profile.shakeIntensity, profile.shakeDuration);
    if (profile.hitStop) {
      this.triggerHitStop(profile.hitStop);
    }

    if (target) {
      target.color = profile.color;
      if (result === HIT_RESULTS.PERFECT || result === HIT_RESULTS.GOOD) {
        target.hit();
      } else if (
        result === HIT_RESULTS.EARLY ||
        result === HIT_RESULTS.LATE ||
        result === HIT_RESULTS.DECOY
      ) {
        target.miss();
      }
    }
  },

  /**
   * Advances particles, popups, flash decay, and shake timer.
   * @param {number} dt
   */
  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.vy *= 0.96;
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
      }
    }

    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 0.9);
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) {
        this.shakeIntensity = 0;
      }
    }
  },

  /**
   * Returns current screen-shake offset { dx, dy }.
   * @returns {{ dx: number, dy: number }}
   */
  getShakeOffset() {
    if (this.shakeTimer <= 0 || this.shakeDuration <= 0) {
      return { dx: 0, dy: 0 };
    }
    const ratio = this.shakeTimer / this.shakeDuration;
    const amp = this.shakeIntensity * ratio;
    return {
      dx: (Math.random() * 2 - 1) * amp,
      dy: (Math.random() * 2 - 1) * amp,
    };
  },

  /**
   * Renders particles and floating popups in world coordinates.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawWorld(ctx) {
    ctx.save();

    // Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }

    // Popups
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of this.popups) {
      const progress = 1 - pop.life / pop.maxLife;
      const alpha = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
      const popScale = progress < 0.15 ? 0.75 + (progress / 0.15) * 0.35 : 1.0;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pop.x, pop.y);
      ctx.scale(popScale, popScale);
      ctx.font = `bold ${pop.fontSize || 20}px "Segoe UI", system-ui, sans-serif`;
      ctx.shadowColor = pop.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(5, 7, 17, 0.85)';
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  },

  /**
   * Renders the subtle full-screen flash overlay.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  drawScreenFlash(ctx, width, height) {
    if (this.flashAlpha <= 0) {
      return;
    }
    ctx.save();
    ctx.globalAlpha = this.flashAlpha;
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  },
};
