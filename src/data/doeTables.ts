/**
 * doeTables.ts
 * Single source of truth for all constants, summarised tables, empirical models,
 * exposure limits, presets, and bibliographic citations used by the simulator.
 *
 * COPYRIGHT & ATTRIBUTION NOTICE:
 * Primary standards (BRE BR 331, BS 8500-1, EN 206, HK BD CoP 2013) are copyrighted.
 * Values here are summarised/derived for educational portfolio demonstration only,
 * never verbatim reproductions of complete standards tables.
 * Every item carries a `sourceType` tag distinguishing standard summaries,
 * peer-reviewed paper estimates, estimated surrogate curves, and user assumptions.
 */

export type SourceType =
  | 'standard_summary'
  | 'paper_estimate'
  | 'estimated_model'
  | 'user_assumption';

export interface SourceMeta {
  shortRef: string;
  sourceType: SourceType;
  licenceNote: string;
  todoNote?: string;
}

export type MaxAggSizeMm = 10 | 20 | 40;
export type AggregateType = 'uncrushed' | 'crushed';
export type CementClass = '42.5' | '52.5';
export type TestAgeDays = 3 | 7 | 28 | 91;
export type SlumpClassId = '0-10' | '10-30' | '30-60' | '60-180';
export type ExposureClassId =
  | 'NONE'
  | 'XC1'
  | 'XC2'
  | 'XC3'
  | 'XC4'
  | 'XD1'
  | 'XD2'
  | 'XD3'
  | 'XS1'
  | 'XS2'
  | 'XS3'
  | 'CUSTOM';

export type DensityMethod = 'absolute_volume' | 'bre_wet_density';

export interface SlumpBand {
  id: SlumpClassId;
  label: string;
  minMm: number;
  maxMm: number;
  vebeLabel: string;
}

export const SLUMP_BANDS: readonly SlumpBand[] = [
  { id: '0-10', label: 'Very low (0–10 mm)', minMm: 0, maxMm: 10, vebeLabel: 'Vebe > 12 s' },
  { id: '10-30', label: 'Low (10–30 mm)', minMm: 10, maxMm: 30, vebeLabel: 'Vebe 6–12 s' },
  { id: '30-60', label: 'Medium (30–60 mm)', minMm: 30, maxMm: 60, vebeLabel: 'Vebe 3–6 s' },
  { id: '60-180', label: 'High (60–180 mm)', minMm: 60, maxMm: 180, vebeLabel: 'Vebe 0–3 s' },
];

/**
 * BRE BR 331 (1997) Table 3 — Approximate free-water contents (kg/m³).
 * Corroborated for 20 mm / 40 mm high-slump cells by Kekanović & Kekanović (2020).
 */
export const FREE_WATER_META: SourceMeta = {
  shortRef: 'BRE BR 331 (1997), Table 3; corroborated by Kekanović & Kekanović (2020) & Amin et al. (2022)',
  sourceType: 'standard_summary',
  licenceNote: 'Summarised from published educational references to BRE BR 331 (1997); verify against official copy.',
};

export const FREE_WATER_TABLE: Record<
  MaxAggSizeMm,
  Record<AggregateType, Record<SlumpClassId, number>>
> = {
  10: {
    uncrushed: { '0-10': 150, '10-30': 180, '30-60': 205, '60-180': 225 },
    crushed: { '0-10': 180, '10-30': 205, '30-60': 230, '60-180': 250 },
  },
  20: {
    uncrushed: { '0-10': 135, '10-30': 160, '30-60': 180, '60-180': 195 },
    crushed: { '0-10': 170, '10-30': 190, '30-60': 210, '60-180': 225 },
  },
  40: {
    uncrushed: { '0-10': 115, '10-30': 140, '30-60': 160, '60-180': 175 },
    crushed: { '0-10': 155, '10-30': 175, '30-60': 190, '60-180': 205 },
  },
};

/**
 * BRE BR 331 (1997) Table 2 — Approximate compressive strength (MPa) at free w/c = 0.50.
 */
export const STRENGTH_050_META: SourceMeta = {
  shortRef: 'BRE BR 331 (1997), Table 2 (Teychenné et al., 1997)',
  sourceType: 'standard_summary',
  licenceNote: 'Summarised anchor values at w/c = 0.50; verify against official BR 331 before construction use.',
};

export const STRENGTH_AT_WC_050_TABLE: Record<
  CementClass,
  Record<AggregateType, Record<TestAgeDays, number>>
> = {
  '42.5': {
    uncrushed: { 3: 22, 7: 30, 28: 42, 91: 49 },
    crushed: { 3: 27, 7: 36, 28: 49, 91: 56 },
  },
  '52.5': {
    uncrushed: { 3: 29, 7: 37, 28: 48, 91: 54 },
    crushed: { 3: 34, 7: 43, 28: 55, 91: 61 },
  },
};

