/**
 * doe.ts
 * Pure, deterministic, unit-testable DOE/BRE concrete mix design calculation engine.
 * Zero UI imports, zero side effects, no silent clamping of governing limits without warnings.
 */

import {
  CEMENT_LIMITS,
  EXPOSURE_CLASSES,
  EXPOSURE_CLASSES_META,
  FINE_PROP_COEFFICIENTS,
  FINE_PROP_MODEL_META,
  FREE_WATER_META,
  FREE_WATER_TABLE,
  INPUT_BOUNDS,
  MARGIN_DEFAULTS,
  MATERIAL_DENSITY_DEFAULTS,
  SLUMP_BANDS,
  STRENGTH_050_META,
  STRENGTH_AT_WC_050_TABLE,
  SUSTAINABILITY_DEFAULTS,
  WC_CURVE_MODEL,
  type AggregateType,
  type CementClass,
  type DensityMethod,
  type ExposureClassId,
  type MaxAggSizeMm,
  type MixInput,
  type SlumpBand,
  type SourceType,
  type TestAgeDays,
} from '../data/doeTables';

export type WarningSeverity = 'info' | 'warning' | 'error';

export interface MixWarning {
  id: string;
  severity: WarningSeverity;
  title: string;
  detail: string;
}

export interface AuditStep {
  stepNumber: number;
  title: string;
  formula: string;
  substitution: string;
  resultText: string;
  sourceRef: string;
  sourceType: SourceType;
  note?: string;
}

export interface VolumeBreakdown {
  cementM3: number;
  waterM3: number;
  fineAggM3: number;
  coarseAggM3: number;
  airM3: number;
  rawTotalM3: number;
  yieldCheckPct: number; // rawTotalM3 / 1.0 * 100
  normalizedFactor: number;
  // Normalized fractions summing exactly to 1.000
  cementFrac: number;
  waterFrac: number;
  fineAggFrac: number;
  coarseAggFrac: number;
  airFrac: number;
}

export interface BatchingCorrection {
  ssdFineKgM3: number;
  ssdCoarseKgM3: number;
  ssdWaterKgM3: number;
  fineFreeMoisturePct: number; // moisture - absorption (+ means wet, - means dry/absorbing)
  coarseFreeMoisturePct: number;
  fineMoistureWaterKgM3: number; // kg water carried into mix by FA (+ or -)
  coarseMoistureWaterKgM3: number;
  batchFineKgM3: number; // actual stockpile weight to weigh out
  batchCoarseKgM3: number;
  batchWaterKgM3: number; // adjusted added mixing water
  totalWaterAdjustmentKgM3: number;
}

export interface SensitivityPoint {
  wc: number;
  strengthMpa: number;
  cementKgM3: number;
  co2KgM3: number;
  costHkdM3: number;
}

export interface TrialMixCheck {
  estimatedWetDensityKgM3: number;
  actualWetDensityKgM3?: number;
  densityDiffKgM3?: number;
  yieldM3PerNominalBatch?: number;
  relativeYield?: number;
  batchTotalMassKgM3: number;
  note: string;
}

