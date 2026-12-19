import type { Comparison, FactorResult, PhotoReport } from '../../../../shared/types.js';

const list = (items: string[]) => (items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

function diffs(a: PhotoReport, b: PhotoReport) {
  const bMap = new Map<string, FactorResult>(b.factors.map((f) => [f.id, f]));
  return a.factors
    .map((f) => ({ label: f.label.toLowerCase(), delta: f.points - (bMap.get(f.id)?.points ?? 0) }))
    .sort((x, y) => y.delta - x.delta);
}

/** Orders photos best first and explains each position using the same factor scores. No extra AI call. */
export function compare(reports: PhotoReport[]): { ordered: PhotoReport[]; comparison: Comparison } {
  const ordered = [...reports].sort((a, b) => b.score - a.score || a.caps.length - b.caps.length || (b.factors[0]?.points ?? 0) - (a.factors[0]?.points ?? 0));

  const order = ordered.map((r, i) => {
    const next = ordered[i + 1];
    const prev = ordered[i - 1];
    let reason: string;
    if (next) {
      const gap = r.score - next.score;
      const wins = diffs(r, next).filter((d) => d.delta >= 0.15).slice(0, 2);
      if (gap < 0.3) reason = `Very close to #${i + 2}. ${wins.length ? `It edges ahead on ${list(wins.map((w) => `${w.label} (+${w.delta.toFixed(1)})`))}.` : 'Only small differences separate them.'}`;
      else reason = wins.length ? `Ahead of #${i + 2} mainly on ${list(wins.map((w) => `${w.label} (+${w.delta.toFixed(1)})`))}.` : `Scores ${gap.toFixed(1)} higher than #${i + 2}.`;
      if (r.caps.length === 0 && next.caps.length > 0) reason += ` #${i + 2} is also limited by: ${next.caps[0]!.label.toLowerCase()}.`;
    } else if (prev) {
      const worst = diffs(prev, r).filter((d) => d.delta >= 0.15).slice(0, 2);
      reason = worst.length ? `Held back mostly by ${list(worst.map((w) => `${w.label} (−${w.delta.toFixed(1)} vs #${i})`))}.` : `Scores ${(prev.score - r.score).toFixed(1)} lower than #${i}.`;
      if (r.caps.length) reason += ` Hard rule: ${r.caps[0]!.label.toLowerCase()}.`;
    } else {
      reason = 'Only photo.';
    }
    return { id: r.id, rank: i + 1, score: r.score, reason };
  });

  const best = ordered[0]!;
  const usable = ordered.filter((r) => r.verdict !== 'not_suitable');
  let recommendation: string;
  if (usable.length === 0) recommendation = 'None of these photos is ready to be a main profile photo yet. Use the improvement tips on the best one and retake it.';
  else if (best.verdict === 'suitable') recommendation = `Lead with ${best.fileName} (${best.rating}/10) as your main photo.${usable.length > 1 ? ` Use ${list(usable.slice(1).map((r) => r.fileName))} later in your profile.` : ''}`;
  else recommendation = `${best.fileName} is your strongest option (${best.rating}/10) but still needs work. Apply its top tips before using it as your main photo.`;

  return { ordered, comparison: { order, recommendation } };
}
