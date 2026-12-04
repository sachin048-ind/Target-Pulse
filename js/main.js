/**
 * main.js
 * Entry point for Target Pulse (G0107).
 * Handles aspect-ratio-preserving window scaling and high-DPI (devicePixelRatio)
 * backing store setup while keeping logical gameplay at 960x540.
 */

import { initGame, GameState } from './game.js';

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;
const ASPECT_RATIO = LOGICAL_WIDTH / LOGICAL_HEIGHT;

/**
 * Resizes the canvas CSS box to fit the window at a 16:9 aspect ratio and
 * scales the internal backing store for high-DPI screens.
 * @param {HTMLCanvasElement} canvas
 * @param {CanvasRenderingContext2D} ctx
 */
function resizeCanvas(canvas, ctx) {
  const padding = 24;
  const availW = Math.max(320, window.innerWidth - padding);
  const availH = Math.max(180, window.innerHeight - padding);

  let cssW = availW;
  let cssH = cssW / ASPECT_RATIO;

  if (cssH > availH) {
    cssH = availH;
    cssW = cssH * ASPECT_RATIO;
  }

  cssW = Math.floor(cssW);
  cssH = Math.floor(cssH);

  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(LOGICAL_WIDTH * dpr);
  canvas.height = Math.round(LOGICAL_HEIGHT * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  GameState.dpr = dpr;
}

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('gameCanvas');
  if (!canvas) {
    throw new Error('Canvas element #gameCanvas not found.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D rendering context could not be initialized.');
  }

  resizeCanvas(canvas, ctx);
  window.addEventListener('resize', () => resizeCanvas(canvas, ctx));

  initGame(canvas, ctx);
});