/**
 * Abrams-law strength curve surrogate anchored exactly at BRE BR 331 Table 2 (w/c = 0.50).
 * Formula: f = f_0.50 * B^(0.50 - w/c)  =>  w/c = 0.50 - log(f / f_0.50) / log(B)
 * NOTE: BRE BR 331 Figure 4 is a copyrighted graphical family of curves, not a single
 * published closed-form equation. B = 16 is an illustrative surrogate decay constant
 * producing ~55 MPa at w/c 0.40, 42 MPa at 0.50, ~32 MPa at 0.60, ~24 MPa at 0.70
 * for Class 42.5 uncrushed concrete at 28 days.
 */
export const WC_CURVE_MODEL = {
  abramsBaseB: 16,
  minWcClamp: 0.25,
  maxWcClamp: 0.85,
  typicalStructuralWcRange: [0.35, 0.45] as const,
  typicalHpcWcRange: [0.25, 0.35] as const,
  meta: {
    shortRef: 'Abrams’ law (Gaonkar & Madhu, 2021; Sinha, 2011) anchored at BRE BR 331 Table 2',
    sourceType: 'estimated_model',
    licenceNote: 'Surrogate exponential curve avoids copying copyrighted BRE BR 331 Fig. 4.',
    todoNote: 'TODO: Calibrate curve base B against licensed BRE BR 331 Fig. 4 or local Hong Kong trial-mix data.',
  } satisfies SourceMeta,
};

/**
 * Target mean strength margin & standard deviation assumptions.
 */
export const MARGIN_DEFAULTS = {
  defaultK: 1.64, // 5% defective rate (BRE BR 331 / BS 5328)
  is456K: 1.65, // Comparison note (Aguru, 2026)
  defaultStdDevNoDataMpa: 8.0, // Conservative default when no prior site data exist (fck >= 20 MPa)
  minStdDevWithDataMpa: 4.0, // Minimum line for fck >= 20 MPa with >= 20 results (BRE Fig. 3)
  defectRatesBySampleSize: [
    { n: 10, defectPct: 6.67 },
    { n: 30, defectPct: 5.49 },
    { n: 1000, defectPct: 4.96 },
  ],
  meta: {
    shortRef: 'BRE BR 331 (1997) Fig. 3; Aguru (2026) Student-t defect rate analysis',
    sourceType: 'standard_summary',
    licenceNote: 'Statistical rule fm = fck + k·s; defect rates cited from Aguru (2026) open Zenodo paper.',
  } satisfies SourceMeta,
};

/**
 * Cement content limits (summarised from HK BD CoP Structural Use of Concrete 2013/2020 §4.2).
 */
export const CEMENT_LIMITS = {
  absoluteMinKgM3: 240,
  normalMaxPureCementKgM3: 450,
  maxTotalCementitiousKgM3: 550,
  meta: {
    shortRef: 'HK BD Code of Practice for Structural Use of Concrete (2013/2020), §4.2',
    sourceType: 'standard_summary',
    licenceNote: 'Summarised regulatory checks for normal-strength concrete (fcu ≤ 60 MPa); verify latest edition.',
  } satisfies SourceMeta,
};

export interface ExposureClassSpec {
  id: ExposureClassId;
  label: string;
  description: string;
  maxWc: number;
  minCementKgM3: number;
  minGradeLabel: string;
  regionNote: string;
  sourceRef: string;
}

/**
 * Summarised EN 206 Table F.1 recommended limiting values (50-yr life, 20 mm normal-weight aggregate).
 * NOTE: BS 8500-1 and HK BD CoP Table 4.2 link exposure class, nominal cover, and concrete grade
 * as an integrated package. Always verify against the governing project specification.
 */
export const EXPOSURE_CLASSES_META: SourceMeta = {
  shortRef: 'EN 206 Table F.1 (informative); cross-referenced with BS 8500-1 & HK BD CoP 2013 §4.2',
  sourceType: 'standard_summary',
  licenceNote: 'Summarised indicative limits only; do not treat as complete BS 8500-1 / HK CoP Table 4.2.',
  todoNote: 'TODO: Add project-specific HK BD CoP Table 4.2 / HyD SDM 120-yr marine values from licensed copy.',
};

