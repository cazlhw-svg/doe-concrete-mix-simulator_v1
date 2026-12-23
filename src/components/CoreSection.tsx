import { useEffect, useMemo, useRef } from 'react';
import type { MixResult } from '../lib/doe';
import { generateParticleScene } from '../lib/particles';

interface CoreSectionProps {
  result: MixResult;
  onReseed: () => void;
}

export function CoreSection({ result, onReseed }: CoreSectionProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animRef = useRef<number | null>(null);
  const currentPasteAlphaRef = useRef<number>(0.4);

  const scene = useMemo(
    () =>
      generateParticleScene(
        result.volumes,
        result.input.maxAggSizeMm,
        result.input.coarseAggType,
        result.input.seed,
      ),
    [
      result.volumes.cementFrac,
      result.volumes.waterFrac,
      result.volumes.fineAggFrac,
      result.volumes.coarseAggFrac,
      result.volumes.airFrac,
      result.input.maxAggSizeMm,
      result.input.coarseAggType,
      result.input.seed,
    ],
  );

  // Smooth opacity transition for cement paste + crisp HiDPI drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const targetAlpha = scene.cementPasteOpacity;
    let frameCount = 0;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssSize = Math.max(260, Math.min(440, canvas.parentElement?.clientWidth ?? 360));
      if (canvas.width !== Math.round(cssSize * dpr) || canvas.height !== Math.round(cssSize * dpr)) {
        canvas.width = Math.round(cssSize * dpr);
        canvas.height = Math.round(cssSize * dpr);
        canvas.style.width = `${cssSize}px`;
        canvas.style.height = `${cssSize}px`;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const size = cssSize;

      // Smoothly interpolate paste alpha toward target
      const diff = targetAlpha - currentPasteAlphaRef.current;
      currentPasteAlphaRef.current += Math.abs(diff) < 0.004 ? diff : diff * 0.22;
      const pasteAlpha = currentPasteAlphaRef.current;

      // 1. Neutral concrete matrix base
      ctx.fillStyle = '#edf0f2';
      ctx.fillRect(0, 0, size, size);

      // 2. Cement paste background cloud (opacity scales directly with cement volume fraction)
      const grad = ctx.createRadialGradient(
        size * 0.45,
        size * 0.35,
        size * 0.05,
        size * 0.5,
        size * 0.5,
        size * 0.78,
      );
      grad.addColorStop(0, `rgba(90, 102, 114, ${Math.min(0.86, pasteAlpha * 1.15).toFixed(3)})`);
      grad.addColorStop(0.6, `rgba(104, 116, 128, ${pasteAlpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(74, 85, 96, ${Math.min(0.9, pasteAlpha * 1.08).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Subtle hydration speckle inside cement paste
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.08 + pasteAlpha * 0.1).toFixed(3)})`;
      const grid = 24;
      for (let gx = 0; gx < grid; gx++) {
        for (let gy = 0; gy < grid; gy++) {
          if ((gx * 7 + gy * 13 + result.input.seed) % 5 === 0) {
            ctx.fillRect((gx / grid) * size + 2, (gy / grid) * size + 2, 1.5, 1.5);
          }
        }
      }

      // 3. Water film dots (blue, count proportional to water volume fraction)
      for (const w of scene.water) {
        const x = w.cx * size;
        const y = w.cy * size;
        const r = Math.max(1.2, w.r * size);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle =
          w.shade > 0.45 ? 'rgba(37, 130, 214, 0.72)' : 'rgba(56, 168, 232, 0.56)';
        ctx.fill();
      }

      // 4. Fine aggregate grains (orange-amber sand particles)
      for (const f of scene.fine) {
        const x = f.cx * size;
        const y = f.cy * size;
        const r = Math.max(1.4, f.r * size);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = f.shade > 0.5 ? '#e08b3e' : '#c96f24';
        ctx.fill();
        ctx.strokeStyle = 'rgba(110, 56, 12, 0.35)';
        ctx.lineWidth = 0.4;
        ctx.stroke();
      }

      // 5. Coarse aggregate irregular polygons (angular for crushed, rounded for uncrushed)
      for (const p of scene.coarse) {
        const x = p.cx * size;
        const y = p.cy * size;
        const rad = p.radius * size;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.rotation);
        ctx.beginPath();
        p.vertices.forEach((v, idx) => {
          const px = Math.cos(v.angle) * v.dist * rad;
          const py = Math.sin(v.angle) * v.dist * rad;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();

        // Distinct granite/gravel shade palette
        const gBase = p.crushed ? 82 : 112;
        const tone = Math.round(gBase + p.shade * 46);
        ctx.fillStyle = p.crushed
          ? `rgb(${tone}, ${tone + 4}, ${tone + 8})`
          : `rgb(${tone + 14}, ${tone + 6}, ${tone - 6})`;
        ctx.fill();
        ctx.strokeStyle = 'rgba(30, 36, 42, 0.58)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Light highlight edge for tactile depth
        ctx.beginPath();
        const v0 = p.vertices[0];
        const v1 = p.vertices[1];
        if (v0 && v1) {
          ctx.moveTo(Math.cos(v0.angle) * v0.dist * rad * 0.72, Math.sin(v0.angle) * v0.dist * rad * 0.72);
          ctx.lineTo(Math.cos(v1.angle) * v1.dist * rad * 0.72, Math.sin(v1.angle) * v1.dist * rad * 0.72);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6. Entrapped air voids (crisp red-ringed white bubbles)
      for (const a of scene.air) {
        const x = a.cx * size;
        const y = a.cy * size;
        const r = Math.max(2.0, a.r * size);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.fill();
        ctx.strokeStyle = '#c83e3b';
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }

      // 7. Outer engineering frame + scale bar (100 mm inside 250 mm window)
      ctx.strokeStyle = 'rgba(25, 36, 48, 0.65)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, size - 2, size - 2);

      const barPx = (100 / 250) * size;
      const bx = 12;
      const by = size - 16;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.fillRect(bx - 5, by - 14, barPx + 10, 22);
      ctx.strokeStyle = '#192430';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx, by - 4);
      ctx.lineTo(bx, by + 2);
      ctx.lineTo(bx + barPx, by + 2);
      ctx.lineTo(bx + barPx, by - 4);
      ctx.stroke();
      ctx.fillStyle = '#192430';
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('100 mm', bx + barPx / 2 - 20, by - 2);

      frameCount++;
      if (Math.abs(targetAlpha - currentPasteAlphaRef.current) >= 0.004 && frameCount < 25) {
        animRef.current = window.requestAnimationFrame(render);
      }
    };

    animRef.current = window.requestAnimationFrame(render);
    return () => {
      if (animRef.current !== null) window.cancelAnimationFrame(animRef.current);
    };
  }, [scene, result.input.seed]);

  const v = result.volumes;
  const phases = [
    {
      id: 'coarse',
      label: `Coarse Aggregate (${result.input.maxAggSizeMm} mm ${result.input.coarseAggType})`,
      symbol: '▲',
      color: '#5c6670',
      kg: result.coarseAggKgM3,
      pct: v.coarseAggFrac * 100,
      m3: v.coarseAggM3,
      count: `${scene.targetCounts.coarse} stones`,
    },
    {
      id: 'fine',
      label: 'Fine Aggregate (Sand)',
      symbol: '●',
      color: '#d97d2d',
      kg: result.fineAggKgM3,
      pct: v.fineAggFrac * 100,
      m3: v.fineAggM3,
      count: `${scene.targetCounts.fine} grains`,
    },
    {
      id: 'cement',
      label: `Cement Paste (Class ${result.input.cementClass})`,
      symbol: '▦',
      color: '#6b7785',
      kg: result.cementKgM3,
      pct: v.cementFrac * 100,
      m3: v.cementM3,
      count: `opacity ${(scene.cementPasteOpacity * 100).toFixed(0)}%`,
    },
    {
      id: 'water',
      label: 'Free Water',
      symbol: '◆',
      color: '#2882d6',
      kg: result.freeWaterKgM3,
      pct: v.waterFrac * 100,
      m3: v.waterM3,
      count: `${scene.targetCounts.water} drops`,
    },
    {
      id: 'air',
      label: 'Entrapped Air',
      symbol: '○',
      color: '#c83e3b',
      kg: 0,
      pct: v.airFrac * 100,
      m3: v.airM3,
      count: `${scene.targetCounts.air} voids`,
    },
  ];

  return (
    <section className="panel core-panel" aria-label="Live 1 cubic metre concrete core simulation">
      <div className="panel-header">
        <div>
          <h2>Live 1 m³ Core Section</h2>
          <p className="subtitle">{scene.viewportScaleLabel} &bull; deterministic seeded geometry</p>
        </div>
        <button type="button" className="btn-secondary no-print" onClick={onReseed}>
          New seed
        </button>
      </div>

      <div className="core-layout">
        <div className="canvas-wrap">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`Concrete cross-section showing ${phases
              .map((p) => `${p.label} ${p.pct.toFixed(1)}%`)
              .join(', ')}`}
          />
          <div className="canvas-caption">
            <span>w/c = <strong>{result.effectiveWcAfterMinCement.toFixed(3)}</strong></span>
            <span>D<sub>max</sub> = <strong>{result.input.maxAggSizeMm} mm</strong></span>
            <span>Yield = <strong>{v.yieldCheckPct.toFixed(2)}%</strong></span>
          </div>
        </div>

        {/* Stacked 1.00 m³ Volume Bar beside core section */}
        <div className="vol-bar-col" aria-label="Normalized 1 cubic metre stacked volume bar">
          <div className="vol-bar-title">1.00 m³<br />Volume</div>
          <div className="vol-bar-track">
            {phases.map((p) => (
              <div
                key={p.id}
                className={`vol-seg vol-${p.id}`}
                style={{
                  height: `${Math.max(0, p.pct)}%`,
                  backgroundColor: p.id === 'air' ? '#fff' : p.color,
                  border: p.id === 'air' ? '2px dashed #c83e3b' : undefined,
                }}
                title={`${p.label}: ${p.pct.toFixed(1)}% (${p.m3.toFixed(3)} m³)`}
              >
                {p.pct >= 7 && <span className="vol-seg-label">{p.pct.toFixed(0)}%</span>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Non-colour-only legend (shape symbol + pattern + label + kg/m³ + vol%) */}
      <div className="legend-table-wrap">
        <table className="legend-table">
          <thead>
            <tr>
              <th>Constituent</th>
              <th className="num">SSD Mass (kg/m³)</th>
              <th className="num">Volume (m³)</th>
              <th className="num">Vol %</th>
              <th className="num">Visual Scaling</th>
            </tr>
          </thead>
          <tbody>
            {phases.map((p) => (
              <tr key={p.id}>
                <td>
                  <span
                    className={`legend-swatch swatch-${p.id}`}
                    aria-hidden="true"
                    style={{
                      backgroundColor: p.id === 'air' ? '#ffffff' : p.color,
                      borderColor: p.id === 'air' ? '#c83e3b' : 'rgba(0,0,0,0.2)',
                    }}
                  >
                    {p.symbol}
                  </span>
                  {p.label}
                </td>
                <td className="num mono">{p.id === 'air' ? '—' : p.kg.toFixed(1)}</td>
                <td className="num mono">{p.m3.toFixed(3)}</td>
                <td className="num mono"><strong>{p.pct.toFixed(1)}%</strong></td>
                <td className="num muted">{p.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
