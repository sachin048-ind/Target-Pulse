/**
 * audio.js
 * Procedural Web Audio API sound effects for Target Pulse (G0107):
 * - Rhythmic pulse tick rising in pitch near the valid zone
 * - Hit & Perfect chimes
 * - Miss buzz
 * - Switch click
 * - Low-resource warning beep
 * - Win / Lose jingles
 * - Mute toggle
 */

const AudioContextClass =
  typeof window !== 'undefined'
    ? window.AudioContext || window.webkitAudioContext
    : null;

export const AudioFX = {
  ctx: null,
  muted: false,
  _lastWarningAt: 0,

  /**
   * Lazily creates and resumes the Web Audio context on user interaction.
   * @returns {AudioContext|null}
   */
  unlock() {
    if (!AudioContextClass) {
      return null;
    }
    if (!this.ctx) {
      this.ctx = new AudioContextClass();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  /**
   * Toggles mute state.
   * @returns {boolean} New muted state
   */
  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  /**
   * Plays a single oscillator tone with clean attack/release envelope.
   * @param {object} opts
   */
  _tone({
    freq = 440,
    endFreq = freq,
    duration = 0.1,
    type = 'sine',
    volume = 0.14,
    delay = 0,
  }) {
    if (this.muted) {
      return;
    }
    const ctx = this.unlock();
    if (!ctx) {
      return;
    }

    const start = ctx.currentTime + delay;
    const stop = start + duration;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), stop);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.012, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, stop);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(stop + 0.01);
  },

  /**
   * Plays a rhythmic pulse tick whose pitch rises as the pulse nears the zone.
   * @param {number} closeness - Normalized 0..1 (1 = inside zone)
   * @param {boolean} inZone
   */
  playPulseTick(closeness = 0, inZone = false) {
    const clamped = Math.max(0, Math.min(1, closeness));
    const freq = inZone ? 780 : 260 + clamped * 380;
    this._tone({
      freq,
      endFreq: freq * 1.06,
      duration: 0.045,
      type: inZone ? 'triangle' : 'sine',
      volume: inZone ? 0.09 : 0.055,
    });
  },

  /**
   * Plays a hit chime (brighter arpeggio for PERFECT).
   * @param {boolean} isPerfect
   */
  playHit(isPerfect = false) {
    if (isPerfect) {
      this._tone({ freq: 587.33, duration: 0.09, type: 'triangle', volume: 0.15, delay: 0 });
      this._tone({ freq: 880, duration: 0.1, type: 'triangle', volume: 0.16, delay: 0.055 });
      this._tone({ freq: 1174.66, duration: 0.16, type: 'sine', volume: 0.16, delay: 0.11 });
    } else {
      this._tone({ freq: 523.25, duration: 0.08, type: 'triangle', volume: 0.13, delay: 0 });
      this._tone({ freq: 659.25, duration: 0.12, type: 'sine', volume: 0.13, delay: 0.05 });
    }
  },

  /**
   * Plays a low buzz for misses, bad timing, or decoy hits.
   */
  playMiss() {
    this._tone({
      freq: 165,
      endFreq: 92,
      duration: 0.18,
      type: 'sawtooth',
      volume: 0.12,
    });
  },

  /**
   * Plays a crisp tactical switch click.
   */
  playSwitch() {
    this._tone({
      freq: 980,
      endFreq: 420,
      duration: 0.06,
      type: 'square',
      volume: 0.09,
    });
    this._tone({
      freq: 640,
      endFreq: 920,
      duration: 0.07,
      type: 'triangle',
      volume: 0.1,
      delay: 0.035,
    });
  },

  /**
   * Plays a throttled low-resource warning beep.
   */
  playLowWarning() {
    const now = performance.now();
    if (now - this._lastWarningAt < 1400) {
      return;
    }
    this._lastWarningAt = now;
    this._tone({ freq: 880, duration: 0.06, type: 'square', volume: 0.07, delay: 0 });
    this._tone({ freq: 880, duration: 0.06, type: 'square', volume: 0.07, delay: 0.1 });
  },

  /**
   * Plays an ascending arcade win jingle.
   */
  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._tone({
        freq,
        duration: idx === notes.length - 1 ? 0.28 : 0.11,
        type: 'triangle',
        volume: 0.15,
        delay: idx * 0.09,
      });
    });
  },

  /**
   * Plays a descending arcade lose jingle.
   */
  playLose() {
    const notes = [392.0, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      this._tone({
        freq,
        duration: idx === notes.length - 1 ? 0.32 : 0.14,
        type: 'sawtooth',
        volume: 0.11,
        delay: idx * 0.12,
      });
    });
  },
};