export const EXPOSURE_CLASSES: readonly ExposureClassSpec[] = [
  {
    id: 'NONE',
    label: 'None (Strength Only)',
    description: 'No durability exposure cap applied — educational comparison only.',
    maxWc: 0.85,
    minCementKgM3: 200,
    minGradeLabel: '—',
    regionNote: 'Educational baseline',
    sourceRef: 'Simulator baseline (no standard exposure cap)',
  },
  {
    id: 'XC1',
    label: 'XC1 — Dry / Permanently Wet',
    description: 'Internal low-humidity buildings or permanently submerged in non-aggressive water.',
    maxWc: 0.65,
    minCementKgM3: 260,
    minGradeLabel: 'C20/25',
    regionNote: 'EN 206 Table F.1',
    sourceRef: 'EN 206 Table F.1 (summarised)',
  },
  {
    id: 'XC2',
    label: 'XC2 — Wet, Rarely Dry',
    description: 'Foundations and water-retaining concrete in non-aggressive ground.',
    maxWc: 0.60,
    minCementKgM3: 280,
    minGradeLabel: 'C25/30',
    regionNote: 'EN 206 Table F.1',
    sourceRef: 'EN 206 Table F.1 (summarised)',
  },
  {
    id: 'XC3',
    label: 'XC3 — Moderate Humidity',
    description: 'External sheltered concrete or high-humidity internal rooms.',
    maxWc: 0.55,
    minCementKgM3: 280,
    minGradeLabel: 'C30/37',
    regionNote: 'EN 206 Table F.1',
    sourceRef: 'EN 206 Table F.1 (summarised)',
  },
  {
    id: 'XC4',
    label: 'XC4 — Cyclic Wet & Dry',
    description: 'External concrete exposed to rain and drying cycles (typical HK façade/beam).',
    maxWc: 0.50,
    minCementKgM3: 300,
    minGradeLabel: 'C30/37',
    regionNote: 'EN 206 Table F.1',
    sourceRef: 'EN 206 Table F.1 (summarised)',
  },
  {
    id: 'XD1',
    label: 'XD1 — Moderate Chloride',
    description: 'Non-seawater chloride exposure (airborne salts, car park decks).',
    maxWc: 0.55,
    minCementKgM3: 300,
    minGradeLabel: 'C30/37',
    regionNote: 'EN 206 Table F.1',
    sourceRef: 'EN 206 Table F.1 (summarised)',
  },
  {
    id: 'XD2',
    label: 'XD2 — Wet Chloride',
    description: 'Industrial waters or swimming pools containing non-seawater chlorides.',
    maxWc: 0.55,
    minCementKgM3: 300,
    minGradeLabel: 'C30/37',
    regionNote: 'EN 206 Table F.1',
    sourceRef: 'EN 206 Table F.1 (summarised)',
  },
  {
    id: 'XD3',
    label: 'XD3 — Cyclic Wet/Dry Chloride',
    description: 'Bridge decks or pavements exposed to chloride spray.',
    maxWc: 0.45,
    minCementKgM3: 320,
    minGradeLabel: 'C35/45',
    regionNote: 'EN 206 Table F.1',
    sourceRef: 'EN 206 Table F.1 (summarised)',
  },
  {
    id: 'XS1',
    label: 'XS1 — Marine Airborne Salt',
    description: 'Coastal structures in Hong Kong near the sea without direct contact.',
    maxWc: 0.50,
    minCementKgM3: 320,
    minGradeLabel: 'C35/45',
    regionNote: 'EN 206 Table F.1',
    sourceRef: 'EN 206 Table F.1 (summarised)',
  },
  {
    id: 'XS2',
    label: 'XS2 — Marine Submerged',
    description: 'Marine piers and seawalls permanently below low-tide level.',
    maxWc: 0.45,
    minCementKgM3: 340,
    minGradeLabel: 'C35/45',
    regionNote: 'EN 206 Table F.1',
    sourceRef: 'EN 206 Table F.1 (summarised)',
  },
  {
    id: 'XS3',
    label: 'XS3 — Marine Tidal / Splash Zone',
    description: 'Tidal, splash, and spray zones — severe Hong Kong coastal exposure.',
    maxWc: 0.45,
    minCementKgM3: 340,
    minGradeLabel: 'C35/45',
    regionNote: 'EN 206 Table F.1 (note: BS 8500 may specify 0.35–0.50 depending on cover/binder)',
    sourceRef: 'EN 206 Table F.1 (summarised)',
  },
  {
    id: 'CUSTOM',
    label: 'Custom Durability Override',
    description: 'Enter project-specific maximum w/c and minimum cement content manually.',
    maxWc: 0.50,
    minCementKgM3: 300,
    minGradeLabel: 'Custom',
    regionNote: 'User-defined',
    sourceRef: 'User-editable override',
  },
];

/**
 * Specific gravities (dimensionless, water = 1.00; multiply by 1000 for kg/m³).
 */
export const MATERIAL_DENSITY_DEFAULTS = {
  cementSg: 3.15,
  waterSg: 1.00,
  fineAggSg: 2.65, // midpoint of 2.64–2.67 (Sinha, 2011)
  coarseAggSg: 2.70, // midpoint of 2.68–2.74 (Sinha, 2011)
  entrappedAirPct: 1.5, // typical compacted non-air-entrained concrete 1–2%
  meta: {
    shortRef: 'Ahmad & Alghamdi (2014); Sinha (2011); Baggio et al. (2023)',
    sourceType: 'paper_estimate',
    licenceNote: 'Typical normal-weight SSD specific gravities; entrapped air % is a user-editable assumption.',
  } satisfies SourceMeta,
};

