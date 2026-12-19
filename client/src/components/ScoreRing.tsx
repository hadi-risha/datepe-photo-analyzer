import { useEffect, useState } from 'react';
import type { Verdict } from '@shared/types';

const COLOR: Record<Verdict, string> = { suitable: 'var(--good)', needs_work: 'var(--warn)', not_suitable: 'var(--bad)' };

function useCountUp(target: number, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setV(target);
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export function ScoreRing({ score, rating, verdict, size = 168 }: { score: number; rating: number; verdict: Verdict; size?: number }) {
  const stroke = size * 0.085;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const animated = useCountUp(score);
  const shown = Math.round(animated);
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`Rating ${rating} out of 10`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={COLOR[verdict]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - animated / 10)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-text" aria-hidden="true">
        <span className="ring-num">{shown}</span>
        <span className="ring-den">/10</span>
      </div>
    </div>
  );
}
