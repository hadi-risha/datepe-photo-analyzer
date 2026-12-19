import { ImagePlus, Plus, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { MAX_MB, MAX_PHOTOS, type Picked } from '../lib/files';

interface Props {
  photos: Picked[];
  notices: string[];
  error: string | null;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onAnalyze: () => void;
}

export function PhotoPicker({ photos, notices, error, onAdd, onRemove, onAnalyze }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  // Paste an image from the clipboard anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
      if (files.length) onAdd(files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onAdd]);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    onAdd(Array.from(e.dataTransfer.files));
  };

  const many = photos.length > 1;
  return (
    <section className="picker" aria-labelledby="picker-title">
      <div className="hero">
        <p className="eyebrow">First impressions, checked</p>
        <h1 id="picker-title">Will this photo work on your profile?</h1>
        <p className="lede">Upload one photo for a verdict, a rating out of 10, the reasons, and exactly what to change. Add up to three to see which one should lead.</p>
      </div>

      {photos.length === 0 ? (
        <button
          type="button"
          className={`drop ${over ? 'is-over' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
        >
          <span className="drop-icon"><ImagePlus size={30} aria-hidden="true" /></span>
          <span className="drop-title">Drop a photo here, or browse</span>
          <span className="drop-sub">JPG, PNG or WebP, up to {MAX_MB} MB. You can also paste from your clipboard.</span>
        </button>
      ) : (
        <div className={`tray ${over ? 'is-over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
          {photos.map((p, i) => (
            <figure className="thumb" key={p.id}>
              <img src={p.url} alt={`Selected photo ${i + 1}: ${p.file.name}`} />
              {many && <span className="thumb-n">{i + 1}</span>}
              <button type="button" className="thumb-x" onClick={() => onRemove(p.id)} aria-label={`Remove ${p.file.name}`}><X size={16} aria-hidden="true" /></button>
              <figcaption title={p.file.name}>{p.file.name}</figcaption>
            </figure>
          ))}
          {photos.length < MAX_PHOTOS && (
            <button type="button" className="thumb add" onClick={() => input.current?.click()}>
              <Plus size={26} aria-hidden="true" />
              <span>{photos.length === 1 ? 'Add more to compare' : 'Add another'}</span>
            </button>
          )}
        </div>
      )}

      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { onAdd(Array.from(e.target.files ?? [])); e.target.value = ''; }} />

      <div aria-live="polite">
        {error && <p className="alert alert-bad" role="alert">{error}</p>}
        {notices.map((n) => <p className="alert alert-warn" key={n}>{n}</p>)}
      </div>

      <button type="button" className="btn btn-primary btn-lg" disabled={photos.length === 0} onClick={onAnalyze}>
        <Sparkles size={18} aria-hidden="true" />
        {photos.length <= 1 ? 'Analyse my photo' : `Rate & rank ${photos.length} photos`}
      </button>

      <ul className="promises">
        <li>Rates the photo, never your looks</li>
        <li>No face recognition</li>
        <li>Photos are never stored</li>
      </ul>
    </section>
  );
}