/**
 * Fine aggregate proportion surrogate model (replacing copyrighted BRE BR 331 Fig. 6 charts).
 * Produces smooth, monotonic proportions responding to % passing 600 µm, D_max, slump, and w/c.
 * Corroborated qualitatively by Amin et al. (2022) and BRE BR 331 Fig. 6 usage descriptions.
 */
export const FINE_PROP_MODEL_META: SourceMeta = {
  shortRef: 'Qualitative parametric surrogate for BRE BR 331 (1997) Fig. 6; see Amin et al. (2022)',
  sourceType: 'estimated_model',
  licenceNote: 'Does not copy copyrighted Fig. 6 curves verbatim; users may enter an exact % manually.',
  todoNote: 'TODO: Verify/calibrate fine% against licensed BRE BR 331 Fig. 6 for lab or real-project mixes.',
};

export const FINE_PROP_COEFFICIENTS = {
  baseByAggSize: { 10: 47, 20: 36, 40: 29 } as Record<MaxAggSizeMm, number>,
  slumpAdjustment: { '0-10': -5, '10-30': -2, '30-60': 0, '60-180': 4 } as Record<SlumpClassId, number>,
  referenceWc: 0.50,
  wcSlopePerUnit: 22, // Higher w/c generally needs slightly higher fines to avoid segregation
  referencePassing600: 60,
  passing600SlopePerPct: -0.18, // Finer sand (% passing 600 µm high) requires lower fine% of total agg
  minPct: 18,
  maxPct: 60,
};

/**
 * Embodied carbon (cradle-to-gate A1–A3, kgCO₂e/kg) — Circular Ecology ICE v3/v4 summary midpoints.
 * Cost factors (HKD/kg) — purely illustrative user-editable assumptions.
 */
export const SUSTAINABILITY_DEFAULTS = {
  co2KgPerKg: {
    cement: 0.83, // UK/EU average range 0.80–0.95 (ICE v3/v4 summary)
    fineAgg: 0.005, // range 0.003–0.010 (ICE summary)
    coarseAgg: 0.006, // range 0.003–0.010 (ICE summary)
    water: 0.0005, // range 0.000–0.001 (ICE summary)
  },
  costHkdPerKg: {
    cement: 0.95, // Illustrative HKD 950/tonne — editable
    fineAgg: 0.16, // Illustrative HKD 160/tonne — editable
    coarseAgg: 0.14, // Illustrative HKD 140/tonne — editable
    water: 0.008, // Illustrative HKD 8/m³ — editable
  },
  co2Meta: {
    shortRef: 'Circular Ecology ICE Database v3/v4.1 summary (A1–A3, UK/EU average, 2024)',
    sourceType: 'paper_estimate',
    licenceNote: 'Midpoint estimates of published ICE ranges; replace with project EPDs / HK CIC Carbon Tool values.',
    todoNote: 'TODO: Replace UK/EU ICE midpoints with Hong Kong CIC Carbon Assessment Tool verified factors.',
  } satisfies SourceMeta,
  costMeta: {
    shortRef: 'Illustrative user-editable placeholders (HKD/kg)',
    sourceType: 'user_assumption',
    licenceNote: 'Not market quotes or official rates. Edit with current Hong Kong supplier quotations.',
    todoNote: 'TODO: Substitute current HK quarry/batching plant unit prices for costed tenders.',
  } satisfies SourceMeta,
};

/**
 * Limits for strict input validation & clamping.
 */
export const INPUT_BOUNDS = {
  fckMpa: { min: 15, max: 70 },
  stdDevMpa: { min: 2, max: 15 },
  kFactor: { min: 1.0, max: 2.5 },
  slumpMm: { min: 0, max: 180 },
  passing600Pct: { min: 15, max: 100 },
  fineAggPctOverride: { min: 15, max: 65 },
  entrappedAirPct: { min: 0, max: 8 },
  sg: { min: 0.8, max: 4.5 },
  moisturePct: { min: 0, max: 20 },
  absorptionPct: { min: 0, max: 10 },
  customMaxWc: { min: 0.25, max: 0.85 },
  customMinCement: { min: 150, max: 550 },
  co2Factor: { min: 0, max: 2.0 },
  costFactor: { min: 0, max: 50 },
  trialVolumeM3: { min: 0.005, max: 2.0 },
} as const;

