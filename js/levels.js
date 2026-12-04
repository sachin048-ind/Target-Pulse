/**
 * levels.js
 * Data-driven level definitions for Target Pulse (G0107):
 * - Level 1: Guided starter stage (wider pulse zone, slower pulse, unlimited ammo)
 * - Level 2: Secondary environmental switches + strict shot/resource cap
 */

import { PULSE_LOOP_MODES } from './pulse.js';
import { SWITCH_EFFECTS } from './switches.js';

export const LEVELS = [
  {
    id: 1,
    name: 'Calibration Grid',
    guided: true,
    targetGoal: 5,
    timer: 50,
    maxShots: 0, // 0 = unlimited ammo in starter stage
    maxMisses: 6,
    zoneMin: 0.32,
    zoneMax: 0.68,
    spawner: {
      mode: 'mixed',
      maxConcurrent: 2,
      spawnInterval: 1.25,
      initialDelay: 0.2,
      minSpacing: 48,
      totalTargets: 0,
      pulseSpeed: 0.65,
      pulseLoopMode: PULSE_LOOP_MODES.PING_PONG,
      targetRadius: 32,
      targetLifetime: 7.0,
      scripted: [
        {
          x: 480,
          y: 290,
          radius: 34,
          pulseSpeed: 0.55,
          phase: 0.1,
          lifetime: 14.0,
          zoneMin: 0.32,
          zoneMax: 0.68,
          nextDelay: 0.8,
        },
        {
          x: 300,
          y: 235,
          radius: 32,
          pulseSpeed: 0.62,
          phase: 0.05,
          lifetime: 7.5,
          zoneMin: 0.32,
          zoneMax: 0.68,
          nextDelay: 0.9,
        },
        {
          x: 660,
          y: 325,
          radius: 32,
          pulseSpeed: 0.68,
          phase: 0.2,
          lifetime: 7.5,
          zoneMin: 0.32,
          zoneMax: 0.68,
          nextDelay: 1.0,
        },
      ],
    },
    switches: [],
  },
  {
    id: 2,
    name: 'Overdrive Nexus',
    guided: false,
    targetGoal: 8,
    timer: 40,
    maxShots: 14, // Strict resource cap
    maxMisses: 4,
    zoneMin: 0.4,
    zoneMax: 0.6,
    spawner: {
      mode: 'random',
      maxConcurrent: 3,
      spawnInterval: 0.95,
      initialDelay: 0.35,
      minSpacing: 34,
      totalTargets: 0,
      pulseSpeed: [0.95, 1.35],
      pulseLoopMode: PULSE_LOOP_MODES.PING_PONG,
      targetRadius: 26,
      targetLifetime: 4.5,
      scripted: [],
    },
    switches: [
      {
        x: 135,
        y: 190,
        size: 42,
        effect: SWITCH_EFFECTS.SLOW_PULSES,
        cooldown: 6,
        duration: 4,
        cost: 1,
        maxUses: 2,
      },
      {
        x: 825,
        y: 370,
        size: 42,
        effect: SWITCH_EFFECTS.FREEZE_PULSE,
        cooldown: 6,
        duration: 3.5,
        cost: 1,
        maxUses: 2,
      },
    ],
  },
];

export const TOTAL_LEVELS = LEVELS.length;

/**
 * Returns the level configuration object for a 1-based level number.
 * @param {number} levelNumber
 * @returns {object|null}
 */
export function getLevelConfig(levelNumber) {
  return LEVELS.find((lvl) => lvl.id === levelNumber) || null;
}
