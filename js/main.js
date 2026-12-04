/**
 * main.js
 * Entry point for Target Pulse (G0107).
 * Obtains the 960x540 Canvas 2D context and boots the game module.
 */

import { initGame } from './game.js';

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('gameCanvas');
  if (!canvas) {
    throw new Error('Canvas element #gameCanvas not found.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D rendering context could not be initialized.');
  }

  initGame(canvas, ctx);
});
