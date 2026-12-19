import type { AnalyzeResponse, PhotoReport } from '@shared/types';

const VERDICT = { suitable: 'Suitable for a dating profile', needs_work: 'Usable, but needs work', not_suitable: 'Not suitable' } as const;

export function reportToMarkdown(r: PhotoReport): string {
  const lines: string[] = [];
  lines.push(`# Profile Photo Report: ${r.fileName}`, '');
  lines.push(`**Verdict:** ${r.safety.some((s) => s.severity === 'block') ? 'Do not use' : VERDICT[r.verdict]}`);
  lines.push(`**Likeability rating:** ${r.rating}/10 (exact ${r.score.toFixed(1)})`, '');
  lines.push(r.summary, '');
  if (r.safety.length) {
    lines.push('## Safety and moderation');
    r.safety.forEach((s) => lines.push(`- **${s.label}:** ${s.message}`));
    lines.push('');
  }
  lines.push('## Why this rating', '', '| Factor | Points | What we saw |', '|---|---|---|');
  r.factors.forEach((f) => lines.push(`| ${f.label} | ${f.points.toFixed(1)} / ${f.maxPoints.toFixed(1)} | ${f.finding} |`));
  if (r.caps.length) {
    lines.push('', '**Hard rules applied:**');
    r.caps.forEach((c) => lines.push(`- ${c.label} (max ${c.maxScore}/10): ${c.reason}`));
  }
  if (r.strengths.length) lines.push('', '## Strengths', ...r.strengths.map((s) => `- ${s}`));
  if (r.weaknesses.length) lines.push('', '## Weaknesses', ...r.weaknesses.map((s) => `- ${s}`));
  if (r.improvements.length) {
    lines.push('', `## How to improve (about ${r.rating}/10 to ${Math.round(r.projectedScore)}/10)`);
    r.improvements.forEach((i, n) => lines.push(`${n + 1}. **${i.title}** (about +${i.gain.toFixed(1)}). ${i.detail}`));
  }
  if (r.checks.length) lines.push('', '## Where the AI was double-checked', ...r.checks.map((c) => `- ${c.message}`));
  lines.push('', `_Confidence: ${r.confidence}. Photo quality only: this is not a rating of the person._`);
  return lines.join('\n');
}

export function responseToMarkdown(res: AnalyzeResponse): string {
  if (res.reports.length === 1 || !res.comparison) return reportToMarkdown(res.reports[0]!);
  const byId = new Map(res.reports.map((r) => [r.id, r]));
  const lines = ['# Profile Photo Ranking', '', `**Recommendation:** ${res.comparison.recommendation}`, '', '| Rank | Photo | Rating | Why |', '|---|---|---|---|'];
  res.comparison.order.forEach((o) => lines.push(`| ${o.rank} | ${byId.get(o.id)?.fileName ?? ''} | ${byId.get(o.id)?.rating ?? ''}/10 | ${o.reason} |`));
  res.comparison.order.forEach((o) => lines.push('', '---', '', reportToMarkdown(byId.get(o.id)!)));
  return lines.join('\n');
}
