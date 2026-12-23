import type { MixInput, ExposureClassId, MaxAggSizeMm, AggregateType, CementClass, TestAgeDays } from '../data/doeTables';
import { EXPOSURE_CLASSES, PRESETS } from '../data/doeTables';
import { getSlumpBand } from '../lib/doe';

interface InputPanelProps {
  input: MixInput;
  estimatedFinePct: number;
  onChange: (patch: Partial<MixInput>) => void;
  onSelectPreset: (presetId: string) => void;
  onExportJson: () => void;
  onImportJson: (text: string) => void;
  importError: string | null;
}

export function InputPanel({
  input,
  estimatedFinePct,
  onChange,
  onSelectPreset,
  onExportJson,
  onImportJson,
  importError,
}: InputPanelProps) {
  const slumpBand = getSlumpBand(input.slumpMm);
  const selectedExposure = EXPOSURE_CLASSES.find((e) => e.id === input.exposureClass);

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 16 * 1024) {
      onImportJson('__OVERSIZE__');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <aside className="panel input-panel" aria-label="Mix design inputs">
      <div className="panel-header">
        <h2>Design Inputs</h2>
        <span className="badge badge-neutral">DOE / BRE</span>
      </div>

      {/* Scenario Presets */}
      <section className="control-group" aria-label="Scenario presets">
        <div className="group-title">Scenario Presets</div>
        <div className="preset-grid">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`preset-btn ${input.presetId === preset.id ? 'active' : ''}`}
              onClick={() => onSelectPreset(preset.id)}
              title={preset.description}
            >
              <span className="preset-tag">{preset.tag}</span>
              <span className="preset-name">{preset.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Stage 1: Strength */}
      <section className="control-group">
        <div className="group-title">1. Strength & Margin</div>

        <label className="field" htmlFor="fck-slider">
          <div className="field-top">
            <span>Characteristic strength f<sub>ck</sub> / f<sub>cu</sub></span>
            <input
              type="number"
              aria-label="Characteristic cube strength MPa"
              className="num-input"
              min={15}
              max={70}
              step={1}
              value={input.fckMpa}
              onChange={(e) => onChange({ fckMpa: Number(e.target.value), presetId: undefined })}
            />
            <span className="unit">MPa</span>
          </div>
          <input
            id="fck-slider"
            type="range"
            min={15}
            max={70}
            step={1}
            value={input.fckMpa}
            onChange={(e) => onChange({ fckMpa: Number(e.target.value), presetId: undefined })}
          />
        </label>

        <div className="row-2">
          <label className="field" htmlFor="stddev-input">
            <span className="field-label">Std. deviation s (MPa)</span>
            <input
              id="stddev-input"
              type="number"
              min={2}
              max={15}
              step={0.5}
              value={input.stdDevMpa}
              onChange={(e) => onChange({ stdDevMpa: Number(e.target.value), presetId: undefined })}
            />
          </label>
          <label className="field" htmlFor="k-input">
            <span className="field-label">Margin factor k</span>
            <input
              id="k-input"
              type="number"
              min={1.0}
              max={2.5}
              step={0.01}
              value={input.kFactor}
              onChange={(e) => onChange({ kFactor: Number(e.target.value), presetId: undefined })}
            />
          </label>
        </div>

        <div className="row-2">
          <label className="field" htmlFor="cement-class">
            <span className="field-label">Cement class</span>
            <select
              id="cement-class"
              value={input.cementClass}
              onChange={(e) =>
                onChange({ cementClass: e.target.value as CementClass, presetId: undefined })
              }
            >
              <option value="42.5">42.5 (OPC / CEM I)</option>
              <option value="52.5">52.5 (Rapid / High)</option>
            </select>
          </label>
          <label className="field" htmlFor="test-age">
            <span className="field-label">Test age (days)</span>
            <select
              id="test-age"
              value={input.testAgeDays}
              onChange={(e) =>
                onChange({ testAgeDays: Number(e.target.value) as TestAgeDays, presetId: undefined })
              }
            >
              <option value={3}>3 days</option>
              <option value={7}>7 days</option>
              <option value={28}>28 days (std)</option>
              <option value={91}>91 days</option>
            </select>
          </label>
        </div>
      </section>

      {/* Stage 2: Workability & Aggregates */}
      <section className="control-group">
        <div className="group-title">2. Workability & Aggregates</div>

        <label className="field" htmlFor="slump-slider">
          <div className="field-top">
            <span>Target slump</span>
            <input
              type="number"
              aria-label="Target slump mm"
              className="num-input"
              min={0}
              max={180}
              step={5}
              value={input.slumpMm}
              onChange={(e) => onChange({ slumpMm: Number(e.target.value), presetId: undefined })}
            />
            <span className="unit">mm</span>
          </div>
          <input
            id="slump-slider"
            type="range"
            min={0}
            max={180}
            step={5}
            value={input.slumpMm}
            onChange={(e) => onChange({ slumpMm: Number(e.target.value), presetId: undefined })}
          />
          <span className="hint-text">
            {slumpBand.label} &bull; {slumpBand.vebeLabel}
          </span>
        </label>

        <div className="row-3">
          <label className="field" htmlFor="max-agg">
            <span className="field-label">D<sub>max</sub></span>
            <select
              id="max-agg"
              value={input.maxAggSizeMm}
              onChange={(e) =>
                onChange({
                  maxAggSizeMm: Number(e.target.value) as MaxAggSizeMm,
                  presetId: undefined,
                })
              }
            >
              <option value={10}>10 mm</option>
              <option value={20}>20 mm</option>
              <option value={40}>40 mm</option>
            </select>
          </label>
          <label className="field" htmlFor="coarse-type">
            <span className="field-label">Coarse agg</span>
            <select
              id="coarse-type"
              value={input.coarseAggType}
              onChange={(e) =>
                onChange({ coarseAggType: e.target.value as AggregateType, presetId: undefined })
              }
            >
              <option value="crushed">Crushed</option>
              <option value="uncrushed">Uncrushed</option>
            </select>
          </label>
          <label className="field" htmlFor="fine-type">
            <span className="field-label">Fine agg</span>
            <select
              id="fine-type"
              value={input.fineAggType}
              onChange={(e) =>
                onChange({ fineAggType: e.target.value as AggregateType, presetId: undefined })
              }
            >
              <option value="uncrushed">Uncrushed</option>
              <option value="crushed">Crushed</option>
            </select>
          </label>
        </div>
      </section>

      {/* Stage 3: Exposure & Durability */}
      <section className="control-group">
        <div className="group-title">3. Durability / Exposure Class</div>
        <label className="field" htmlFor="exposure-select">
          <span className="field-label">EN 206 Table F.1 (indicative)</span>
          <select
            id="exposure-select"
            value={input.exposureClass}
            onChange={(e) =>
              onChange({ exposureClass: e.target.value as ExposureClassId, presetId: undefined })
            }
          >
            {EXPOSURE_CLASSES.map((exp) => (
              <option key={exp.id} value={exp.id}>
                {exp.label}
              </option>
            ))}
          </select>
          {selectedExposure && (
            <span className="hint-text">
              {selectedExposure.id === 'CUSTOM'
                ? 'Custom limits active below.'
                : `Max w/c ${selectedExposure.maxWc.toFixed(2)} • Min cement ${selectedExposure.minCementKgM3} kg/m³`}
            </span>
          )}
        </label>

        {input.exposureClass === 'CUSTOM' && (
          <div className="row-2">
            <label className="field" htmlFor="custom-wc">
              <span className="field-label">Max w/c</span>
              <input
                id="custom-wc"
                type="number"
                min={0.25}
                max={0.85}
                step={0.01}
                value={input.customMaxWc}
                onChange={(e) => onChange({ customMaxWc: Number(e.target.value) })}
              />
            </label>
            <label className="field" htmlFor="custom-min-c">
              <span className="field-label">Min cement (kg/m³)</span>
              <input
                id="custom-min-c"
                type="number"
                min={150}
                max={550}
                step={10}
                value={input.customMinCementKgM3}
                onChange={(e) => onChange({ customMinCementKgM3: Number(e.target.value) })}
              />
            </label>
          </div>
        )}
      </section>

      {/* Stage 4: Grading & Fine % */}
      <section className="control-group">
        <div className="group-title">4. Fine Aggregate & Air</div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={input.useFineOverride}
            onChange={(e) =>
              onChange({
                useFineOverride: e.target.checked,
                fineAggPctOverride: Number(estimatedFinePct.toFixed(1)),
                presetId: undefined,
              })
            }
          />
          <span>Override fine aggregate % manually</span>
        </label>

        {!input.useFineOverride ? (
          <label className="field" htmlFor="pass600-slider">
            <div className="field-top">
              <span>% passing 600 µm sieve</span>
              <strong className="mono">{input.passing600Pct}%</strong>
            </div>
            <input
              id="pass600-slider"
              type="range"
              min={15}
              max={100}
              step={1}
              value={input.passing600Pct}
              onChange={(e) => onChange({ passing600Pct: Number(e.target.value), presetId: undefined })}
            />
            <span className="hint-text">Surrogate Fig. 6 estimate: {estimatedFinePct.toFixed(1)}% fine</span>
          </label>
        ) : (
          <label className="field" htmlFor="fine-override-slider">
            <div className="field-top">
              <span>Fine aggregate % (manual)</span>
              <strong className="mono">{input.fineAggPctOverride.toFixed(1)}%</strong>
            </div>
            <input
              id="fine-override-slider"
              type="range"
              min={15}
              max={65}
              step={0.5}
              value={input.fineAggPctOverride}
              onChange={(e) =>
                onChange({ fineAggPctOverride: Number(e.target.value), presetId: undefined })
              }
            />
          </label>
        )}

        <label className="field" htmlFor="air-slider">
          <div className="field-top">
            <span>Entrapped air %</span>
            <strong className="mono">{input.entrappedAirPct.toFixed(1)}%</strong>
          </div>
          <input
            id="air-slider"
            type="range"
            min={0}
            max={8}
            step={0.1}
            value={input.entrappedAirPct}
            onChange={(e) => onChange({ entrappedAirPct: Number(e.target.value), presetId: undefined })}
          />
        </label>
      </section>

      {/* Collapsible Advanced Panels */}
      <details className="details-group">
        <summary>Moisture & Absorption Correction</summary>
        <div className="details-body">
          <div className="row-2">
            <label className="field">
              <span className="field-label">FA moisture (%)</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.1}
                value={input.fineMoisturePct}
                onChange={(e) => onChange({ fineMoisturePct: Number(e.target.value), presetId: undefined })}
              />
            </label>
            <label className="field">
              <span className="field-label">FA absorption (%)</span>
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={input.fineAbsorptionPct}
                onChange={(e) => onChange({ fineAbsorptionPct: Number(e.target.value), presetId: undefined })}
              />
            </label>
          </div>
          <div className="row-2">
            <label className="field">
              <span className="field-label">CA moisture (%)</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.1}
                value={input.coarseMoisturePct}
                onChange={(e) => onChange({ coarseMoisturePct: Number(e.target.value), presetId: undefined })}
              />
            </label>
            <label className="field">
              <span className="field-label">CA absorption (%)</span>
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={input.coarseAbsorptionPct}
                onChange={(e) => onChange({ coarseAbsorptionPct: Number(e.target.value), presetId: undefined })}
              />
            </label>
          </div>
        </div>
      </details>

      <details className="details-group">
        <summary>Densities (SG), Method & Trial Check</summary>
        <div className="details-body">
          <label className="field">
            <span className="field-label">Density / Proportioning method</span>
            <select
              value={input.densityMethod}
              onChange={(e) =>
                onChange({
                  densityMethod:
                    e.target.value === 'bre_wet_density' ? 'bre_wet_density' : 'absolute_volume',
                })
              }
            >
              <option value="absolute_volume">Absolute volume (SG balance)</option>
              <option value="bre_wet_density">BRE wet density estimate</option>
            </select>
          </label>
          <div className="row-2">
            <label className="field">
              <span className="field-label">SG Cement</span>
              <input
                type="number"
                min={2.0}
                max={4.0}
                step={0.01}
                value={input.cementSg}
                onChange={(e) => onChange({ cementSg: Number(e.target.value) })}
              />
            </label>
            <label className="field">
              <span className="field-label">SG Water</span>
              <input
                type="number"
                min={0.9}
                max={1.2}
                step={0.01}
                value={input.waterSg}
                onChange={(e) => onChange({ waterSg: Number(e.target.value) })}
              />
            </label>
          </div>
          <div className="row-2">
            <label className="field">
              <span className="field-label">SG Fine (SSD)</span>
              <input
                type="number"
                min={1.8}
                max={3.5}
                step={0.01}
                value={input.fineAggSg}
                onChange={(e) => onChange({ fineAggSg: Number(e.target.value) })}
              />
            </label>
            <label className="field">
              <span className="field-label">SG Coarse (SSD)</span>
              <input
                type="number"
                min={1.8}
                max={3.5}
                step={0.01}
                value={input.coarseAggSg}
                onChange={(e) => onChange({ coarseAggSg: Number(e.target.value) })}
              />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Trial batch measured density (kg/m³, optional)</span>
            <input
              type="number"
              min={1800}
              max={2900}
              step={5}
              placeholder="e.g. 2385"
              value={input.trialActualWetDensityKgM3 ?? ''}
              onChange={(e) =>
                onChange({
                  trialActualWetDensityKgM3:
                    e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
            />
          </label>
        </div>
      </details>

      <details className="details-group">
        <summary>CO₂ & Unit Cost Factors (Editable)</summary>
        <div className="details-body">
          <div className="hint-text warn-hint">
            CO₂ defaults: ICE v3/v4 UK/EU midpoints. Costs: illustrative HKD placeholders — edit with supplier quotes.
          </div>
          <div className="row-2">
            <label className="field">
              <span className="field-label">Cement CO₂ (kg/kg)</span>
              <input
                type="number"
                min={0}
                max={2}
                step={0.01}
                value={input.co2Cement}
                onChange={(e) => onChange({ co2Cement: Number(e.target.value) })}
              />
            </label>
            <label className="field">
              <span className="field-label">Cement (HKD/kg)</span>
              <input
                type="number"
                min={0}
                max={50}
                step={0.05}
                value={input.costCement}
                onChange={(e) => onChange({ costCement: Number(e.target.value) })}
              />
            </label>
          </div>
          <div className="row-2">
            <label className="field">
              <span className="field-label">Fine CO₂ (kg/kg)</span>
              <input
                type="number"
                min={0}
                max={0.5}
                step={0.001}
                value={input.co2FineAgg}
                onChange={(e) => onChange({ co2FineAgg: Number(e.target.value) })}
              />
            </label>
            <label className="field">
              <span className="field-label">Fine (HKD/kg)</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.01}
                value={input.costFineAgg}
                onChange={(e) => onChange({ costFineAgg: Number(e.target.value) })}
              />
            </label>
          </div>
          <div className="row-2">
            <label className="field">
              <span className="field-label">Coarse CO₂ (kg/kg)</span>
              <input
                type="number"
                min={0}
                max={0.5}
                step={0.001}
                value={input.co2CoarseAgg}
                onChange={(e) => onChange({ co2CoarseAgg: Number(e.target.value) })}
              />
            </label>
            <label className="field">
              <span className="field-label">Coarse (HKD/kg)</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.01}
                value={input.costCoarseAgg}
                onChange={(e) => onChange({ costCoarseAgg: Number(e.target.value) })}
              />
            </label>
          </div>
          <div className="row-2">
            <label className="field">
              <span className="field-label">Water CO₂ (kg/kg)</span>
              <input
                type="number"
                min={0}
                max={0.1}
                step={0.0001}
                value={input.co2Water}
                onChange={(e) => onChange({ co2Water: Number(e.target.value) })}
              />
            </label>
            <label className="field">
              <span className="field-label">Water (HKD/kg)</span>
              <input
                type="number"
                min={0}
                max={5}
                step={0.001}
                value={input.costWater}
                onChange={(e) => onChange({ costWater: Number(e.target.value) })}
              />
            </label>
          </div>
        </div>
      </details>

      {/* Preset JSON Export / Import */}
      <div className="io-row no-print">
        <button type="button" className="btn-secondary" onClick={onExportJson}>
          Export JSON
        </button>
        <label className="btn-secondary file-btn">
          Import JSON
          <input type="file" accept="application/json,.json" onChange={handleFileImport} hidden />
        </label>
      </div>
      {importError && (
        <div className="inline-error" role="alert">
          {importError}
        </div>
      )}
    </aside>
  );
}
