import { BIBLIOGRAPHY, DATA_GAPS_AND_CONFLICTS } from '../data/doeTables';

export function CreditsPanel() {
  const categories = [
    'Standard / Guide',
    'Peer-Reviewed Paper (Consensus Pack)',
    'Microstructure & Visual Inspiration',
  ] as const;

  return (
    <section className="panel credits-panel" aria-label="Sources, credits, and copyright notices">
      <div className="panel-header">
        <div>
          <h2>Sources, Credits &amp; Bibliography</h2>
          <p className="subtitle">
            Every constant, summarised table, and surrogate curve is traced to its primary standard,
            peer-reviewed paper, or explicit user assumption.
          </p>
        </div>
        <span className="badge badge-neutral">{BIBLIOGRAPHY.length} citations</span>
      </div>

      {/* Gaps, Conflicts & Copyright Notices */}
      <div className="gaps-grid">
        {DATA_GAPS_AND_CONFLICTS.map((item) => (
          <div key={item.title} className={`gap-card gap-${item.kind.toLowerCase()}`}>
            <span className="gap-kind">{item.kind}</span>
            <h4>{item.title}</h4>
            <p>{item.detail}</p>
          </div>
        ))}
      </div>

      {/* Categorised APA Bibliography */}
      {categories.map((cat) => {
        const entries = BIBLIOGRAPHY.filter((b) => b.category === cat);
        return (
          <div key={cat} className="bib-section">
            <h3>{cat} ({entries.length})</h3>
            <ol className="bib-list">
              {entries.map((entry) => (
                <li key={entry.id} className="bib-item">
                  <div className="bib-citation">
                    {entry.citation}{' '}
                    {entry.doiOrUrl && (
                      <a
                        href={entry.doiOrUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bib-link"
                      >
                        {entry.doiOrUrl}
                      </a>
                    )}
                  </div>
                  <div className="bib-meta">
                    <span className="bib-status">{entry.safeStatus}</span>
                    <span>{entry.usageNote}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </section>
  );
}
