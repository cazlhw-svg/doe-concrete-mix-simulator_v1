import { describe, expect, it } from 'vitest';
import { PRESETS } from '../data/doeTables';
import {
  calcBatchingCorrection,
  calcFreeWaterContent,
  calcTargetMeanStrength,
  calcVolumeBreakdown,
  calculateMix,
  parseImportedPresetJson,
} from './doe';
import { generateParticleScene } from './particles';

describe('DOE/BRE core calculations', () => {
  it('computes target mean strength fm = fck + k * s', () => {
    const res = calcTargetMeanStrength(30, 1.64, 8);
    expect(res.marginMpa).toBeCloseTo(13.12, 6);
    expect(res.fmMpa).toBeCloseTo(43.12, 6);
  });

  it('uses weighted average free water when fine and coarse aggregate types differ', () => {
    // 20 mm, 30-60 mm slump: uncrushed = 180, crushed = 210 => (2/3)*180 + (1/3)*210 = 190
    const res = calcFreeWaterContent(20, '30-60', 'uncrushed', 'crushed');
    expect(res.wf).toBe(180);
    expect(res.wc).toBe(210);
    expect(res.freeWater).toBeCloseTo(190, 6);
  });

  it('computes identical free water when both aggregate types match', () => {
    const res = calcFreeWaterContent(40, '60-180', 'crushed', 'crushed');
    expect(res.freeWater).toBe(205);
  });

  it('normalises absolute volumes accurately to 1.000 m³', () => {
    const vol = calcVolumeBreakdown(380, 190, 640, 1180, 3.15, 1.0, 2.65, 2.70, 1.5);
    const sum = vol.cementFrac + vol.waterFrac + vol.fineAggFrac + vol.coarseAggFrac + vol.airFrac;
    expect(sum).toBeCloseTo(1.0, 10);
    expect(vol.rawTotalM3).toBeGreaterThan(0.9);
    expect(vol.rawTotalM3).toBeLessThan(1.1);
  });

  it('corrects batch water and aggregate weights for wet stockpile moisture (Baggio et al., 2023 example)', () => {
    const ssdWater = 190;
    const ssdFine = 650;
    const ssdCoarse = 1150;
    // FA: 5% moisture, 0.7% abs => +4.3% free water = +27.95 kg
    // CA: 3% moisture, 0.5% abs => +2.5% free water = +28.75 kg
    const corr = calcBatchingCorrection(ssdWater, ssdFine, ssdCoarse, 5.0, 0.7, 3.0, 0.5);
    expect(corr.fineFreeMoisturePct).toBeCloseTo(4.3, 6);
    expect(corr.coarseFreeMoisturePct).toBeCloseTo(2.5, 6);
    expect(corr.fineMoistureWaterKgM3).toBeCloseTo(27.95, 4);
    expect(corr.coarseMoistureWaterKgM3).toBeCloseTo(28.75, 4);
    expect(corr.batchFineKgM3).toBeCloseTo(677.95, 4);
    expect(corr.batchCoarseKgM3).toBeCloseTo(1178.75, 4);
    expect(corr.batchWaterKgM3).toBeCloseTo(190 - 56.7, 4);
  });

  it('increases added batch water for dry aggregates (moisture < absorption)', () => {
    const corr = calcBatchingCorrection(190, 650, 1150, 0.2, 1.0, 0.1, 0.6);
    expect(corr.fineFreeMoisturePct).toBeCloseTo(-0.8, 6);
    expect(corr.coarseFreeMoisturePct).toBeCloseTo(-0.5, 6);
    expect(corr.batchWaterKgM3).toBeGreaterThan(190);
    expect(corr.batchFineKgM3).toBeLessThan(650);
    expect(corr.batchCoarseKgM3).toBeLessThan(1150);
  });
});

