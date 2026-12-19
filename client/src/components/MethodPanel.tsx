import { ChevronDown, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type { RubricInfo } from '@shared/types';
import { fetchRubric } from '../lib/api';

export function MethodPanel() {
  const [rubric, setRubric] = useState<RubricInfo | null>(null);
  const [failed, setFailed] = useState(false);

  const onToggle = (e: React.SyntheticEvent<HTMLDetailsElement>) => {
    if ((e.currentTarget as HTMLDetailsElement).open && !rubric) fetchRubric().then(setRubric).catch(() => setFailed(true));
  };

  return (
    <details className="card method" onToggle={onToggle}>
      <summary>
        <ShieldCheck size={20} aria-hidden="true" />
        <span>How we score, and how we keep it fair</span>
        <ChevronDown className="chev" size={18} aria-hidden="true" />
      </summary>
      {failed && <p className="muted">Could not load the scoring method.</p>}
      {!rubric && !failed && <p className="muted">Loading…</p>}
      {rubric && (
        <div className="method-body">
          <p>
            The AI only <em>describes</em> what it sees (for example "soft even light" or "face partly hidden"). It never gives a score. Our own rules turn those facts, plus measurements taken from the pixels, into points that add up to 10.
          </p>
          <table className="weights">
            <caption>Scoring factors (rubric v{rubric.version})</caption>
            <thead><tr><th scope="col">Factor</th><th scope="col">Points</th><th scope="col">What it looks at</th></tr></thead>
            <tbody>{rubric.factors.map((f) => <tr key={f.id}><th scope="row">{f.label}</th><td>{f.maxPoints.toFixed(1)}</td><td>{f.description}</td></tr>)}</tbody>
          </table>
          <h3>Hard rules</h3>
          <p className="muted">Some problems cannot be outweighed by good lighting, so they limit the highest possible score.</p>
          <ul className="plain">{rubric.caps.map((c) => <li key={c.label}><strong>{c.label}</strong> (max {c.maxScore}/10): {c.reason}</li>)}</ul>
          <h3>Fairness</h3>
          <ul className="plain">{rubric.fairness.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      )}
    </details>
  );
}