export interface MixResult {
  input: MixInput; // Clamped, safe input actually used
  clampedFields: string[];
  // Stage 1 — Strength & w/c
  marginMpa: number;
  targetMeanStrengthMpa: number;
  strengthAtWc050Mpa: number;
  strengthWcRatio: number;
  strengthWcClamped: boolean;
  durabilityMaxWc: number;
  governingWcRatio: number;
  governingFactor: 'strength' | 'durability';
  // Stage 2 — Free water & workability
  slumpBand: SlumpBand;
  freeWaterFineKgM3: number;
  freeWaterCoarseKgM3: number;
  freeWaterKgM3: number;
  // Stage 3 — Cement
  cementFromWcKgM3: number;
  durabilityMinCementKgM3: number;
  cementKgM3: number;
  cementGovernedByMin: boolean;
  effectiveWcAfterMinCement: number;
  // Stage 4 — Total aggregate & wet density
  densityMethodUsed: DensityMethod;
  combinedAggSg: number;
  wetDensityEstimateKgM3: number;
  totalAggregateKgM3: number;
  // Stage 5 — Fine / coarse split
  fineAggPctEstimated: number;
  fineAggPctUsed: number;
  fineAggKgM3: number;
  coarseAggKgM3: number;
  // Mix ratios (by mass, cement = 1)
  ratioFineToCement: number;
  ratioCoarseToCement: number;
  ratioWaterToCement: number;
  // Volumes & yield
  volumes: VolumeBreakdown;
  // Batching moisture correction
  batching: BatchingCorrection;
  // Sustainability & cost
  co2CementKgM3: number;
  co2FineKgM3: number;
  co2CoarseKgM3: number;
  co2WaterKgM3: number;
  totalCo2KgM3: number;
  costCementHkdM3: number;
  costFineHkdM3: number;
  costCoarseHkdM3: number;
  costWaterHkdM3: number;
  totalCostHkdM3: number;
  // Trial mix check
  trialCheck: TrialMixCheck;
  // Diagnostics
  estimatedStrengthAtGoverningWcMpa: number;
  warnings: MixWarning[];
  auditTrail: AuditStep[];
  sensitivityCurve: SensitivityPoint[];
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function round(val: number, decimals = 2): number {
  const f = 10 ** decimals;
  return Math.round((val + Number.EPSILON) * f) / f;
}

export function getSlumpBand(slumpMm: number): SlumpBand {
  const s = clamp(slumpMm, 0, 180);
  if (s <= 10) return SLUMP_BANDS[0]!;
  if (s <= 30) return SLUMP_BANDS[1]!;
  if (s <= 60) return SLUMP_BANDS[2]!;
  return SLUMP_BANDS[3]!;
}

/**
 * Clamp and validate all numeric fields of MixInput.
 */
export function sanitizeMixInput(raw: MixInput): { input: MixInput; clampedFields: string[] } {
  const clampedFields: string[] = [];

  const check = (key: keyof MixInput, value: number, min: number, max: number): number => {
    const c = clamp(value, min, max);
    if (c !== value || !Number.isFinite(value)) {
      clampedFields.push(String(key));
    }
    return c;
  };

  const validAggSizes: MaxAggSizeMm[] = [10, 20, 40];
  const validAggTypes: AggregateType[] = ['uncrushed', 'crushed'];
  const validCementClasses: CementClass[] = ['42.5', '52.5'];
  const validAges: TestAgeDays[] = [3, 7, 28, 91];
  const validExposures: ExposureClassId[] = EXPOSURE_CLASSES.map((e) => e.id);

  const input: MixInput = {
    presetId: raw.presetId,
    fckMpa: check('fckMpa', raw.fckMpa, INPUT_BOUNDS.fckMpa.min, INPUT_BOUNDS.fckMpa.max),
    stdDevMpa: check('stdDevMpa', raw.stdDevMpa, INPUT_BOUNDS.stdDevMpa.min, INPUT_BOUNDS.stdDevMpa.max),
    kFactor: check('kFactor', raw.kFactor, INPUT_BOUNDS.kFactor.min, INPUT_BOUNDS.kFactor.max),
    cementClass: validCementClasses.includes(raw.cementClass) ? raw.cementClass : '42.5',
    testAgeDays: validAges.includes(raw.testAgeDays) ? raw.testAgeDays : 28,
    maxAggSizeMm: validAggSizes.includes(raw.maxAggSizeMm) ? raw.maxAggSizeMm : 20,
    coarseAggType: validAggTypes.includes(raw.coarseAggType) ? raw.coarseAggType : 'crushed',
    fineAggType: validAggTypes.includes(raw.fineAggType) ? raw.fineAggType : 'uncrushed',
    slumpMm: check('slumpMm', raw.slumpMm, INPUT_BOUNDS.slumpMm.min, INPUT_BOUNDS.slumpMm.max),
    exposureClass: validExposures.includes(raw.exposureClass) ? raw.exposureClass : 'XC4',
    customMaxWc: check('customMaxWc', raw.customMaxWc, INPUT_BOUNDS.customMaxWc.min, INPUT_BOUNDS.customMaxWc.max),
    customMinCementKgM3: check(
      'customMinCementKgM3',
      raw.customMinCementKgM3,
      INPUT_BOUNDS.customMinCement.min,
      INPUT_BOUNDS.customMinCement.max,
    ),
    passing600Pct: check('passing600Pct', raw.passing600Pct, INPUT_BOUNDS.passing600Pct.min, INPUT_BOUNDS.passing600Pct.max),
    useFineOverride: Boolean(raw.useFineOverride),
    fineAggPctOverride: check(
      'fineAggPctOverride',
      raw.fineAggPctOverride,
      INPUT_BOUNDS.fineAggPctOverride.min,
      INPUT_BOUNDS.fineAggPctOverride.max,
    ),
    densityMethod: raw.densityMethod === 'bre_wet_density' ? 'bre_wet_density' : 'absolute_volume',
    cementSg: check('cementSg', raw.cementSg, INPUT_BOUNDS.sg.min, INPUT_BOUNDS.sg.max),
    waterSg: check('waterSg', raw.waterSg, INPUT_BOUNDS.sg.min, INPUT_BOUNDS.sg.max),
    fineAggSg: check('fineAggSg', raw.fineAggSg, INPUT_BOUNDS.sg.min, INPUT_BOUNDS.sg.max),
    coarseAggSg: check('coarseAggSg', raw.coarseAggSg, INPUT_BOUNDS.sg.min, INPUT_BOUNDS.sg.max),
    entrappedAirPct: check(
      'entrappedAirPct',
      raw.entrappedAirPct,
      INPUT_BOUNDS.entrappedAirPct.min,
      INPUT_BOUNDS.entrappedAirPct.max,
    ),
    fineMoisturePct: check('fineMoisturePct', raw.fineMoisturePct, INPUT_BOUNDS.moisturePct.min, INPUT_BOUNDS.moisturePct.max),
    fineAbsorptionPct: check(
      'fineAbsorptionPct',
      raw.fineAbsorptionPct,
      INPUT_BOUNDS.absorptionPct.min,
      INPUT_BOUNDS.absorptionPct.max,
    ),
    coarseMoisturePct: check(
      'coarseMoisturePct',
      raw.coarseMoisturePct,
      INPUT_BOUNDS.moisturePct.min,
      INPUT_BOUNDS.moisturePct.max,
    ),
    coarseAbsorptionPct: check(
      'coarseAbsorptionPct',
      raw.coarseAbsorptionPct,
      INPUT_BOUNDS.absorptionPct.min,
      INPUT_BOUNDS.absorptionPct.max,
    ),
    co2Cement: check('co2Cement', raw.co2Cement, INPUT_BOUNDS.co2Factor.min, INPUT_BOUNDS.co2Factor.max),
    co2FineAgg: check('co2FineAgg', raw.co2FineAgg, INPUT_BOUNDS.co2Factor.min, INPUT_BOUNDS.co2Factor.max),
    co2CoarseAgg: check('co2CoarseAgg', raw.co2CoarseAgg, INPUT_BOUNDS.co2Factor.min, INPUT_BOUNDS.co2Factor.max),
    co2Water: check('co2Water', raw.co2Water, INPUT_BOUNDS.co2Factor.min, INPUT_BOUNDS.co2Factor.max),
    costCement: check('costCement', raw.costCement, INPUT_BOUNDS.costFactor.min, INPUT_BOUNDS.costFactor.max),
    costFineAgg: check('costFineAgg', raw.costFineAgg, INPUT_BOUNDS.costFactor.min, INPUT_BOUNDS.costFactor.max),
    costCoarseAgg: check('costCoarseAgg', raw.costCoarseAgg, INPUT_BOUNDS.costFactor.min, INPUT_BOUNDS.costFactor.max),
    costWater: check('costWater', raw.costWater, INPUT_BOUNDS.costFactor.min, INPUT_BOUNDS.costFactor.max),
    trialActualWetDensityKgM3:
      raw.trialActualWetDensityKgM3 !== undefined && Number.isFinite(raw.trialActualWetDensityKgM3)
        ? clamp(raw.trialActualWetDensityKgM3, 1800, 2900)
        : undefined,
    seed: Number.isFinite(raw.seed) ? Math.abs(Math.floor(raw.seed)) : 20260401,
  };

  return { input, clampedFields };
}

/**
 * Target mean strength: fm = fck + k * s
 */
export function calcTargetMeanStrength(fckMpa: number, kFactor: number, stdDevMpa: number): {
  marginMpa: number;
  fmMpa: number;
} {
  const marginMpa = kFactor * stdDevMpa;
  return { marginMpa, fmMpa: fckMpa + marginMpa };
}

/**
 * Abrams-law strength surrogate anchored at BRE BR 331 Table 2 (w/c = 0.50).
 */
export function estimateStrengthFromWc(wc: number, strengthAt050Mpa: number): number {
  const safeWc = clamp(wc, WC_CURVE_MODEL.minWcClamp, WC_CURVE_MODEL.maxWcClamp);
  return strengthAt050Mpa * WC_CURVE_MODEL.abramsBaseB ** (0.5 - safeWc);
}

/**
 * Inverse Abrams-law curve to get required free w/c ratio for target mean strength fm.
 */
export function calcRequiredWcForStrength(
  targetFmMpa: number,
  strengthAt050Mpa: number,
): { wcRaw: number; wcClamped: number; wasClamped: boolean } {
  const safeFm = Math.max(targetFmMpa, 1);
  const wcRaw = 0.5 - Math.log(safeFm / strengthAt050Mpa) / Math.log(WC_CURVE_MODEL.abramsBaseB);
  const wcClamped = clamp(wcRaw, WC_CURVE_MODEL.minWcClamp, WC_CURVE_MODEL.maxWcClamp);
  return { wcRaw, wcClamped, wasClamped: wcRaw !== wcClamped };
}

/**
 * BRE BR 331 Table 3 free-water content.
 * If fine & coarse aggregate types differ: W = (2/3) * Wf + (1/3) * Wc.
 */
export function calcFreeWaterContent(
  maxAggSizeMm: MaxAggSizeMm,
  slumpBandId: SlumpBand['id'],
  fineAggType: AggregateType,
  coarseAggType: AggregateType,
): { wf: number; wc: number; freeWater: number } {
  const wf = FREE_WATER_TABLE[maxAggSizeMm][fineAggType][slumpBandId];
  const wc = FREE_WATER_TABLE[maxAggSizeMm][coarseAggType][slumpBandId];
  const freeWater = fineAggType === coarseAggType ? wc : (2 / 3) * wf + (1 / 3) * wc;
  return { wf, wc, freeWater };
}

/**
 * Parametric surrogate approximating BRE BR 331 Fig. 6 fine aggregate proportion (%).
 */
export function estimateFineAggregatePct(
  maxAggSizeMm: MaxAggSizeMm,
  slumpBandId: SlumpBand['id'],
  wcRatio: number,
  passing600Pct: number,
): number {
  const base = FINE_PROP_COEFFICIENTS.baseByAggSize[maxAggSizeMm];
  const slumpAdj = FINE_PROP_COEFFICIENTS.slumpAdjustment[slumpBandId];
  const wcAdj = (wcRatio - FINE_PROP_COEFFICIENTS.referenceWc) * FINE_PROP_COEFFICIENTS.wcSlopePerUnit;
  const gradingAdj =
    (passing600Pct - FINE_PROP_COEFFICIENTS.referencePassing600) * FINE_PROP_COEFFICIENTS.passing600SlopePerPct;
  return clamp(base + slumpAdj + wcAdj + gradingAdj, FINE_PROP_COEFFICIENTS.minPct, FINE_PROP_COEFFICIENTS.maxPct);
}

/**
 * Moisture and absorption batching correction (SSD -> actual stockpile weights).
 * Formula:
 *   free_moisture = (moisture% - absorption%) / 100
 *   batch_agg = ssd_agg * (1 + free_moisture)
 *   water_from_agg = ssd_agg * free_moisture
 *   batch_water = ssd_water - water_from_fine - water_from_coarse
 */
export function calcBatchingCorrection(
  ssdWaterKgM3: number,
  ssdFineKgM3: number,
  ssdCoarseKgM3: number,
  fineMoisturePct: number,
  fineAbsorptionPct: number,
  coarseMoisturePct: number,
  coarseAbsorptionPct: number,
): BatchingCorrection {
  const fineFreeMoisturePct = fineMoisturePct - fineAbsorptionPct;
  const coarseFreeMoisturePct = coarseMoisturePct - coarseAbsorptionPct;

  const fineMoistureWaterKgM3 = ssdFineKgM3 * (fineFreeMoisturePct / 100);
  const coarseMoistureWaterKgM3 = ssdCoarseKgM3 * (coarseFreeMoisturePct / 100);
  const totalWaterAdjustmentKgM3 = fineMoistureWaterKgM3 + coarseMoistureWaterKgM3;

  const batchFineKgM3 = ssdFineKgM3 + fineMoistureWaterKgM3;
  const batchCoarseKgM3 = ssdCoarseKgM3 + coarseMoistureWaterKgM3;
  const batchWaterKgM3 = ssdWaterKgM3 - totalWaterAdjustmentKgM3;

  return {
    ssdFineKgM3,
    ssdCoarseKgM3,
    ssdWaterKgM3,
    fineFreeMoisturePct,
    coarseFreeMoisturePct,
    fineMoistureWaterKgM3,
    coarseMoistureWaterKgM3,
    batchFineKgM3,
    batchCoarseKgM3,
    batchWaterKgM3,
    totalWaterAdjustmentKgM3,
  };
}

/**
 * Compute absolute volumes & normalized volume fractions summing to 1.000 m³.
 */
export function calcVolumeBreakdown(
  cementKgM3: number,
  waterKgM3: number,
  fineAggKgM3: number,
  coarseAggKgM3: number,
  cementSg: number,
  waterSg: number,
  fineAggSg: number,
  coarseAggSg: number,
  entrappedAirPct: number,
): VolumeBreakdown {
  const cementM3 = cementKgM3 / (cementSg * 1000);
  const waterM3 = waterKgM3 / (waterSg * 1000);
  const fineAggM3 = fineAggKgM3 / (fineAggSg * 1000);
  const coarseAggM3 = coarseAggKgM3 / (coarseAggSg * 1000);
  const airM3 = entrappedAirPct / 100;

  const rawTotalM3 = cementM3 + waterM3 + fineAggM3 + coarseAggM3 + airM3;
  const yieldCheckPct = rawTotalM3 * 100;
  const normalizedFactor = rawTotalM3 > 0 ? 1 / rawTotalM3 : 1;

  return {
    cementM3,
    waterM3,
    fineAggM3,
    coarseAggM3,
    airM3,
    rawTotalM3,
    yieldCheckPct,
    normalizedFactor,
    cementFrac: cementM3 * normalizedFactor,
    waterFrac: waterM3 * normalizedFactor,
    fineAggFrac: fineAggM3 * normalizedFactor,
    coarseAggFrac: coarseAggM3 * normalizedFactor,
    airFrac: airM3 * normalizedFactor,
  };
}

/**
 * Main pure DOE/BRE mix design calculation function.
 */
export function calculateMix(rawInput: MixInput): MixResult {
  const { input, clampedFields } = sanitizeMixInput(rawInput);
  const warnings: MixWarning[] = [];
  const auditTrail: AuditStep[] = [];

  if (clampedFields.length > 0) {
    warnings.push({
      id: 'inputs-clamped',
      severity: 'info',
      title: 'Out-of-range inputs clamped',
      detail: `Adjusted to safe numerical bounds: ${clampedFields.join(', ')}.`,
    });
  }

  // ---- Stage 1: Target mean strength & required w/c ratio ----
  const { marginMpa, fmMpa: targetMeanStrengthMpa } = calcTargetMeanStrength(
    input.fckMpa,
    input.kFactor,
    input.stdDevMpa,
  );
  const strengthAtWc050Mpa =
    STRENGTH_AT_WC_050_TABLE[input.cementClass][input.coarseAggType][input.testAgeDays];
  const reqWc = calcRequiredWcForStrength(targetMeanStrengthMpa, strengthAtWc050Mpa);

  const exposureSpec = EXPOSURE_CLASSES.find((e) => e.id === input.exposureClass) ?? EXPOSURE_CLASSES[0]!;
  const durabilityMaxWc = input.exposureClass === 'CUSTOM' ? input.customMaxWc : exposureSpec.maxWc;
  const durabilityMinCementKgM3 =
    input.exposureClass === 'CUSTOM' ? input.customMinCementKgM3 : exposureSpec.minCementKgM3;

  const governingFactor: 'strength' | 'durability' =
    durabilityMaxWc < reqWc.wcClamped ? 'durability' : 'strength';
  const governingWcRatio = Math.min(reqWc.wcClamped, durabilityMaxWc);

  if (reqWc.wasClamped) {
    warnings.push({
      id: 'wc-clamped',
      severity: 'warning',
      title: 'Strength w/c hit model curve bound',
      detail: `Raw Abrams-law w/c (${reqWc.wcRaw.toFixed(3)}) lies outside [${WC_CURVE_MODEL.minWcClamp}, ${WC_CURVE_MODEL.maxWcClamp}]. Verify with trial mixes / supplementary cementitious materials or superplasticiser.`,
    });
  }

  if (input.stdDevMpa < MARGIN_DEFAULTS.minStdDevWithDataMpa && input.fckMpa >= 20) {
    warnings.push({
      id: 'low-stddev',
      severity: 'warning',
      title: 'Low standard deviation assumption',
      detail: `s = ${input.stdDevMpa.toFixed(1)} MPa is below BRE BR 331 Fig. 3 minimum (4.0 MPa for fck ≥ 20 MPa with ≥ 20 site results).`,
    });
  }

  if (governingFactor === 'durability') {
    warnings.push({
      id: 'durability-governs',
      severity: 'info',
      title: 'Durability governs free w/c ratio',
      detail: `${exposureSpec.label} limits max w/c to ${durabilityMaxWc.toFixed(2)}, stricter than strength-required w/c ${reqWc.wcClamped.toFixed(3)}.`,
    });
  }

  auditTrail.push({
    stepNumber: 1,
    title: 'Target Mean Strength (Margin)',
    formula: 'f_m = f_ck + k × s',
    substitution: `${input.fckMpa.toFixed(1)} + ${input.kFactor.toFixed(2)} × ${input.stdDevMpa.toFixed(1)}`,
    resultText: `${round(targetMeanStrengthMpa, 2)} MPa (margin = ${round(marginMpa, 2)} MPa)`,
    sourceRef: MARGIN_DEFAULTS.meta.shortRef,
    sourceType: MARGIN_DEFAULTS.meta.sourceType,
    note: 'With small sample sizes, Aguru (2026) notes Student-t defect rates rise above 5% (6.67% at n=10, 5.49% at n=30).',
  });

  auditTrail.push({
    stepNumber: 2,
    title: 'Free w/c Ratio (Strength vs Durability)',
    formula: 'w/c_req = 0.50 − ln(f_m / f_0.50) / ln(B);  w/c = min(w/c_req, w/c_max)',
    substitution: `f_0.50 = ${strengthAtWc050Mpa} MPa (Class ${input.cementClass}, ${input.coarseAggType}, ${input.testAgeDays}d), B = ${WC_CURVE_MODEL.abramsBaseB} → min(${reqWc.wcClamped.toFixed(3)}, ${durabilityMaxWc.toFixed(2)})`,
    resultText: `${round(governingWcRatio, 3)} (${governingFactor === 'durability' ? 'durability governed' : 'strength governed'})`,
    sourceRef: `${STRENGTH_050_META.shortRef}; ${WC_CURVE_MODEL.meta.shortRef}; ${EXPOSURE_CLASSES_META.shortRef}`,
    sourceType: WC_CURVE_MODEL.meta.sourceType,
    note: WC_CURVE_MODEL.meta.todoNote,
  });

  // ---- Stage 2: Free-water content ----
  const slumpBand = getSlumpBand(input.slumpMm);
  const { wf: freeWaterFineKgM3, wc: freeWaterCoarseKgM3, freeWater: freeWaterKgM3 } = calcFreeWaterContent(
    input.maxAggSizeMm,
    slumpBand.id,
    input.fineAggType,
    input.coarseAggType,
  );

  auditTrail.push({
    stepNumber: 3,
    title: 'Free-Water Content (W)',
    formula:
      input.fineAggType === input.coarseAggType
        ? 'W = Table 3 lookup'
        : 'W = (2/3) × W_f + (1/3) × W_c',
    substitution:
      input.fineAggType === input.coarseAggType
        ? `${input.maxAggSizeMm} mm ${input.coarseAggType}, slump ${slumpBand.id} mm`
        : `(2/3) × ${freeWaterFineKgM3} (${input.fineAggType}) + (1/3) × ${freeWaterCoarseKgM3} (${input.coarseAggType})`,
    resultText: `${round(freeWaterKgM3, 1)} kg/m³`,
    sourceRef: FREE_WATER_META.shortRef,
    sourceType: FREE_WATER_META.sourceType,
    note: `Target slump ${input.slumpMm} mm (${slumpBand.label}, ${slumpBand.vebeLabel}).`,
  });

  // ---- Stage 3: Cement content ----
  const cementFromWcKgM3 = freeWaterKgM3 / governingWcRatio;
  const cementGovernedByMin = cementFromWcKgM3 < durabilityMinCementKgM3;
  const cementKgM3 = Math.max(cementFromWcKgM3, durabilityMinCementKgM3);
  const effectiveWcAfterMinCement = freeWaterKgM3 / cementKgM3;

  if (cementGovernedByMin) {
    warnings.push({
      id: 'min-cement-governs',
      severity: 'info',
      title: 'Minimum cement content governs',
      detail: `Calculated cement (${round(cementFromWcKgM3, 1)} kg/m³) is below ${exposureSpec.label} minimum (${durabilityMinCementKgM3} kg/m³). Cement raised to ${durabilityMinCementKgM3} kg/m³, lowering effective w/c to ${effectiveWcAfterMinCement.toFixed(3)}.`,
    });
  }

  if (cementKgM3 < CEMENT_LIMITS.absoluteMinKgM3) {
    warnings.push({
      id: 'abs-min-cement',
      severity: 'warning',
      title: 'Below typical structural minimum cement',
      detail: `${round(cementKgM3, 1)} kg/m³ is below HK BD CoP §4.2 general minimum of ${CEMENT_LIMITS.absoluteMinKgM3} kg/m³.`,
    });
  }

  if (cementKgM3 > CEMENT_LIMITS.maxTotalCementitiousKgM3) {
    warnings.push({
      id: 'max-cement-550',
      severity: 'error',
      title: 'Exceeds 550 kg/m³ maximum cementitious limit',
      detail: `${round(cementKgM3, 1)} kg/m³ exceeds HK BD CoP §4.2 cap (${CEMENT_LIMITS.maxTotalCementitiousKgM3} kg/m³ for fcu ≤ 60 MPa). High thermal cracking & drying shrinkage risk — consider superplasticiser or larger aggregate.`,
    });
  } else if (cementKgM3 > CEMENT_LIMITS.normalMaxPureCementKgM3) {
    warnings.push({
      id: 'high-cement-450',
      severity: 'warning',
      title: 'High pure cement content (> 450 kg/m³)',
      detail: `${round(cementKgM3, 1)} kg/m³ exceeds HK BD CoP §4.2 normal pure cement cap (450 kg/m³). Check thermal/shrinkage controls or consider PFA/GGBS replacement.`,
    });
  }

  auditTrail.push({
    stepNumber: 4,
    title: 'Cement Content (C)',
    formula: 'C = max(W / (w/c), C_min)',
    substitution: `max(${round(freeWaterKgM3, 1)} / ${governingWcRatio.toFixed(3)}, ${durabilityMinCementKgM3})`,
    resultText: `${round(cementKgM3, 1)} kg/m³${cementGovernedByMin ? ` (effective w/c = ${effectiveWcAfterMinCement.toFixed(3)})` : ''}`,
    sourceRef: `${CEMENT_LIMITS.meta.shortRef}; ${EXPOSURE_CLASSES_META.shortRef}`,
    sourceType: CEMENT_LIMITS.meta.sourceType,
    note: `Limits checked: abs min ${CEMENT_LIMITS.absoluteMinKgM3}, normal pure max ${CEMENT_LIMITS.normalMaxPureCementKgM3}, max total ${CEMENT_LIMITS.maxTotalCementitiousKgM3} kg/m³.`,
  });

  // ---- Stage 4 & 5: Fine proportion, Wet Density / Absolute Volume & Aggregate Split ----
  const fineAggPctEstimated = estimateFineAggregatePct(
    input.maxAggSizeMm,
    slumpBand.id,
    effectiveWcAfterMinCement,
    input.passing600Pct,
  );
  const fineAggPctUsed = input.useFineOverride ? input.fineAggPctOverride : fineAggPctEstimated;
  const fineFracOfAgg = fineAggPctUsed / 100;

  // Weighted harmonic mean SG of combined aggregate (exact volume relation)
  const combinedAggSg =
    1 / (fineFracOfAgg / input.fineAggSg + (1 - fineFracOfAgg) / input.coarseAggSg);

  let totalAggregateKgM3: number;
  let wetDensityEstimateKgM3: number;

  if (input.densityMethod === 'absolute_volume') {
    const volCement = cementKgM3 / (input.cementSg * 1000);
    const volWater = freeWaterKgM3 / (input.waterSg * 1000);
    const volAir = input.entrappedAirPct / 100;
    const remainingAggVol = Math.max(0.05, 1 - volCement - volWater - volAir);
    if (1 - volCement - volWater - volAir < 0.35) {
      warnings.push({
        id: 'extreme-paste-vol',
        severity: 'error',
        title: 'Abnormally low aggregate volume',
        detail: `Paste + air leaves only ${(remainingAggVol * 100).toFixed(1)}% volume for aggregates. Mix is likely impractical without admixtures.`,
      });
    }
    totalAggregateKgM3 = remainingAggVol * combinedAggSg * 1000;
    wetDensityEstimateKgM3 = cementKgM3 + freeWaterKgM3 + totalAggregateKgM3;
  } else {
    // Simplified linear wet-density estimate approximating BRE BR 331 Fig. 5 trend
    // (decreases linearly as free water replaces denser aggregate)
    const waterVol = freeWaterKgM3 / (input.waterSg * 1000);
    const typicalAirVol = input.entrappedAirPct / 100;
    // Approximate combined SSD density from water content & aggregate SG (exact paste volume assumption)
    const estCementVol = cementKgM3 / (input.cementSg * 1000);
    const solidVol = 1 - typicalAirVol;
    wetDensityEstimateKgM3 =
      cementKgM3 +
      freeWaterKgM3 +
      Math.max(0.05, solidVol - waterVol - estCementVol) * combinedAggSg * 1000;
    totalAggregateKgM3 = wetDensityEstimateKgM3 - cementKgM3 - freeWaterKgM3;
  }

  const fineAggKgM3 = totalAggregateKgM3 * fineFracOfAgg;
  const coarseAggKgM3 = totalAggregateKgM3 - fineAggKgM3;

  if (wetDensityEstimateKgM3 < 2200 || wetDensityEstimateKgM3 > 2600) {
    warnings.push({
      id: 'density-range',
      severity: 'warning',
      title: 'Wet density outside typical normal concrete range',
      detail: `Calculated ${round(wetDensityEstimateKgM3, 0)} kg/m³. Normal concrete is typically 2300–2500 kg/m³ (Kilani et al., 2026: 2310–2434 kg/m³).`,
    });
  }

  auditTrail.push({
    stepNumber: 5,
    title: 'Total Aggregate & Wet Density',
    formula:
      input.densityMethod === 'absolute_volume'
        ? 'V_agg = 1 − C/(SG_c·1000) − W/(SG_w·1000) − air;  A = V_agg × SG_agg × 1000'
        : 'D = est. wet density (Fig. 5 surrogate);  A = D − C − W',
    substitution: `SG_comb = ${combinedAggSg.toFixed(3)}, air = ${input.entrappedAirPct.toFixed(1)}%, D = ${round(wetDensityEstimateKgM3, 1)} kg/m³`,
    resultText: `A = ${round(totalAggregateKgM3, 1)} kg/m³`,
    sourceRef: MATERIAL_DENSITY_DEFAULTS.meta.shortRef,
    sourceType: MATERIAL_DENSITY_DEFAULTS.meta.sourceType,
    note: `Method: ${input.densityMethod === 'absolute_volume' ? 'Absolute volume (exact SG balance)' : 'BRE wet density approximation'}.`,
  });

  auditTrail.push({
    stepNumber: 6,
    title: 'Fine / Coarse Aggregate Split',
    formula: 'FA = A × (p / 100);  CA = A − FA',
    substitution: `${round(totalAggregateKgM3, 1)} × (${round(fineAggPctUsed, 1)}%${input.useFineOverride ? ' manual' : ` surrogate, ${input.passing600Pct}% < 600 µm`})`,
    resultText: `FA = ${round(fineAggKgM3, 1)} kg/m³, CA = ${round(coarseAggKgM3, 1)} kg/m³`,
    sourceRef: FINE_PROP_MODEL_META.shortRef,
    sourceType: input.useFineOverride ? 'user_assumption' : FINE_PROP_MODEL_META.sourceType,
    note: input.useFineOverride
      ? 'Manual user override active.'
      : FINE_PROP_MODEL_META.todoNote,
  });

  // ---- Volumes & Yield Check ----
  const volumes = calcVolumeBreakdown(
    cementKgM3,
    freeWaterKgM3,
    fineAggKgM3,
    coarseAggKgM3,
    input.cementSg,
    input.waterSg,
    input.fineAggSg,
    input.coarseAggSg,
    input.entrappedAirPct,
  );

  // ---- Moisture & Absorption Batching Correction ----
  const batching = calcBatchingCorrection(
    freeWaterKgM3,
    fineAggKgM3,
    coarseAggKgM3,
    input.fineMoisturePct,
    input.fineAbsorptionPct,
    input.coarseMoisturePct,
    input.coarseAbsorptionPct,
  );

  if (batching.batchWaterKgM3 < 0) {
    warnings.push({
      id: 'negative-batch-water',
      severity: 'error',
      title: 'Negative added batch water',
      detail: `Aggregate free moisture (${round(batching.totalWaterAdjustmentKgM3, 1)} kg/m³) exceeds target free water (${round(freeWaterKgM3, 1)} kg/m³). Dry aggregates or re-measure moisture.`,
    });
  } else if (Math.abs(batching.totalWaterAdjustmentKgM3) >= 15) {
    warnings.push({
      id: 'large-moisture-corr',
      severity: 'info',
      title: 'Significant moisture correction applied',
      detail: `Batch water adjusted by ${batching.totalWaterAdjustmentKgM3 >= 0 ? '−' : '+'}${round(Math.abs(batching.totalWaterAdjustmentKgM3), 1)} kg/m³ to keep free w/c constant.`,
    });
  }

  auditTrail.push({
    stepNumber: 7,
    title: 'Moisture & Absorption Batching Correction',
    formula: 'Agg_batch = Agg_SSD × (1 + (m − abs)/100);  W_batch = W_free − ΔW_FA − ΔW_CA',
    substitution: `FA (${input.fineMoisturePct}% − ${input.fineAbsorptionPct}% = ${round(batching.fineFreeMoisturePct, 2)}%), CA (${input.coarseMoisturePct}% − ${input.coarseAbsorptionPct}% = ${round(batching.coarseFreeMoisturePct, 2)}%)`,
    resultText: `W_batch = ${round(batching.batchWaterKgM3, 1)} kg/m³, FA_batch = ${round(batching.batchFineKgM3, 1)}, CA_batch = ${round(batching.batchCoarseKgM3, 1)}`,
    sourceRef: 'Ahmad & Alghamdi (2014); Baggio et al. (2023) worked example',
    sourceType: 'paper_estimate',
    note: 'Preserves effective free water/cement ratio when batching damp or dry stockpile aggregates.',
  });

  // ---- Mix ratio by mass ----
  const ratioFineToCement = fineAggKgM3 / cementKgM3;
  const ratioCoarseToCement = coarseAggKgM3 / cementKgM3;
  const ratioWaterToCement = freeWaterKgM3 / cementKgM3;

  // ---- Embodied CO2 & Cost ----
  const co2CementKgM3 = cementKgM3 * input.co2Cement;
  const co2FineKgM3 = fineAggKgM3 * input.co2FineAgg;
  const co2CoarseKgM3 = coarseAggKgM3 * input.co2CoarseAgg;
  const co2WaterKgM3 = freeWaterKgM3 * input.co2Water;
  const totalCo2KgM3 = co2CementKgM3 + co2FineKgM3 + co2CoarseKgM3 + co2WaterKgM3;

  const costCementHkdM3 = cementKgM3 * input.costCement;
  const costFineHkdM3 = fineAggKgM3 * input.costFineAgg;
  const costCoarseHkdM3 = coarseAggKgM3 * input.costCoarseAgg;
  const costWaterHkdM3 = freeWaterKgM3 * input.costWater;
  const totalCostHkdM3 = costCementHkdM3 + costFineHkdM3 + costCoarseHkdM3 + costWaterHkdM3;

  auditTrail.push({
    stepNumber: 8,
    title: 'Volume Yield, Embodied CO₂ & Cost Check',
    formula: 'ΣV = V_c + V_w + V_fa + V_ca + V_air = 1.000 m³;  CO₂ = Σ(m_i × EF_i)',
    substitution: `ΣV = ${volumes.rawTotalM3.toFixed(4)} m³ (${volumes.yieldCheckPct.toFixed(2)}%); Cement share of CO₂ = ${totalCo2KgM3 > 0 ? round((co2CementKgM3 / totalCo2KgM3) * 100, 1) : 0}%`,
    resultText: `${round(totalCo2KgM3, 1)} kgCO₂e/m³ | HKD ${round(totalCostHkdM3, 0)}/m³`,
    sourceRef: `${SUSTAINABILITY_DEFAULTS.co2Meta.shortRef}; ${SUSTAINABILITY_DEFAULTS.costMeta.shortRef}`,
    sourceType: 'paper_estimate',
    note: 'Cost factors are illustrative user-editable HKD placeholders; CO₂ factors are UK/EU ICE midpoints.',
  });

  // ---- Trial mix yield check ----
  const batchTotalMassKgM3 = cementKgM3 + batching.batchWaterKgM3 + batching.batchFineKgM3 + batching.batchCoarseKgM3;
  const actualD = input.trialActualWetDensityKgM3;
  const trialCheck: TrialMixCheck = {
    estimatedWetDensityKgM3: wetDensityEstimateKgM3,
    batchTotalMassKgM3,
    actualWetDensityKgM3: actualD,
    densityDiffKgM3: actualD !== undefined ? actualD - wetDensityEstimateKgM3 : undefined,
    yieldM3PerNominalBatch: actualD !== undefined && actualD > 0 ? wetDensityEstimateKgM3 / actualD : undefined,
    relativeYield: actualD !== undefined && actualD > 0 ? wetDensityEstimateKgM3 / actualD : undefined,
    note:
      actualD === undefined
        ? 'Enter measured fresh density from a trial batch (HK CS1 / BS EN 12350-6) to verify real yield.'
        : 'Relative yield = D_design / D_measured. Values outside 0.98–1.02 require aggregate/air adjustment.',
  };

  if (trialCheck.relativeYield !== undefined && (trialCheck.relativeYield < 0.98 || trialCheck.relativeYield > 1.02)) {
    warnings.push({
      id: 'yield-drift',
      severity: 'warning',
      title: 'Trial batch yield outside ±2%',
      detail: `Relative yield is ${trialCheck.relativeYield.toFixed(3)}. Adjust batch weights or verify entrapped air / aggregate SG.`,
    });
  }

  // ---- Sensitivity curve across w/c = 0.28..0.80 ----
  const sensitivityCurve: SensitivityPoint[] = [];
  for (let i = 0; i <= 26; i++) {
    const wc = round(0.28 + i * 0.02, 2);
    const strengthMpa = estimateStrengthFromWc(wc, strengthAtWc050Mpa);
    const cKg = freeWaterKgM3 / wc;
    const aggVol = Math.max(0.05, 1 - cKg / (input.cementSg * 1000) - freeWaterKgM3 / (input.waterSg * 1000) - input.entrappedAirPct / 100);
    const aggKg = aggVol * combinedAggSg * 1000;
    const faKg = aggKg * fineFracOfAgg;
    const caKg = aggKg - faKg;
    const co2KgM3 =
      cKg * input.co2Cement +
      faKg * input.co2FineAgg +
      caKg * input.co2CoarseAgg +
      freeWaterKgM3 * input.co2Water;
    const costHkdM3 =
      cKg * input.costCement +
      faKg * input.costFineAgg +
      caKg * input.costCoarseAgg +
      freeWaterKgM3 * input.costWater;
    sensitivityCurve.push({ wc, strengthMpa, cementKgM3: cKg, co2KgM3, costHkdM3 });
  }

  return {
    input,
    clampedFields,
    marginMpa,
    targetMeanStrengthMpa,
    strengthAtWc050Mpa,
    strengthWcRatio: reqWc.wcClamped,
    strengthWcClamped: reqWc.wasClamped,
    durabilityMaxWc,
    governingWcRatio,
    governingFactor,
    slumpBand,
    freeWaterFineKgM3,
    freeWaterCoarseKgM3,
    freeWaterKgM3,
    cementFromWcKgM3,
    durabilityMinCementKgM3,
    cementKgM3,
    cementGovernedByMin,
    effectiveWcAfterMinCement,
    densityMethodUsed: input.densityMethod,
    combinedAggSg,
    wetDensityEstimateKgM3,
    totalAggregateKgM3,
    fineAggPctEstimated,
    fineAggPctUsed,
    fineAggKgM3,
    coarseAggKgM3,
    ratioFineToCement,
    ratioCoarseToCement,
    ratioWaterToCement,
    volumes,
    batching,
    co2CementKgM3,
    co2FineKgM3,
    co2CoarseKgM3,
    co2WaterKgM3,
    totalCo2KgM3,
    costCementHkdM3,
    costFineHkdM3,
    costCoarseHkdM3,
    costWaterHkdM3,
    totalCostHkdM3,
    trialCheck,
    estimatedStrengthAtGoverningWcMpa: estimateStrengthFromWc(effectiveWcAfterMinCement, strengthAtWc050Mpa),
    warnings,
    auditTrail,
    sensitivityCurve,
  };
}

/**
 * Schema-validated, size-limited JSON preset import helper (strict security hygiene).
 */
export const MAX_PRESET_JSON_BYTES = 8 * 1024; // 8 KB max

export function parseImportedPresetJson(
  jsonText: string,
  fallback: MixInput,
): { ok: true; input: MixInput } | { ok: false; error: string } {
  if (typeof jsonText !== 'string' || jsonText.length === 0) {
    return { ok: false, error: 'Preset JSON is empty.' };
  }
  if (new TextEncoder().encode(jsonText).length > MAX_PRESET_JSON_BYTES) {
    return { ok: false, error: `Preset JSON exceeds ${MAX_PRESET_JSON_BYTES} bytes limit.` };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'Preset JSON must be a plain object.' };
  }