export interface MixInput {
  presetId?: string;
  fckMpa: number;
  stdDevMpa: number;
  kFactor: number;
  cementClass: CementClass;
  testAgeDays: TestAgeDays;
  maxAggSizeMm: MaxAggSizeMm;
  coarseAggType: AggregateType;
  fineAggType: AggregateType;
  slumpMm: number;
  exposureClass: ExposureClassId;
  customMaxWc: number;
  customMinCementKgM3: number;
  passing600Pct: number;
  useFineOverride: boolean;
  fineAggPctOverride: number;
  densityMethod: DensityMethod;
  cementSg: number;
  waterSg: number;
  fineAggSg: number;
  coarseAggSg: number;
  entrappedAirPct: number;
  fineMoisturePct: number;
  fineAbsorptionPct: number;
  coarseMoisturePct: number;
  coarseAbsorptionPct: number;
  co2Cement: number;
  co2FineAgg: number;
  co2CoarseAgg: number;
  co2Water: number;
  costCement: number;
  costFineAgg: number;
  costCoarseAgg: number;
  costWater: number;
  trialActualWetDensityKgM3?: number;
  seed: number;
}

export interface PresetDefinition {
  id: string;
  name: string;
  tag: string;
  description: string;
  input: MixInput;
}

const BASE_DEFAULTS: Omit<MixInput, 'presetId'> = {
  fckMpa: 30,
  stdDevMpa: MARGIN_DEFAULTS.defaultStdDevNoDataMpa,
  kFactor: MARGIN_DEFAULTS.defaultK,
  cementClass: '42.5',
  testAgeDays: 28,
  maxAggSizeMm: 20,
  coarseAggType: 'crushed',
  fineAggType: 'uncrushed',
  slumpMm: 45,
  exposureClass: 'XC4',
  customMaxWc: 0.50,
  customMinCementKgM3: 300,
  passing600Pct: 60,
  useFineOverride: false,
  fineAggPctOverride: 36,
  densityMethod: 'absolute_volume',
  cementSg: MATERIAL_DENSITY_DEFAULTS.cementSg,
  waterSg: MATERIAL_DENSITY_DEFAULTS.waterSg,
  fineAggSg: MATERIAL_DENSITY_DEFAULTS.fineAggSg,
  coarseAggSg: MATERIAL_DENSITY_DEFAULTS.coarseAggSg,
  entrappedAirPct: MATERIAL_DENSITY_DEFAULTS.entrappedAirPct,
  fineMoisturePct: 0.7, // SSD baseline (moisture = absorption)
  fineAbsorptionPct: 0.7,
  coarseMoisturePct: 0.5,
  coarseAbsorptionPct: 0.5,
  co2Cement: SUSTAINABILITY_DEFAULTS.co2KgPerKg.cement,
  co2FineAgg: SUSTAINABILITY_DEFAULTS.co2KgPerKg.fineAgg,
  co2CoarseAgg: SUSTAINABILITY_DEFAULTS.co2KgPerKg.coarseAgg,
  co2Water: SUSTAINABILITY_DEFAULTS.co2KgPerKg.water,
  costCement: SUSTAINABILITY_DEFAULTS.costHkdPerKg.cement,
  costFineAgg: SUSTAINABILITY_DEFAULTS.costHkdPerKg.fineAgg,
  costCoarseAgg: SUSTAINABILITY_DEFAULTS.costHkdPerKg.coarseAgg,
  costWater: SUSTAINABILITY_DEFAULTS.costHkdPerKg.water,
  seed: 20260401,
};

export const PRESETS: readonly PresetDefinition[] = [
  {
    id: 'c30_medium',
    name: 'C30 Medium Slump',
    tag: 'Baseline',
    description: '20 mm crushed coarse + uncrushed sand, 45 mm slump, XC4 cyclic wet/dry, SSD aggregates.',
    input: {
      ...BASE_DEFAULTS,
      presetId: 'c30_medium',
    },
  },
  {
    id: 'c50_high_cement',
    name: 'C50 Low w/c (High Cement)',
    tag: 'Warning Check',
    description: '10 mm crushed, 100 mm slump, C50 cube strength — triggers high cement (>450 / >550 kg/m³) checks.',
    input: {
      ...BASE_DEFAULTS,
      presetId: 'c50_high_cement',
      fckMpa: 50,
      stdDevMpa: 8.0,
      cementClass: '42.5',
      maxAggSizeMm: 10,
      coarseAggType: 'crushed',
      fineAggType: 'crushed',
      slumpMm: 100,
      exposureClass: 'XD3',
      passing600Pct: 55,
      seed: 20260502,
    },
  },
  {
    id: 'marine_xs3',
    name: 'Marine XS3 (Durability Governed)',
    tag: 'Durability',
    description: 'C25 structural strength in Hong Kong coastal tidal/splash zone — max w/c 0.45 governs over strength w/c.',
    input: {
      ...BASE_DEFAULTS,
      presetId: 'marine_xs3',
      fckMpa: 25,
      stdDevMpa: 6.0,
      cementClass: '52.5',
      maxAggSizeMm: 20,
      coarseAggType: 'crushed',
      fineAggType: 'uncrushed',
      slumpMm: 50,
      exposureClass: 'XS3',
      passing600Pct: 60,
      seed: 20260603,
    },
  },
  {
    id: 'moisture_wet',
    name: 'Wet Stockpile Moisture Correction',
    tag: 'Batching',
    description: 'Worked example moisture values from Baggio et al. (2023): FA 5% moisture / 0.7% abs, CA 3% moisture / 0.5% abs.',
    input: {
      ...BASE_DEFAULTS,
      presetId: 'moisture_wet',
      fckMpa: 35,
      stdDevMpa: 8.0,
      maxAggSizeMm: 20,
      coarseAggType: 'crushed',
      fineAggType: 'uncrushed',
      slumpMm: 50,
      exposureClass: 'XC4',
      fineMoisturePct: 5.0,
      fineAbsorptionPct: 0.7,
      coarseMoisturePct: 3.0,
      coarseAbsorptionPct: 0.5,
      seed: 20260704,
    },
  },
];

