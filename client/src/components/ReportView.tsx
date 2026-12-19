import { AlertTriangle, ArrowRight, Check, CircleAlert, Info, ShieldAlert, TrendingUp, XCircle } from 'lucide-react';
import type { FactorResult, PhotoReport, Verdict } from '@shared/types';
import { ScoreRing } from './ScoreRing';

const VERDICT_LABEL: Record<Verdict, string> = { suitable: 'Suitable', needs_work: 'Usable, needs work', not_suitable: 'Not suitable' };
const VERDICT_ICON = { suitable: Check, needs_work: AlertTriangle, not_suitable: XCircle } as const;

export function VerdictBadge({ verdict, blocked }: { verdict: Verdict; blocked?: boolean }) {
  const Icon = VERDICT_ICON[verdict];
  return (
    <span className={`badge badge-${verdict}`}>
      <Icon size={15} aria-hidden="true" />
      {blocked ? 'Do not use' : VERDICT_LABEL[verdict]}
    </span>
  );
}

function FactorRow({ f }: { f: FactorResult }) {
  const pct = (f.points / f.maxPoints) * 100;
  const lost = f.maxPoints - f.points;
  return (
    <li className={`factor factor-${f.status}`}>
      <div className="factor-head">
        <span className="factor-name">{f.label}</span>
        <span className="factor-pts">
          {f.points.toFixed(1)}<span className="muted"> / {f.maxPoints.toFixed(1)}</span>
        </span>
      </div>
      <div className="meter" role="img" aria-label={`${f.label}: ${f.points.toFixed(1)} of ${f.maxPoints.toFixed(1)} points`}><span style={{ width: `${pct}%` }} /></div>
      <p className="factor-text">{f.finding}</p>
      {f.evidence && <p className="factor-ev"><span>In this photo:</span> {f.evidence}</p>}
      {lost >= 0.15 && <p className="factor-lost">−{lost.toFixed(1)} points</p>}
    </li>
  );
}

export function ReportView({ report, previewUrl, demo }: { report: PhotoReport; previewUrl?: string; demo: boolean }) {
  const blocked = report.safety.some((s) => s.severity === 'block');
  const lowest = report.factors.length ? [...report.factors].sort((a, b) => b.maxPoints - b.points - (a.maxPoints - a.points))[0] : undefined;

  return (
    <article className="report" aria-label={`Report for ${report.fileName}`}>
      {demo && <p className="alert alert-warn"><Info size={16} aria-hidden="true" /> Demo mode: no AI looked at this photo, so these numbers are placeholders. Set a GEMINI_API_KEY on the server for real analysis.</p>}

      {report.safety.length > 0 && (
        <div className="stack">
          {report.safety.map((s) => (
            <p key={s.id} className={`alert ${s.severity === 'block' ? 'alert-bad' : 'alert-warn'}`} role="alert">
              <ShieldAlert size={16} aria-hidden="true" /> <span><strong>{s.label}.</strong> {s.message}</span>
            </p>
          ))}
        </div>
      )}

      <div className="card verdict-card">
        {previewUrl && <img className="verdict-photo" src={previewUrl} alt={`Your photo: ${report.fileName}`} />}
        <div className="verdict-main">
          <VerdictBadge verdict={report.verdict} blocked={blocked} />
          <h2 className="verdict-title">{report.headline}</h2>
          <p className="verdict-summary">{report.summary}</p>
        </div>
        <div className="verdict-score">
          <ScoreRing score={report.score} rating={report.rating} verdict={report.verdict} />
          <p className="muted small">Likeability of the photo, not of you</p>
        </div>
      </div>

      {(report.strengths.length > 0 || report.weaknesses.length > 0) && (
        <div className="two-col">
          <section className="card" aria-labelledby={`s-${report.id}`}>
            <h3 id={`s-${report.id}`} className="h-good"><Check size={18} aria-hidden="true" /> What is working</h3>
            {report.strengths.length ? <ul className="plain">{report.strengths.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="muted">Nothing stands out yet. The tips below show where to start.</p>}
          </section>
          <section className="card" aria-labelledby={`w-${report.id}`}>
            <h3 id={`w-${report.id}`} className="h-bad"><CircleAlert size={18} aria-hidden="true" /> What is holding it back</h3>
            {report.weaknesses.length ? <ul className="plain">{report.weaknesses.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="muted">No clear weaknesses. This photo is in great shape.</p>}
          </section>
        </div>
      )}

      {report.factors.length > 0 && (
        <section className="card" aria-labelledby={`b-${report.id}`}>
          <h3 id={`b-${report.id}`}>Why {report.rating}/10{lowest && report.score < 9.5 ? ` and not higher` : ''}</h3>
          <p className="muted">Every point below comes from a fixed rubric. The factors add up to {report.score.toFixed(1)}{report.caps.some((c) => c.maxScore < report.factors.reduce((s, f) => s + f.points, 0)) ? ', then a hard rule limits the final score' : ''}.</p>
          <ul className="factors">{report.factors.map((f) => <FactorRow key={f.id} f={f} />)}</ul>
          {report.caps.length > 0 && (
            <div className="caps">
              <h4>Hard rules that apply</h4>
              <ul className="plain">{report.caps.map((c) => <li key={c.id}><strong>{c.label}</strong>: the score cannot go above {c.maxScore}/10. {c.reason}</li>)}</ul>
            </div>
          )}
        </section>
      )}

      {report.improvements.length > 0 && (
        <section className="card" aria-labelledby={`i-${report.id}`}>
          <h3 id={`i-${report.id}`}><TrendingUp size={18} aria-hidden="true" /> How to raise it</h3>
          <p className="path" aria-label={`Estimated: from ${report.rating} to about ${Math.round(report.projectedScore)} out of 10`}>
            <strong>{report.rating}</strong><ArrowRight size={16} aria-hidden="true" /><strong className="path-to">≈ {Math.round(report.projectedScore)}</strong>
            <span className="muted"> out of 10 if you do these well. Estimates come from re-scoring the photo with each fix applied.</span>
          </p>
          <ol className="tips">
            {report.improvements.map((t) => (
              <li key={t.id} className="tip">
                <div className="tip-head">
                  <h4>{t.title}</h4>
                  <span className={`gain gain-${t.priority}`}>+{t.gain.toFixed(1)}</span>
                </div>
                <p>{t.detail}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {report.checks.length > 0 && (
        <section className="card checks" aria-labelledby={`c-${report.id}`}>
          <h3 id={`c-${report.id}`}><Info size={18} aria-hidden="true" /> Where we double-checked the AI</h3>
          <ul className="plain">{report.checks.map((c) => <li key={c.id}>{c.message}</li>)}</ul>
        </section>
      )}

      <p className="muted small confidence">
        Confidence: <strong>{report.confidence}</strong>. {report.confidence === 'low' ? 'Try a clearer photo for a more reliable result.' : 'Photo quality only, never a rating of the person.'}
        {' '}Measured: {report.metrics.width}×{report.metrics.height}px, {report.metrics.format.toUpperCase()}, {report.metrics.fileSizeKB} KB.
      </p>
    </article>
  );
}
