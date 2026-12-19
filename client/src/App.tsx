import { Check, Copy, Download, Heart, RotateCcw, Pencil } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AnalyzingView } from './components/AnalyzingView';
import { ComparisonView } from './components/ComparisonView';
import { MethodPanel } from './components/MethodPanel';
import { PhotoPicker } from './components/PhotoPicker';
import { ReportView } from './components/ReportView';
import { useAnalyzer } from './hooks/useAnalyzer';
import { responseToMarkdown } from './lib/markdown';

export default function App() {
  const a = useAnalyzer();
  const [copied, setCopied] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  // After the result appears, move the reader to the top of it (also helps screen readers).
  useEffect(() => {
    if (a.phase === 'done') {
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      top.current?.focus({ preventScroll: true });
    }
  }, [a.phase]);

  const demo = a.result?.meta.provider === 'mock';
  const copy = async () => {
    if (!a.result) return;
    await navigator.clipboard.writeText(responseToMarkdown(a.result));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const download = () => {
    if (!a.result) return;
    const url = URL.createObjectURL(new Blob([responseToMarkdown(a.result)], { type: 'text/markdown' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'photo-report.md' });
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <div className="top-in">
          <span className="logo"><Heart size={18} fill="currentColor" aria-hidden="true" /></span>
          <span className="brand">DatePe</span>
          <span className="tag">Photo Analyzer</span>
        </div>
      </header>

      <main id="main" className="wrap">
        {a.phase === 'pick' && <PhotoPicker photos={a.photos} notices={a.notices} error={a.error} onAdd={a.addFiles} onRemove={a.removePhoto} onAnalyze={a.analyze} />}
        {a.phase === 'analyzing' && <AnalyzingView photos={a.photos} uploadFraction={a.uploadFraction} onCancel={a.cancel} />}

        {a.phase === 'done' && a.result && (
          <div className="stack-lg">
            <div className="result-bar" ref={top} tabIndex={-1}>
              <h1 className="result-title">{a.result.reports.length > 1 ? 'Your ranking' : 'Your photo report'}</h1>
              <div className="actions">
                <button type="button" className="btn btn-soft" onClick={copy}>{copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{copied ? 'Copied' : 'Copy report'}</button>
                <button type="button" className="btn btn-soft" onClick={download}><Download size={16} aria-hidden="true" />Download</button>
                <button type="button" className="btn btn-soft" onClick={a.backToPicking}><Pencil size={16} aria-hidden="true" />Change photos</button>
                <button type="button" className="btn btn-primary" onClick={a.reset}><RotateCcw size={16} aria-hidden="true" />Start over</button>
              </div>
            </div>

            {a.result.errors.map((e) => <p key={e.fileName} className="alert alert-bad" role="alert"><strong>{e.fileName}:</strong> {e.message}</p>)}

            {a.result.comparison ? (
              <ComparisonView result={a.result} photos={a.photos} demo={demo} />
            ) : (
              <ReportView report={a.result.reports[0]!} previewUrl={a.photos[a.result.reports[0]!.index]?.url} demo={demo} />
            )}
          </div>
        )}

        <MethodPanel />
      </main>

      <footer className="foot">DatePe Photo Analyzer · assignment build. Rates photo quality only; never a person's looks, age, gender, skin tone or identity.</footer>
    </>
  );
}