export interface BibliographyEntry {
  id: string;
  category: 'Standard / Guide' | 'Peer-Reviewed Paper (Consensus Pack)' | 'Microstructure & Visual Inspiration';
  citation: string;
  doiOrUrl?: string;
  usageNote: string;
  safeStatus: 'Cite & summarise' | 'Open/CC — cite' | 'Reference inspiration';
}

export const BIBLIOGRAPHY: readonly BibliographyEntry[] = [
  // Primary standards & official guides
  {
    id: 'bre_br331',
    category: 'Standard / Guide',
    citation:
      'Teychenné, D. C., Franklin, R. E., & Erntroy, H. C. (1997). Design of normal concrete mixes (2nd ed., BRE Report BR 331; amended by Marsh, B. K.). Building Research Establishment / IHS.',
    usageNote: 'Primary methodology: Steps 1–5, Table 2 (strength at w/c 0.50), Table 3 (free water), Fig. 3 (std. dev.), Fig. 4–6 concepts.',
    safeStatus: 'Cite & summarise',
  },
  {
    id: 'en206',
    category: 'Standard / Guide',
    citation:
      'CEN. (2021). EN 206: Concrete — Specification, performance, production and conformity (Table F.1, informative recommended limiting values). European Committee for Standardization.',
    usageNote: 'Indicative durability exposure-class max w/c & min cement limits (XC1–XS3).',
    safeStatus: 'Cite & summarise',
  },
  {
    id: 'bs8500',
    category: 'Standard / Guide',
    citation:
      'BSI. (2023). BS 8500-1: Concrete — Complementary British Standard to BS EN 206: Method of specifying and guidance for the specifier. British Standards Institution.',
    usageNote: 'UK national durability context; cover/grade/binder interaction noted in warnings.',
    safeStatus: 'Cite & summarise',
  },
  {
    id: 'hk_bd_cop',
    category: 'Standard / Guide',
    citation:
      'Buildings Department, HKSAR. (2013/2020). Code of Practice for Structural Use of Concrete (Section 4: Durability and Materials, Table 4.2 & cement content limits). Government of the Hong Kong SAR.',
    usageNote: 'Hong Kong structural context: 240 kg/m³ min, 450 kg/m³ normal pure cement cap, 550 kg/m³ total cementitious cap.',
    safeStatus: 'Cite & summarise',
  },
  {
    id: 'hk_cs1',
    category: 'Standard / Guide',
    citation:
      'CEDD / Standing Committee on Concrete Technology, HKSAR. (2010). Construction Standard CS1: Testing Concrete. Government of the Hong Kong SAR.',
    usageNote: 'Hong Kong cube testing, slump, density, and compliance verification context.',
    safeStatus: 'Cite & summarise',
  },
  {
    id: 'ice_db',
    category: 'Standard / Guide',
    citation:
      'Circular Ecology. (2024). Inventory of Carbon and Energy (ICE) Database v3.0 / v4.1 (A1–A3 cradle-to-gate summary). Circular Ecology.',
    doiOrUrl: 'https://circularecology.com/embodied-carbon-footprint-database.html',
    usageNote: 'UK/EU midpoint embodied carbon ranges for CEM I, aggregates, and water (editable).',
    safeStatus: 'Cite & summarise',
  },

  // All 17 papers from the Consensus source pack PDF
  {
    id: 'aguru_2026',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Aguru, M. K. (2026). Abrams’ law with slag and fly ash, and the hidden risk in the target-mean rule: Exact defect rates when the standard deviation is estimated, with evidence from 1,005 concrete mixes. Zenodo.',
    doiOrUrl: 'https://doi.org/10.5281/zenodo.23609343',
    usageNote: 'Student-t defect rates (6.67% at n=10, 5.49% at n=30, 4.96% at n=1000) and Abrams’ law R² context.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'ahmad_2014',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Ahmad, S., & Alghamdi, S. A. (2014). A statistical approach to optimizing concrete mixture design. The Scientific World Journal, 2014, 1–7.',
    doiOrUrl: 'https://doi.org/10.1155/2014/561539',
    usageNote: 'Absolute volume method, SG cement (3.15) & water (1.00), water absorption usage, optimum FA/TA context (0.45).',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'amin_2022',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Amin, J., Acharjee, R., Hossain, M., Tahmid, A., & Chowdhury, S. R. (2022). Factors affecting mix design of concrete. Malaysian Journal of Civil Engineering, 34, 19–28.',
    doiOrUrl: 'https://doi.org/10.11113/mjce.v34.18311',
    usageNote: 'BS/DOE water content & 600 µm sieve fine aggregate selection corroboration.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'baggio_2023',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Baggio, E. Y., Bagio, T. H., & Tistogondo, J. (2023). Mix design programming for normal concrete using cubic equation. ASTONJADRO, 12(1), 77–85.',
    doiOrUrl: 'https://doi.org/10.32832/astonjadro.v12i1.7143',
    usageNote: 'Worked moisture/absorption example (FA 5%/0.7%, CA 3%/0.5%) used in Preset 4.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'rahman_2023',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Abd Rahman, M. A. (2023). A review of concrete mix designs. International Journal of Scientific Research in Engineering and Management, 7.',
    doiOrUrl: 'https://doi.org/10.55041/ijsrem24800',
    usageNote: 'Cross-method comparison conflict note (BS vs IS water & fine aggregate differences).',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'gashahun_2022',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Demissew Gashahun, A. (2022). Comparative analysis of selected concrete mix design methods based on cost-effectiveness. Advances in Civil Engineering, 2022, 4240774.',
    doiOrUrl: 'https://doi.org/10.1155/2022/4240774',
    usageNote: 'Secondary cost-effectiveness comparison conflict note.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'diouf_2026',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Diouf, B., Ba, M. D., & Cisse, B. (2026). Mix design and mechanical behaviour of structural concrete in tropical coastal environments. Open Journal of Civil Engineering, 16, 577–587.',
    doiOrUrl: 'https://doi.org/10.4236/ojce.2026.163029',
    usageNote: 'w/c reduction effect & CEM I vs CEM III/B early-age strength context.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'gaonkar_2021',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Gaonkar, S., & Madhu. (2021). Impact of different water-cement ratios on concrete strength: A review. World Journal of Advanced Research and Reviews, 9(1), 319–328.',
    doiOrUrl: 'https://doi.org/10.30574/wjarr.2021.9.1.0037',
    usageNote: 'Abrams’ law review; typical structural (0.35–0.45) & HPC (0.25–0.35) w/c bands.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'janamian_2023',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Janamian, K., & Barroso de Aguiar, J. L. (2023). Concrete mix design. In CRC Press eBooks (pp. 225–262).',
    doiOrUrl: 'https://doi.org/10.1201/9781003384243-9',
    usageNote: 'Target mean strength margin & standard deviation estimation overview.',
    safeStatus: 'Cite & summarise',
  },
  {
    id: 'jephter_2024',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Jephter, B. G. (2024). Comparative evaluation of ACI, BRE-DOE, and IS mix design methods for grade 20 recycled aggregate concrete. International Journal of Modern Innovations and Knowledge, 5, 116–125.',
    usageNote: 'Absolute volume method & BRE-DOE slump/strength comparison context.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'kareem_2025',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Kareem, M. A., Bamigboye, G. O., Olawale, S. O. A., Tijani, M. A., Ishola, K., & Olawuyi, O. A. (2025). A response surface approach for determining optimal mix parameters for normal strength concrete. Uniosun Journal of Engineering and Environmental Sciences.',
    doiOrUrl: 'https://doi.org/10.36108/ujees/9102.10.0130',
    usageNote: 'High-density optimised mix reference (2522.97 kg/m³).',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'kekanovic_2020',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Kekanović, M., & Kekanović, E. (2020). A new procedure of concrete mixture designing. Tehnički vjesnik — Technical Gazette, 27, 597–603.',
    doiOrUrl: 'https://doi.org/10.17559/tv-20180220101520',
    usageNote: 'Corroborates free water table cells (195 / 225 / 205 kg/m³ at 60–180 mm slump).',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'kilani_2026',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Kilani, A. J., Rasheed, A., & Ikotun, B. D. (2026). Evaluating the compressive strength of concrete at different water-cement ratios. Journal of Building Materials and Structures, 13(1), 53–58.',
    doiOrUrl: 'https://doi.org/10.34118/jbms.v13i1.4569',
    usageNote: 'Typical wet density range (2310–2434 kg/m³) & w/c sensitivity context.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'mac_eteli_2026',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Mac-Eteli, H. D. (2026). Modelling the effect of water–binder ratio on target strength and volumetric conversion factor of normal strength concrete. International Journal of Science and Research Archive, 18(1), 350–359.',
    doiOrUrl: 'https://doi.org/10.30574/ijsra.2026.18.1.0056',
    usageNote: 'Exponential decay of strength with w/b ratio for normal-strength grades.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'ramdani_2024',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Ramdani, Y. (2024). The effect of different mix designs and maximum aggregate size on compressive strength. International Journal of GEOMATE, 27(118).',
    doiOrUrl: 'https://doi.org/10.21660/2024.118.4397',
    usageNote: 'Maximum aggregate size effect corroboration.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'sinha_2011',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Sinha, D. A. (2011/2014). Compressive strength of concrete using different mix design methods. Indian Journal of Applied Research, 4, 216–217.',
    doiOrUrl: 'https://doi.org/10.15373/2249555x/july2014/66',
    usageNote: 'Typical SG fine (2.64–2.67) and coarse (2.68–2.74) aggregate ranges; DOE economy note.',
    safeStatus: 'Open/CC — cite',
  },
  {
    id: 'ukala_2019',
    category: 'Peer-Reviewed Paper (Consensus Pack)',
    citation:
      'Ukala, D. C. (2019). Effects of combined aggregate gradation on compression strength and workability of concrete using fineness modulus. Journal of Applied Science and Environmental Management, 23(5), 851–856.',
    doiOrUrl: 'https://doi.org/10.4314/jasem.v23i5.13',
    usageNote: 'Combined gradation & fineness modulus workability trade-off context.',
    safeStatus: 'Open/CC — cite',
  },

  // Visual & microstructure simulation inspiration (Topic 10)
  {
    id: 'bentz_cemhyd3d',
    category: 'Microstructure & Visual Inspiration',
    citation:
      'Bentz, D. P. (1997/2000). CEMHYD3D: A three-dimensional cement hydration and microstructure development modelling package (NISTIR 6485). National Institute of Standards and Technology.',
    doiOrUrl: 'https://www.nist.gov/publications/cemhyd3d-three-dimensional-cement-hydration-and-microstructure-development-modelling',
    usageNote: 'Conceptual inspiration for voxel/particle-based representation of cement paste, water, and aggregates.',
    safeStatus: 'Reference inspiration',
  },
  {
    id: 'van_breugel_hymostruc',
    category: 'Microstructure & Visual Inspiration',
    citation:
      'van Breugel, K. (1995). Numerical simulation of hydration and microstructural development in hardening cement-based materials (HYMOSTRUC). Heron / TU Delft.',
    doiOrUrl: 'https://heronjournal.nl/',
    usageNote: 'Conceptual inspiration for discrete particle hydration morphology visualisation.',
    safeStatus: 'Reference inspiration',
  },
];

