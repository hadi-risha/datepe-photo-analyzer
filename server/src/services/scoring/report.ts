import { randomUUID } from 'node:crypto';
import type { FactorResult, PhotoMetrics, PhotoReport, Verdict } from '../../../../shared/types.js';
import type { Observation } from '../vision/schema.js';
import { buildImprovements } from './improvements.js';
import { scoreCore } from './score.js';

const list = (items: string[]) => (items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const lost = (f: FactorResult) => f.maxPoints - f.points;

const HEADLINE: Record<Verdict, string> = {
  suitable: 'Good to go: this works well as a profile photo',
  needs_work: 'Usable, but it can do a lot more for you',
  not_suitable: 'Not recommended as a profile photo',
};

export function buildReport(fileName: string, o: Observation, m: PhotoMetrics): PhotoReport {
  const s = scoreCore(o, m, true);
  const { improvements, projectedScore } = buildImprovements(o, m);

  const strengths = s.factors.filter((f) => f.value >= 0.8).sort((a, b) => b.points - a.points).slice(0, 3);
  const weaknesses = s.factors.filter((f) => f.value < 0.75).sort((a, b) => lost(b) - lost(a)).slice(0, 4);

  const rating = Math.round(s.score);
  const blocked = s.safety.some((x) => x.severity === 'block');
  const binding = s.caps.filter((c) => c.maxScore < s.rawScore).sort((a, b) => a.maxScore - b.maxScore)[0];

  const parts: string[] = [];
  parts.push(`It scores ${s.score.toFixed(1)} out of 10${rating !== s.score ? `, shown as ${rating}/10` : ''}.`);
  if (strengths.length) parts.push(`Strongest on ${list(strengths.map((f) => f.label.toLowerCase()))}.`);
  if (weaknesses.length) {
    const top = weaknesses.slice(0, 2);
    parts.push(`It loses the most points on ${list(top.map((f) => `${f.label.toLowerCase()} (−${lost(f).toFixed(1)})`))}.`);
  }
  if (binding) parts.push(`The score is also held down to ${binding.maxScore} because of one hard rule: ${binding.label.toLowerCase()}. ${binding.reason}`);
  if (blocked) parts.push('Safety rules say not to use this photo, whatever its quality score.');
  if (s.confidence === 'low') parts.push('The AI was unsure about parts of this photo, so treat the score as a rough guide and try a clearer shot.');

  return {
    id: randomUUID(),
    index: 0,
    fileName,
    score: s.score,
    rating,
    verdict: s.verdict,
    headline: blocked ? 'Do not use this photo' : HEADLINE[s.verdict],
    summary: parts.join(' '),
    confidence: s.confidence,
    factors: s.factors,
    strengths: strengths.map((f) => `${f.label}: ${f.finding}`),
    weaknesses: weaknesses.map((f) => `${f.label}: ${f.finding}`),
    caps: s.caps,
    safety: s.safety,
    improvements,
    projectedScore,
    checks: s.checks,
    metrics: m,
  };
}

/** Used when the AI service refuses to look at an image at all (its own safety policy). */
export function buildBlockedReport(fileName: string, m: PhotoMetrics): PhotoReport {
  return {
    id: randomUUID(),
    index: 0,
    fileName,
    score: 0,
    rating: 0,
    verdict: 'not_suitable',
    headline: 'Do not use this photo',
    summary: 'The AI service declined to analyse this image because it appears to break its content policy. Because of that we cannot recommend it as a dating profile photo. Choose a different photo.',
    confidence: 'low',
    factors: [],
    strengths: [],
    weaknesses: [],
    caps: [],
    safety: [{ id: 'provider_blocked', severity: 'block', label: 'Declined by the AI safety filter', message: 'The image was rejected by the AI service content policy.' }],
    improvements: [],
    projectedScore: 0,
    checks: [],
    metrics: m,
  };
}
