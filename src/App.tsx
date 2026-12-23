import { useMemo, useState } from 'react';
import { PRESETS, type MixInput } from './data/doeTables';
import { calculateMix, parseImportedPresetJson } from './lib/doe';
import { InputPanel } from './components/InputPanel';
import { CoreSection } from './components/CoreSection';
import { ResultsPanel } from './components/ResultsPanel';
import { AuditTrail } from './components/AuditTrail';
import { SensitivityChart } from './components/SensitivityChart';
import { CreditsPanel } from './components/CreditsPanel';
import { LimitationsBox } from './components/LimitationsBox';

type ActiveTab = 'overview' | 'audit' | 'credits';

export function App() {
  const [input, setInput] = useState<MixInput>(PRESETS[0]!.input);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const result = useMemo(() => calculateMix(input), [input]);

  const handlePatch = (patch: Partial<MixInput>) => {
    setImportError(null);
    setInput((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectPreset = (presetId: string) => {
    const found = PRESETS.find((p) => p.id === presetId);
    if (found) {
      setImportError(null);
      setInput({ ...found.input });
    }
  };

  const handleReseed = () => {
    setInput((prev) => ({ ...prev, seed: (prev.seed + 7919) % 100000000 }));
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopySummary = async () => {
    const lines = [
      'DOE/BRE Concrete Mix Design Summary (1 m³ — Educational Simulator)',
      `Strength: fck = ${result.input.fckMpa} MPa, s = ${result.input.stdDevMpa} MPa, k = ${result.input.kFactor} -> fm = ${result.targetMeanStrengthMpa.toFixed(2)} MPa`,
      `Exposure: ${result.input.exposureClass} (max w/c ${result.durabilityMaxWc.toFixed(2)}, min cement ${result.durabilityMinCementKgM3} kg/m³)`,
      `Governing w/c: ${result.effectiveWcAfterMinCement.toFixed(3)} (${result.governingFactor})`,
      `Slump: ${result.input.slumpMm} mm (${result.slumpBand.label}) | Dmax: ${result.input.maxAggSizeMm} mm`,
      `SSD Mix (kg/m³): Cement ${result.cementKgM3.toFixed(1)}, Water ${result.freeWaterKgM3.toFixed(1)}, Fine ${result.fineAggKgM3.toFixed(1)}, Coarse ${result.coarseAggKgM3.toFixed(1)}`,
      `Batch Mix (kg/m³): Cement ${result.cementKgM3.toFixed(1)}, Water ${result.batching.batchWaterKgM3.toFixed(1)}, Fine ${result.batching.batchFineKgM3.toFixed(1)}, Coarse ${result.batching.batchCoarseKgM3.toFixed(1)}`,
      `Ratio (by mass): 1 : ${result.ratioFineToCement.toFixed(2)} : ${result.ratioCoarseToCement.toFixed(2)} (w/c ${result.ratioWaterToCement.toFixed(3)})`,
      `Wet density (SSD): ${result.wetDensityEstimateKgM3.toFixed(0)} kg/m³ | Yield: ${result.volumes.yieldCheckPct.toFixed(2)}%`,
      `Est. CO2 (A1-A3, ICE midpoint): ${result.totalCo2KgM3.toFixed(1)} kgCO2e/m³ | Est. Cost (editable): HKD ${result.totalCostHkdM3.toFixed(0)}/m³`,
      'NOTE: Educational tool only — verify with official standards & trial mixes before construction.',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(result.input, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `doe-mix-${result.input.presetId ?? `c${result.input.fckMpa}`}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (text: string) => {
    if (text === '__OVERSIZE__') {
      setImportError('File exceeds 16 KB limit.');
      return;
    }
    const parsed = parseImportedPresetJson(text, input);
    if (!parsed.ok) {
      setImportError(parsed.error);
      return;
    }
    setImportError(null);
    setInput(parsed.input);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">1m³</div>
          <div>
            <h1>DOE/BRE Concrete Mix Design Simulator</h1>
            <p className="brand-sub">
              Interactive 1 m³ core visualisation &bull; mathematically auditable &bull; PolyU Civil Engineering portfolio
            </p>
          </div>
        </div>
        <nav className="tab-nav no-print" aria-label="View sections">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            Simulator &amp; Charts
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            Audit Trail
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'credits' ? 'active' : ''}`}
            onClick={() => setActiveTab('credits')}
          >
            Credits &amp; Sources
          </button>
        </nav>
      </header>

      <LimitationsBox />

      <main className="workspace">
        <InputPanel
          input={input}
          estimatedFinePct={result.fineAggPctEstimated}
          onChange={handlePatch}
          onSelectPreset={handleSelectPreset}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          importError={importError}
        />

        <div className="main-col">
          {activeTab === 'overview' && (
            <>
              <div className="top-viz-grid">
                <CoreSection result={result} onReseed={handleReseed} />
                <ResultsPanel
                  result={result}
                  onPrint={handlePrint}
                  onCopySummary={handleCopySummary}
                  copied={copied}
                />
              </div>
              <SensitivityChart result={result} />
              <div className="print-only">
                <AuditTrail result={result} />
              </div>
            </>
          )}

          {activeTab === 'audit' && <AuditTrail result={result} />}
          {activeTab === 'credits' && <CreditsPanel />}
        </div>
      </main>

      <footer className="footer">
        <span>
          Client-side static web app &bull; Zero backend / tracking / external scripts &bull; Built with React, TypeScript &amp; Vitest
        </span>
        <span className="no-print">
          <button type="button" className="link-btn" onClick={() => setActiveTab('credits')}>
            View full APA bibliography ({17 + 6 + 2} sources)
          </button>
        </span>
      </footer>
    </div>
  );
}

export default App;
