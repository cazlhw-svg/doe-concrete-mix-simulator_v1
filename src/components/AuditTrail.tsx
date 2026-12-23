import type { MixResult } from '../lib/doe';

interface AuditTrailProps {
  result: MixResult;
}

const SOURCE_BADGE_LABELS: Record<string, string> = {
  standard_summary: 'Standard summary',
  paper_estimate: 'Paper value',
  estimated_model: 'Estimated surrogate',
  user_assumption: 'User assumption',
};

export function AuditTrail({ result }: AuditTrailProps) {
  return (
    <section className="panel audit-panel" aria-label="Step-by-step calculation audit trail">
      <div className="panel-header">
        <div>
          <h2>Calculation Audit Trail</h2>
          <p className="subtitle">
            Every DOE/BRE stage shows its formula, live substituted values, and source attribution.
          </p>
        </div>
        <span className="badge badge-neutral">{result.auditTrail.length} steps</span>
      </div>

      <ol className="audit-list">
        {result.auditTrail.map((step) => (
          <li key={step.stepNumber} className="audit-step">
            <div className="audit-num" aria-hidden="true">
              {step.stepNumber}
            </div>
            <div className="audit-body">
              <div className="audit-top">
                <h3>{step.title}</h3>
                <span className={`src-badge src-${step.sourceType}`}>
                  {SOURCE_BADGE_LABELS[step.sourceType] ?? step.sourceType}
                </span>
              </div>
              <div className="audit-formula mono">{step.formula}</div>
              <div className="audit-sub mono">= {step.substitution}</div>
              <div className="audit-res">
                &rArr; <strong>{step.resultText}</strong>
              </div>
              <div className="audit-meta">
                <span>Source: {step.sourceRef}</span>
                {step.note && <span className="audit-note">{step.note}</span>}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