export const DATA_GAPS_AND_CONFLICTS: readonly {
  kind: 'Gap' | 'Conflict' | 'Copyright';
  title: string;
  detail: string;
}[] = [
  {
    kind: 'Copyright',
    title: 'BRE BR 331 Fig. 4 (w/c–strength) & Fig. 6 (fine% charts)',
    detail:
      'Both figures are copyrighted graphical charts. This simulator uses an Abrams-law curve anchored at Table 2 (w/c = 0.50) and a monotonic parametric surrogate for fine%. Neither is a verbatim copy; calibrate with licensed BR 331 charts or trial mixes.',
  },
  {
    kind: 'Gap',
    title: 'Hong Kong project-specific durability & carbon factors',
    detail:
      'Default exposure limits come from EN 206 Table F.1 (informative), not full BS 8500-1 cover-dependent tables or HK BD CoP Table 4.2 / HyD SDM 120-yr marine specs. Default CO₂ factors use ICE v3/v4 UK/EU midpoints — replace with HK CIC Carbon Tool EPDs for HK projects.',
  },
  {
    kind: 'Gap',
    title: 'Illustrative HKD unit prices',
    detail:
      'No peer-reviewed source in the Consensus pack gave live Hong Kong concrete material pricing. Default prices are clearly marked user-editable placeholders only.',
  },
  {
    kind: 'Conflict',
    title: 'DOE/BRE vs ACI vs IS mix design outputs',
    detail:
      'Rahman (2023) notes BS/DOE gives higher w/c & water and lower fine aggregate than IS. Jephter (2024) found ACI highest strength (25.34 MPa) while BRE-DOE achieved highest slump (75 mm). Sinha (2011) found DOE most economical while Gashahun (2022) favoured IS. Recommendation: use BRE BR 331 + EN 206/BS 8500/HK BD CoP consistently for UK/HK-style design.',
  },
  {
    kind: 'Conflict',
    title: 'Standard deviation estimation risk',
    detail:
      'Aguru (2026) demonstrates via Student-t probability that estimating s from small sample sizes raises the true defect rate above 5% (6.67% for n=10, 5.49% for n=30). Defaulting to s = 8 MPa without site data follows BRE BR 331’s conservative rule.',
  },
];