  const obj = parsed as Record<string, unknown>;
  const num = (key: keyof MixInput, def: number): number => {
    const v = obj[key];
    return typeof v === 'number' && Number.isFinite(v) ? v : def;
  };
  const bool = (key: keyof MixInput, def: boolean): boolean => {
    const v = obj[key];
    return typeof v === 'boolean' ? v : def;
  };

  const merged: MixInput = {
    presetId: 'imported',
    fckMpa: num('fckMpa', fallback.fckMpa),
    stdDevMpa: num('stdDevMpa', fallback.stdDevMpa),
    kFactor: num('kFactor', fallback.kFactor),
    cementClass: obj.cementClass === '52.5' ? '52.5' : obj.cementClass === '42.5' ? '42.5' : fallback.cementClass,
    testAgeDays:
      obj.testAgeDays === 3 || obj.testAgeDays === 7 || obj.testAgeDays === 28 || obj.testAgeDays === 91
        ? obj.testAgeDays
        : fallback.testAgeDays,
    maxAggSizeMm:
      obj.maxAggSizeMm === 10 || obj.maxAggSizeMm === 20 || obj.maxAggSizeMm === 40
        ? obj.maxAggSizeMm
        : fallback.maxAggSizeMm,
    coarseAggType:
      obj.coarseAggType === 'uncrushed' || obj.coarseAggType === 'crushed'
        ? obj.coarseAggType
        : fallback.coarseAggType,
    fineAggType:
      obj.fineAggType === 'uncrushed' || obj.fineAggType === 'crushed'
        ? obj.fineAggType
        : fallback.fineAggType,
    slumpMm: num('slumpMm', fallback.slumpMm),
    exposureClass:
      typeof obj.exposureClass === 'string' && EXPOSURE_CLASSES.some((e) => e.id === obj.exposureClass)
        ? (obj.exposureClass as ExposureClassId)
        : fallback.exposureClass,
    customMaxWc: num('customMaxWc', fallback.customMaxWc),
    customMinCementKgM3: num('customMinCementKgM3', fallback.customMinCementKgM3),
    passing600Pct: num('passing600Pct', fallback.passing600Pct),
    useFineOverride: bool('useFineOverride', fallback.useFineOverride),
    fineAggPctOverride: num('fineAggPctOverride', fallback.fineAggPctOverride),
    densityMethod:
      obj.densityMethod === 'bre_wet_density' || obj.densityMethod === 'absolute_volume'
        ? obj.densityMethod
        : fallback.densityMethod,
    cementSg: num('cementSg', fallback.cementSg),
    waterSg: num('waterSg', fallback.waterSg),
    fineAggSg: num('fineAggSg', fallback.fineAggSg),
    coarseAggSg: num('coarseAggSg', fallback.coarseAggSg),
    entrappedAirPct: num('entrappedAirPct', fallback.entrappedAirPct),
    fineMoisturePct: num('fineMoisturePct', fallback.fineMoisturePct),
    fineAbsorptionPct: num('fineAbsorptionPct', fallback.fineAbsorptionPct),
    coarseMoisturePct: num('coarseMoisturePct', fallback.coarseMoisturePct),
    coarseAbsorptionPct: num('coarseAbsorptionPct', fallback.coarseAbsorptionPct),
    co2Cement: num('co2Cement', fallback.co2Cement),
    co2FineAgg: num('co2FineAgg', fallback.co2FineAgg),
    co2CoarseAgg: num('co2CoarseAgg', fallback.co2CoarseAgg),
    co2Water: num('co2Water', fallback.co2Water),
    costCement: num('costCement', fallback.costCement),
    costFineAgg: num('costFineAgg', fallback.costFineAgg),
    costCoarseAgg: num('costCoarseAgg', fallback.costCoarseAgg),
    costWater: num('costWater', fallback.costWater),
    trialActualWetDensityKgM3:
      typeof obj.trialActualWetDensityKgM3 === 'number' && Number.isFinite(obj.trialActualWetDensityKgM3)
        ? obj.trialActualWetDensityKgM3
        : undefined,
    seed: num('seed', fallback.seed),
  };

  return { ok: true, input: sanitizeMixInput(merged).input };
}
