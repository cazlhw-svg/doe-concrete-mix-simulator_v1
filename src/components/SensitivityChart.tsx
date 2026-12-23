import type { MixResult } from '../lib/doe';

interface SensitivityChartProps {
  result: MixResult;
}

export function SensitivityChart({ result }: SensitivityChartProps) {
  const pts = result.sensitivityCurve;
  if (pts.length === 0) return null;

  // Chart 1: w/c ratio vs Compressive Strength (MPa)
  const W = 420;
  const H = 220;
  const pad = { top: 20, right: 20, bottom: 38, left: 48 };
  const iw = W - pad.left - pad.right;
  const ih = H - pad.top - pad.bottom;

  const minWc = 0.28;
  const maxWc = 0.80;
  const maxStrength = Math.max(85, Math.ceil(Math.max(...pts.map((p) => p.strengthMpa)) / 10) * 10);

  const sx = (wc: number) => pad.left + ((wc - minWc) / (maxWc - minWc)) * iw;
  const sy = (str: number) => pad.top + ih - (Math.min(str, maxStrength) / maxStrength) * ih;

  const strengthPath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.wc).toFixed(1)} ${sy(p.strengthMpa).toFixed(1)}`)
    .join(' ');

  const curWcX = sx(Math.max(minWc, Math.min(maxWc, result.effectiveWcAfterMinCement)));
  const curStrY = sy(result.estimatedStrengthAtGoverningWcMpa);
  const durCapX = sx(Math.max(minWc, Math.min(maxWc, result.durabilityMaxWc)));

  // Chart 2: Cement content (kg/m³) vs Embodied CO₂ (left) & Cost (right)
  const minC = Math.floor(Math.min(...pts.map((p) => p.cementKgM3)) / 50) * 50;
  const maxC = Math.ceil(Math.max(...pts.map((p) => p.cementKgM3)) / 50) * 50;
  const maxCo2 = Math.max(400, Math.ceil(Math.max(...pts.map((p) => p.co2KgM3)) / 100) * 100);
  const maxCost = Math.max(600, Math.ceil(Math.max(...pts.map((p) => p.costHkdM3)) / 100) * 100);

  const cx = (c: number) => pad.left + ((c - minC) / Math.max(1, maxC - minC)) * iw;
  const cyCo2 = (co2: number) => pad.top + ih - (Math.min(co2, maxCo2) / maxCo2) * ih;
  const cyCost = (cost: number) => pad.top + ih - (Math.min(cost, maxCost) / maxCost) * ih;

  const sortedByC = [...pts].sort((a, b) => a.cementKgM3 - b.cementKgM3);
  const co2Path = sortedByC
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${cx(p.cementKgM3).toFixed(1)} ${cyCo2(p.co2KgM3).toFixed(1)}`)
    .join(' ');
  const costPath = sortedByC
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${cx(p.cementKgM3).toFixed(1)} ${cyCost(p.costHkdM3).toFixed(1)}`)
    .join(' ');

  const curCX = cx(Math.max(minC, Math.min(maxC, result.cementKgM3)));
  const curCo2Y = cyCo2(result.totalCo2KgM3);
  const curCostY = cyCost(result.totalCostHkdM3);

  return (
    <section className="panel sensitivity-panel" aria-label="Sensitivity charts">
      <div className="panel-header">
        <div>
          <h2>Sensitivity Analysis</h2>
          <p className="subtitle">
            Abrams-law surrogate anchored at BRE Table 2 (w/c = 0.50) &bull; fixed W = {result.freeWaterKgM3.toFixed(0)} kg/m³
          </p>
        </div>
      </div>

      <div className="chart-grid">
        {/* Chart 1: Strength vs w/c */}
        <figure className="chart-card">
          <figcaption>Strength vs Free w/c Ratio</figcaption>
          <svg viewBox={`0 0 ${W} ${H}`} className="svg-chart" role="img" aria-label="Compressive strength versus free water-cement ratio curve">
            {/* Horizontal gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const val = Math.round(maxStrength * t);
              const y = sy(val);
              return (
                <g key={t}>
                  <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke="#e2e7ec" strokeWidth="1" />
                  <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-tick">
                    {val}
                  </text>
                </g>
              );
            })}
            {/* X ticks */}
            {[0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map((wc) => (
              <g key={wc}>
                <line x1={sx(wc)} y1={pad.top} x2={sx(wc)} y2={pad.top + ih} stroke="#f0f3f6" strokeWidth="1" />
                <text x={sx(wc)} y={H - 18} textAnchor="middle" className="chart-tick">
                  {wc.toFixed(1)}
                </text>
              </g>
            ))}

            {/* Durability max w/c vertical dashed line */}
            {result.durabilityMaxWc >= minWc && result.durabilityMaxWc <= maxWc && (
              <g>
                <line
                  x1={durCapX}
                  y1={pad.top}
                  x2={durCapX}
                  y2={pad.top + ih}
                  stroke="#c83e3b"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <text x={durCapX + 4} y={pad.top + 12} className="chart-annot-red">
                  max w/c {result.durabilityMaxWc.toFixed(2)}
                </text>
              </g>
            )}

            {/* Target fm horizontal dashed line */}
            {result.targetMeanStrengthMpa <= maxStrength && (
              <line
                x1={pad.left}
                y1={sy(result.targetMeanStrengthMpa)}
                x2={W - pad.right}
                y2={sy(result.targetMeanStrengthMpa)}
                stroke="#0b7a75"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
            )}

            {/* Curve */}
            <path d={strengthPath} fill="none" stroke="#1e4e79" strokeWidth="2.5" strokeLinecap="round" />

            {/* Anchor point at w/c = 0.50 (BRE Table 2) */}
            <circle cx={sx(0.5)} cy={sy(result.strengthAtWc050Mpa)} r="4" fill="#ffffff" stroke="#1e4e79" strokeWidth="2" />

            {/* Current operating point */}
            <circle cx={curWcX} cy={curStrY} r="5.5" fill="#d97d2d" stroke="#ffffff" strokeWidth="2" />

            {/* Axis labels */}
            <text x={pad.left + iw / 2} y={H - 3} textAnchor="middle" className="chart-label">
              Free w/c ratio
            </text>
            <text
              x={14}
              y={pad.top + ih / 2}
              textAnchor="middle"
              transform={`rotate(-90 14 ${pad.top + ih / 2})`}
              className="chart-label"
            >
              Strength (MPa)
            </text>
          </svg>
          <div className="chart-legend">
            <span><i className="dot dot-blue" /> Surrogate curve</span>
            <span><i className="dot dot-hollow" /> Table 2 anchor (0.50)</span>
            <span><i className="dot dot-orange" /> Current design</span>
            <span><i className="dash dash-red" /> Durability cap</span>
          </div>
        </figure>

        {/* Chart 2: Cement vs CO2 & Cost */}
        <figure className="chart-card">
          <figcaption>Cement Content vs CO₂ &amp; Est. Cost</figcaption>
          <svg viewBox={`0 0 ${W} ${H}`} className="svg-chart" role="img" aria-label="Embodied CO2 and estimated cost versus cement content">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const val = Math.round(maxCo2 * t);
              const y = cyCo2(val);
              return (
                <g key={t}>
                  <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke="#e2e7ec" strokeWidth="1" />
                  <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-tick">
                    {val}
                  </text>
                </g>
              );
            })}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const cVal = Math.round(minC + (maxC - minC) * t);
              return (
                <text key={t} x={cx(cVal)} y={H - 18} textAnchor="middle" className="chart-tick">
                  {cVal}
                </text>
              );
            })}

            {/* HK 450 & 550 markers */}
            {450 >= minC && 450 <= maxC && (
              <g>
                <line x1={cx(450)} y1={pad.top} x2={cx(450)} y2={pad.top + ih} stroke="#c88a1e" strokeWidth="1.2" strokeDasharray="3 3" />
                <text x={cx(450) - 3} y={pad.top + 11} textAnchor="end" className="chart-annot-amber">450</text>
              </g>
            )}
            {550 >= minC && 550 <= maxC && (
              <g>
                <line x1={cx(550)} y1={pad.top} x2={cx(550)} y2={pad.top + ih} stroke="#c83e3b" strokeWidth="1.2" strokeDasharray="3 3" />
                <text x={cx(550) - 3} y={pad.top + 22} textAnchor="end" className="chart-annot-red">550</text>
              </g>
            )}

            <path d={co2Path} fill="none" stroke="#0b7a75" strokeWidth="2.4" strokeLinecap="round" />
            <path d={costPath} fill="none" stroke="#6c5ce7" strokeWidth="2" strokeDasharray="6 3" strokeLinecap="round" />

            <circle cx={curCX} cy={curCo2Y} r="5" fill="#0b7a75" stroke="#fff" strokeWidth="1.8" />
            <circle cx={curCX} cy={curCostY} r="4.5" fill="#6c5ce7" stroke="#fff" strokeWidth="1.6" />

            <text x={pad.left + iw / 2} y={H - 3} textAnchor="middle" className="chart-label">
              Cement content (kg/m³)
            </text>
            <text
              x={14}
              y={pad.top + ih / 2}
              textAnchor="middle"
              transform={`rotate(-90 14 ${pad.top + ih / 2})`}
              className="chart-label"
            >
              CO₂ (kg/m³) / Cost
            </text>
          </svg>
          <div className="chart-legend">
            <span><i className="dot dot-teal" /> CO₂ (max {maxCo2})</span>
            <span><i className="dash dash-purple" /> HKD Cost (max {maxCost})</span>
            <span><i className="dash dash-amber" /> 450 cap</span>
            <span><i className="dash dash-red" /> 550 cap</span>
          </div>
        </figure>
      </div>
    </section>
  );
}
