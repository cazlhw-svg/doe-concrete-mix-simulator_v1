/**
 * particles.ts
 * Deterministic seeded PRNG particle layout generator for a 1 m³ concrete core section.
 * Particle counts, sizes, and cement-paste cloud opacity scale strictly with calculated
 * normalized volume fractions so moving any slider immediately and smoothly reflects
 * real volumetric changes without random flickering.
 */

import type { AggregateType, MaxAggSizeMm } from '../data/doeTables';
import type { VolumeBreakdown } from './doe';

export interface CoarseParticle {
  id: number;
  cx: number; // normalized 0..1
  cy: number;
  radius: number; // normalized to canvas size
  rotation: number;
  vertices: Array<{ angle: number; dist: number }>; // polar offsets 0..1 scale
  shade: number; // 0..1 subtle tone variation
  crushed: boolean;
}

export interface DotParticle {
  id: number;
  cx: number; // normalized 0..1
  cy: number;
  r: number; // normalized radius
  shade: number;
}

export interface ParticleScene {
  coarse: CoarseParticle[];
  fine: DotParticle[];
  water: DotParticle[];
  air: DotParticle[];
  cementPasteOpacity: number; // 0.16..0.72 proportional to cement volume fraction
  targetCounts: {
    coarse: number;
    fine: number;
    water: number;
    air: number;
  };
  viewportScaleLabel: string; // represents a 250 mm × 250 mm cross-section window into the 1 m³ block
}

/** Mulberry32 deterministic 32-bit PRNG */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates deterministic pools sorted/sliced cleanly by volume fraction so changing
 * a slider smoothly adds/removes particles without reshuffling existing ones!
 */
export function generateParticleScene(
  volumes: VolumeBreakdown,
  maxAggSizeMm: MaxAggSizeMm,
  coarseAggType: AggregateType,
  seed: number,
): ParticleScene {
  // Visual window = 250 mm × 250 mm representative slice of the 1 m³ concrete block
  const windowMm = 250;
  const aggRadiusScale =
    maxAggSizeMm === 40 ? 1.42 : maxAggSizeMm === 20 ? 1.0 : 0.66;

  // Target particle counts directly proportional to normalized volume fractions
  const coarseBaseArea = Math.PI * (0.044 * aggRadiusScale) ** 2;
  const coarseCount = Math.max(
    8,
    Math.min(180, Math.round((volumes.coarseAggFrac * 0.72) / coarseBaseArea)),
  );
  const fineCount = Math.max(20, Math.min(750, Math.round(volumes.fineAggFrac * 1500)));
  const waterCount = Math.max(10, Math.min(600, Math.round(volumes.waterFrac * 1850)));
  const airCount = Math.max(0, Math.min(180, Math.round(volumes.airFrac * 2200)));

  // Cement paste opacity scales monotonically with cement paste volume fraction (typical 0.08..0.22)
  const cementPasteOpacity = Math.min(0.76, Math.max(0.14, 0.12 + volumes.cementFrac * 3.1));

  // Separate deterministic streams per phase so changing one phase never reshuffles others
  const rngCoarse = createSeededRng(seed ^ 0x10101);
  const rngFine = createSeededRng(seed ^ 0x20202);
  const rngWater = createSeededRng(seed ^ 0x30303);
  const rngAir = createSeededRng(seed ^ 0x40404);

  const coarse: CoarseParticle[] = [];
  const isCrushed = coarseAggType === 'crushed';
  const maxAttemptsPerStone = 22;

  for (let i = 0; i < coarseCount; i++) {
    const sizeFactor = 0.72 + rngCoarse() * 0.56;
    const radius = 0.036 * aggRadiusScale * sizeFactor;
    const vertexCount = isCrushed ? 5 + Math.floor(rngCoarse() * 3) : 9 + Math.floor(rngCoarse() * 3);
    const vertices: Array<{ angle: number; dist: number }> = [];
    for (let v = 0; v < vertexCount; v++) {
      const baseAngle = (v / vertexCount) * Math.PI * 2;
      const jitter = isCrushed ? (rngCoarse() - 0.5) * 0.34 : (rngCoarse() - 0.5) * 0.12;
      const radial = isCrushed ? 0.68 + rngCoarse() * 0.38 : 0.84 + rngCoarse() * 0.2;
      vertices.push({ angle: baseAngle + jitter, dist: radial });
    }

    // Light collision avoidance for realistic packing
    let bestX = 0.06 + rngCoarse() * 0.88;
    let bestY = 0.06 + rngCoarse() * 0.88;
    let bestMinGap = -Infinity;

    for (let a = 0; a < maxAttemptsPerStone; a++) {
      const cx = 0.04 + rngCoarse() * 0.92;
      const cy = 0.04 + rngCoarse() * 0.92;
      let minGap = Infinity;
      for (let j = 0; j < coarse.length; j++) {
        const other = coarse[j]!;
        const dx = cx - other.cx;
        const dy = cy - other.cy;
        const d = Math.hypot(dx, dy) - (radius + other.radius) * 0.86;
        if (d < minGap) minGap = d;
      }
      if (minGap > 0) {
        bestX = cx;
        bestY = cy;
        break;
      }
      if (minGap > bestMinGap) {
        bestMinGap = minGap;
        bestX = cx;
        bestY = cy;
      }
    }

    coarse.push({
      id: i,
      cx: bestX,
      cy: bestY,
      radius,
      rotation: rngCoarse() * Math.PI * 2,
      vertices,
      shade: rngCoarse(),
      crushed: isCrushed,
    });
  }

  const fine: DotParticle[] = [];
  for (let i = 0; i < fineCount; i++) {
    fine.push({
      id: i,
      cx: 0.015 + rngFine() * 0.97,
      cy: 0.015 + rngFine() * 0.97,
      r: 0.0042 + rngFine() * 0.0052,
      shade: rngFine(),
    });
  }

  const water: DotParticle[] = [];
  for (let i = 0; i < waterCount; i++) {
    water.push({
      id: i,
      cx: 0.012 + rngWater() * 0.976,
      cy: 0.012 + rngWater() * 0.976,
      r: 0.0032 + rngWater() * 0.0038,
      shade: rngWater(),
    });
  }

  const air: DotParticle[] = [];
  for (let i = 0; i < airCount; i++) {
    air.push({
      id: i,
      cx: 0.02 + rngAir() * 0.96,
      cy: 0.02 + rngAir() * 0.96,
      r: 0.0045 + rngAir() * 0.006,
      shade: rngAir(),
    });
  }

  return {
    coarse,
    fine,
    water,
    air,
    cementPasteOpacity,
    targetCounts: {
      coarse: coarseCount,
      fine: fineCount,
      water: waterCount,
      air: airCount,
    },
    viewportScaleLabel: `${windowMm} × ${windowMm} mm core slice (1 m³ block)`,
  };
}
