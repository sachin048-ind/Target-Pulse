/**
 * levels.js
 * Data-driven level definitions for Target Pulse (G0107):
 * - Level 1: Guided starter stage (wider pulse zone, slower pulse, unlimited ammo)
 * - Level 2: Secondary environmental switches + strict shot/resource cap
 */

import { PULSE_LOOP_MODES } from './pulse.js';

export const LEVELS = [
  {
    id: 1,
    name: 'Calibration Grid',
    guided: true,
    targetGoal: 6,
    timer: 45,
    maxShots: 0, // 0 = unlimited ammo in starter stage
    maxMisses: 5,
    zoneMin: 0.34,
    zoneMax: 0.66,
    spawner: {
      mode: 'mixed',
      maxConcurrent: 2,
      spawnInterval: 1.15,
      initialDelay: 0.25,
      minSpacing: 44,
      totalTargets: 0,
      pulseSpeed: 0.72,
      pulseLoopMode: PULSE_LOOP_MODES.PING_PONG,
      targetRadius: 30,
      targetLifetime: 6.0,
      scripted: [
        {
          x: 480,
          y: 280,
          radius: 32,
          pulseSpeed: 0.62,
          phase: 0.15,
          lifetime: 7.5,
          zoneMin: 0.34,
          zoneMax: 0.66,
          nextDelay: 0.9,
        },
        {
          x: 310,
          y: 230,
          radius: 30,
          pulseSpeed: 0.7,
          phase: 0.05,
          lifetime: 6.5,
          zoneMin: 0.34,
          zoneMax: 0.66,
          nextDelay: 0.9,
        },
        {
          x: 650,
          y: 320,
          radius: 30,
          pulseSpeed: 0.75,
          phase: 0.25,
          lifetime: 6.5,
          zoneMin: 0.34,
          zoneMax: 0.66,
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
        x: 150,
        y: 175,
        size: 36,
        label: 'GATE A',
        activated: false,
        linkGroup: 'A',
      },
      {
        x: 810,
        y: 385,
        size: 36,
        label: 'GATE B',
        activated: false,
        linkGroup: 'B',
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
