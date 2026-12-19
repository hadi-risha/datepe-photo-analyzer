import { Crown } from 'lucide-react';
import { useState } from 'react';
import type { AnalyzeResponse } from '@shared/types';
import type { Picked } from '../lib/files';
import { ReportView, VerdictBadge } from './ReportView';

export function ComparisonView({ result, photos, demo }: { result: AnalyzeResponse; photos: Picked[]; demo: boolean }) {
  const [selected, setSelected] = useState(0);
  const comparison = result.comparison!;
  const report = result.reports[selected] ?? result.reports[0]!;

  return (
    <div className="stack-lg">
      <section className="card rec" aria-labelledby="rec-title">
        <h2 id="rec-title"><Crown size={20} aria-hidden="true" /> Your photos, best first</h2>
        <p className="rec-text">{comparison.recommendation}</p>
      </section>

      <ol className="rank" aria-label="Ranking, most likeable first">
        {comparison.order.map((o, i) => {
          const r = result.reports.find((x) => x.id === o.id)!;
          const url = photos[r.index]?.url;
          const active = i === selected;
          return (
            <li key={o.id}>
              <button type="button" className={`rank-card ${active ? 'is-active' : ''}`} aria-pressed={active} onClick={() => setSelected(i)}>
                <span className="rank-pos">#{o.rank}</span>
                {url && <img src={url} alt={`Photo ranked ${o.rank}: ${r.fileName}`} />}
                <span className="rank-body">
                  <span className="rank-score"><strong>{r.rating}</strong>/10</span>
                  <VerdictBadge verdict={r.verdict} blocked={r.safety.some((s) => s.severity === 'block')} />
                  <span className="rank-reason">{o.reason}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <h2 className="sr-only">Full report for photo ranked {selected + 1}</h2>
      <ReportView key={report.id} report={report} previewUrl={photos[report.index]?.url} demo={demo} />
    </div>
  );
}
