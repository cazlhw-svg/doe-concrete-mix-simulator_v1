import type { MixResult } from '../lib/doe';

interface ResultsPanelProps {
  result: MixResult;
  onPrint: () => void;
  onCopySummary: () => void;
  copied: boolean;
}

export function ResultsPanel({ result, onPrint, onCopySummary, copied }: ResultsPanelProps) {
  const b = result.batching;
  const hasMoistureDelta = Math.abs(b.totalWaterAdjustmentKgM3) >= 0.05;

  return (
    <section className="panel results-panel" aria-label="Calculated mix design results">
      <div className="panel-header">
        <div>
          <h2>Mix Design Results (per 1 m³)</h2>
          <p className="subtitle">
            {result.densityMethodUsed === 'absolute_volume'
              ? 'Method: Absolute volume (SG balance)'
              : 'Method: BRE wet density estimate'}
            {' • '}
            Governed by{' '}
            <strong className={result.governingFactor === 'durability' ? 'text-accent' : ''}>
              {result.governingFactor === 'durability' ? 'durability max w/c' : 'strength w/c'}
            </strong>
          </p>
        </div>
        <div className="action-row no-print">
          <button type="button" className="btn-secondary" onClick={onCopySummary}>
            {copied ? 'Copied!' : 'Copy summary'}
          </button>
          <button type="button" className="btn-primary" onClick={onPrint}>
            Print / PDF
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Target Mean f<sub>m</sub></span>
          <span className="kpi-value mono">{result.targetMeanStrengthMpa.toFixed(1)} <small>MPa</small></span>
          <span className="kpi-sub">f<sub>ck</sub> {result.input.fckMpa} + {result.marginMpa.toFixed(1)} margin</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Effective Free w/c</span>
          <span className="kpi-value mono">{result.effectiveWcAfterMinCement.toFixed(3)}</span>
          <span className="kpi-sub">
            {result.governingFactor === 'durability'
              ? `Cap: ${result.durabilityMaxWc.toFixed(2)} (req ${result.strengthWcRatio.toFixed(2)})`
              : `Strength req (cap ${result.durabilityMaxWc.toFixed(2)})`}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Mix Ratio (by mass)</span>
          <span className="kpi-value mono">
            1 : {result.ratioFineToCement.toFixed(2)} : {result.ratioCoarseToCement.toFixed(2)}
          </span>
          <span className="kpi-sub">Cement : Fine : Coarse (SSD)</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Wet Density (SSD)</span>
          <span className="kpi-value mono">{result.wetDensityEstimateKgM3.toFixed(0)} <small>kg/m³</small></span>
          <span className="kpi-sub">Raw yield: {result.volumes.yieldCheckPct.toFixed(2)}%</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Embodied CO₂ (A1–A3)</span>
          <span className="kpi-value mono">{result.totalCo2KgM3.toFixed(0)} <small>kg/m³</small></span>
          <span className="kpi-sub">
            Cement: {result.totalCo2KgM3 > 0 ? ((result.co2CementKgM3 / result.totalCo2KgM3) * 100).toFixed(0) : 0}%
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Est. Material Cost</span>
          <span className="kpi-value mono">HKD {result.totalCostHkdM3.toFixed(0)} <small>/m³</small></span>
          <span className="kpi-sub">Editable placeholder rates</span>
        </div>
      </div>

      {/* SSD vs Moisture-Corrected Batch Weights Table */}
      <div className="subpanel">
        <div className="subpanel-head">
          <h3>Batch Weights (SSD vs Moisture-Corrected Stockpile)</h3>
          <span className={`badge ${hasMoistureDelta ? 'badge-info' : 'badge-neutral'}`}>
            {hasMoistureDelta
              ? `Water adj: ${b.totalWaterAdjustmentKgM3 >= 0 ? '−' : '+'}${Math.abs(b.totalWaterAdjustmentKgM3).toFixed(1)} kg/m³`
              : 'At SSD (no moisture adj.)'}
          </span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Material</th>
                <th className="num">SSD (kg/m³)</th>
                <th className="num">Free Moisture</th>
                <th className="num">Batch Weight (kg/m³)</th>
                <th className="num">CO₂ (kg/m³)</th>
                <th className="num">Cost (HKD)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Cement (Class {result.input.cementClass})</td>
                <td className="num mono">{result.cementKgM3.toFixed(1)}</td>
                <td className="num muted">—</td>
                <td className="num mono"><strong>{result.cementKgM3.toFixed(1)}</strong></td>
                <td className="num mono">{result.co2CementKgM3.toFixed(1)}</td>
                <td className="num mono">{result.costCementHkdM3.toFixed(0)}</td>
              </tr>
              <tr>
                <td>Free / Mixing Water</td>
                <td className="num mono">{result.freeWaterKgM3.toFixed(1)}</td>
                <td className="num mono">
                  {b.totalWaterAdjustmentKgM3 >= 0 ? '−' : '+'}
                  {Math.abs(b.totalWaterAdjustmentKgM3).toFixed(1)} kg
                </td>
                <td className="num mono"><strong>{b.batchWaterKgM3.toFixed(1)}</strong></td>
                <td className="num mono">{result.co2WaterKgM3.toFixed(2)}</td>
                <td className="num mono">{result.costWaterHkdM3.toFixed(1)}</td>
              </tr>
              <tr>
                <td>Fine Aggregate ({result.fineAggPctUsed.toFixed(1)}%)</td>
                <td className="num mono">{result.fineAggKgM3.toFixed(1)}</td>
                <td className="num mono">
                  {b.fineFreeMoisturePct >= 0 ? '+' : ''}
                  {b.fineFreeMoisturePct.toFixed(2)}%
                </td>
                <td className="num mono"><strong>{b.batchFineKgM3.toFixed(1)}</strong></td>
                <td className="num mono">{result.co2FineKgM3.toFixed(1)}</td>
                <td className="num mono">{result.costFineHkdM3.toFixed(0)}</td>
              </tr>
              <tr>
                <td>Coarse Aggregate ({result.input.maxAggSizeMm} mm)</td>
                <td className="num mono">{result.coarseAggKgM3.toFixed(1)}</td>
                <td className="num mono">
                  {b.coarseFreeMoisturePct >= 0 ? '+' : ''}
                  {b.coarseFreeMoisturePct.toFixed(2)}%
                </td>
                <td className="num mono"><strong>{b.batchCoarseKgM3.toFixed(1)}</strong></td>
                <td className="num mono">{result.co2CoarseKgM3.toFixed(1)}</td>
                <td className="num mono">{result.costCoarseHkdM3.toFixed(0)}</td>
              </tr>
              <tr className="total-row">
                <td>Total</td>
                <td className="num mono">{result.wetDensityEstimateKgM3.toFixed(1)}</td>
                <td className="num muted">Net 0.0</td>
                <td className="num mono"><strong>{result.trialCheck.batchTotalMassKgM3.toFixed(1)}</strong></td>
                <td className="num mono"><strong>{result.totalCo2KgM3.toFixed(1)}</strong></td>
                <td className="num mono"><strong>{result.totalCostHkdM3.toFixed(0)}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Trial Mix Density / Yield Check (if entered) */}
      {result.trialCheck.actualWetDensityKgM3 !== undefined && (
        <div className="trial-box">
          <strong>Trial Batch Yield Check:</strong>{' '}
          Measured density {result.trialCheck.actualWetDensityKgM3.toFixed(0)} kg/m³ vs design{' '}
          {result.trialCheck.estimatedWetDensityKgM3.toFixed(0)} kg/m³ &rarr; relative yield{' '}
          <strong className="mono">{result.trialCheck.relativeYield?.toFixed(3)}</strong> ({result.trialCheck.note})
        </div>
      )}

      {/* Warnings & Diagnostic Checks */}
      <div className="warnings-list" aria-live="polite">
        <h3>Design Checks & Warnings ({result.warnings.length})</h3>
        {result.warnings.length === 0 ? (
          <div className="warn-item warn-ok">
            All DOE/BRE, HK cement cap, density, and moisture checks are within normal bounds.
          </div>
        ) : (
          result.warnings.map((w) => (
            <div key={w.id} className={`warn-item warn-${w.severity}`}>
              <span className="warn-badge">{w.severity.toUpperCase()}</span>
              <div>
                <strong>{w.title}</strong>
                <p>{w.detail}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
