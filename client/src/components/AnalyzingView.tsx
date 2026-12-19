import { Loader2 } from 'lucide-react';
import type { Picked } from '../lib/files';

const LOOKING_AT = ['Face visibility', 'Expression & eye contact', 'Lighting', 'Sharpness & resolution', 'Framing', 'Authenticity', 'Background', 'Safety'];

export function AnalyzingView({ photos, uploadFraction, onCancel }: { photos: Picked[]; uploadFraction: number; onCancel: () => void }) {
  const uploading = uploadFraction < 1;
  return (
    <section className="analyzing" aria-labelledby="an-title">
      <div className="scan-row">
        {photos.map((p) => (
          <div className="scan" key={p.id}>
            <img src={p.url} alt="" />
            <div className="scan-line" aria-hidden="true" />
          </div>
        ))}
      </div>
      <h2 id="an-title" role="status" aria-live="polite">
        <Loader2 className="spin" size={22} aria-hidden="true" />
        {uploading ? `Uploading ${Math.round(uploadFraction * 100)}%` : photos.length > 1 ? 'Reading your photos' : 'Reading your photo'}
      </h2>
      {uploading ? (
        <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(uploadFraction * 100)} aria-label="Upload progress"><span style={{ width: `${uploadFraction * 100}%` }} /></div>
      ) : (
        <div className="bar bar-indeterminate" aria-hidden="true"><span /></div>
      )}
      <p className="muted">This usually takes 5 to 15 seconds. We are checking:</p>
      <ul className="chips">{LOOKING_AT.map((t, i) => <li key={t} style={{ animationDelay: `${i * 120}ms` }}>{t}</li>)}</ul>
      <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
    </section>
  );
}
