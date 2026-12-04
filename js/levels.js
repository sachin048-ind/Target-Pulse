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
      decoyChance: 0,
      bonusChance: 0.12,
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
    timer: 36,
    maxShots: 12, // Tight resource cap (8 targets + tactical switch shots)
    maxMisses: 3,
    zoneMin: 0.43,
    zoneMax: 0.57, // Narrower correct zone than Level 1
    spawner: {
      mode: 'mixed',
      maxConcurrent: 5,
      spawnInterval: 0.9,
      initialDelay: 0.15,
      minSpacing: 34,
      totalTargets: 0,
      pulseSpeed: [0.95, 1.55],
      pulseLoopMode: PULSE_LOOP_MODES.PING_PONG,
      targetRadius: 25,
      targetLifetime: 12.0,
      decoyChance: 0.22,
      bonusChance: 0.15,
      scripted: [
        {
          // Fast hard target — ideal to slow or freeze with a switch
          x: 480,
          y: 185,
          radius: 26,
          pulseSpeed: 1.65,
          phase: 0.1,
          lifetime: 16.0,
          nextDelay: 0.06,
        },
        {
          x: 315,
          y: 260,
          radius: 25,
          pulseSpeed: 1.15,
          phase: 0.35,
          lifetime: 14.0,
          nextDelay: 0.06,
        },
        {
          x: 645,
          y: 260,
          radius: 25,
          pulseSpeed: 0.92,
          phase: 0.6,
          lifetime: 14.0,
          nextDelay: 0.06,
        },
        {
          x: 365,
          y: 390,
          radius: 26,
          pulseSpeed: 0.78,
          phase: 0.2,
          lifetime: 15.0,
          nextDelay: 0.06,
        },
        {
          x: 595,
          y: 390,
          radius: 25,
          pulseSpeed: 1.32,
          phase: 0.75,
          lifetime: 14.0,
          nextDelay: 0.85,
        },
      ],
    },
    switches: [
      {
        x: 115,
        y: 190,
        size: 42,
        effect: SWITCH_EFFECTS.SLOW_PULSES,
        cooldown: 7,
        duration: 4.5,
        cost: 1,
        maxUses: 2,
      },
      {
        x: 115,
        y: 365,
        size: 42,
        effect: SWITCH_EFFECTS.FREEZE_PULSE,
        cooldown: 7,
        duration: 3.5,
        cost: 1,
        maxUses: 2,
      },
      {
        x: 845,
        y: 275,
        size: 42,
        effect: SWITCH_EFFECTS.REVERSE_PULSE,
        cooldown: 5,
        duration: 0,
        cost: 0,
        maxUses: 3,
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