describe('Presets & governing limits', () => {
  it('Preset 1 (C30 medium) produces balanced absolute-volume yield of 100%', () => {
    const preset = PRESETS.find((p) => p.id === 'c30_medium')!;
    const res = calculateMix(preset.input);
    expect(res.targetMeanStrengthMpa).toBeCloseTo(43.12, 2);
    expect(res.freeWaterKgM3).toBeCloseTo(190, 1);
    expect(res.volumes.rawTotalM3).toBeCloseTo(1.0, 4);
    expect(res.fineAggKgM3 + res.coarseAggKgM3).toBeCloseTo(res.totalAggregateKgM3, 4);
    expect(res.totalCo2KgM3).toBeGreaterThan(250);
  });

  it('Preset 2 (C50 low w/c) triggers high cement warning (> 450 / > 550 kg/m³)', () => {
    const preset = PRESETS.find((p) => p.id === 'c50_high_cement')!;
    const res = calculateMix(preset.input);
    expect(res.cementKgM3).toBeGreaterThan(450);
    const hasHighCementWarn = res.warnings.some(
      (w) => w.id === 'high-cement-450' || w.id === 'max-cement-550',
    );
    expect(hasHighCementWarn).toBe(true);
  });

  it('Preset 3 (Marine XS3) is governed by durability max w/c 0.45', () => {
    const preset = PRESETS.find((p) => p.id === 'marine_xs3')!;
    const res = calculateMix(preset.input);
    expect(res.governingFactor).toBe('durability');
    expect(res.durabilityMaxWc).toBe(0.45);
    expect(res.governingWcRatio).toBe(0.45);
    expect(res.warnings.some((w) => w.id === 'durability-governs')).toBe(true);
  });

  it('Preset 4 (Wet Stockpile) lowers added batch water relative to SSD free water', () => {
    const preset = PRESETS.find((p) => p.id === 'moisture_wet')!;
    const res = calculateMix(preset.input);
    expect(res.batching.batchWaterKgM3).toBeLessThan(res.freeWaterKgM3);
    expect(res.batching.batchFineKgM3).toBeGreaterThan(res.fineAggKgM3);
    expect(res.batching.batchCoarseKgM3).toBeGreaterThan(res.coarseAggKgM3);
  });

  it('clamps extreme out-of-range inputs and emits warning instead of throwing', () => {
    const base = PRESETS[0]!.input;
    const res = calculateMix({ ...base, fckMpa: 999, entrappedAirPct: -5, stdDevMpa: Number.NaN });
    expect(res.input.fckMpa).toBe(70);
    expect(res.input.entrappedAirPct).toBe(0);
    expect(res.clampedFields.length).toBeGreaterThanOrEqual(3);
  });

  it('particle scene generator is deterministic and scales with volume fractions', () => {
    const p1 = PRESETS[0]!.input;
    const rLowWc = calculateMix({ ...p1, exposureClass: 'CUSTOM', customMaxWc: 0.35 });
    const rHighWc = calculateMix({ ...p1, fckMpa: 20, exposureClass: 'NONE' });

    const sA = generateParticleScene(rLowWc.volumes, p1.maxAggSizeMm, p1.coarseAggType, 42);
    const sB = generateParticleScene(rLowWc.volumes, p1.maxAggSizeMm, p1.coarseAggType, 42);
    expect(sA.targetCounts).toEqual(sB.targetCounts);
    expect(sA.coarse[0]).toEqual(sB.coarse[0]);

    const sHigh = generateParticleScene(rHighWc.volumes, p1.maxAggSizeMm, p1.coarseAggType, 42);
    expect(sA.cementPasteOpacity).toBeGreaterThan(sHigh.cementPasteOpacity);
  });

  it('validates and clamps imported preset JSON safely', () => {
    const base = PRESETS[0]!.input;
    expect(parseImportedPresetJson('not-json', base).ok).toBe(false);
    expect(parseImportedPresetJson('[]', base).ok).toBe(false);
    expect(parseImportedPresetJson('x'.repeat(9000), base).ok).toBe(false);

    const parsed = parseImportedPresetJson(JSON.stringify({ fckMpa: 40, slumpMm: 999 }), base);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.input.fckMpa).toBe(40);
      expect(parsed.input.slumpMm).toBe(180);
    }
  });
});
