import type { Cap, CrossCheck, FactorId, FactorResult, FactorStatus, PhotoMetrics, SafetyFlag, Verdict, Confidence } from '../../../../shared/types.js';
import type { Observation } from '../vision/schema.js';
import { sanitizeEvidence } from './guard.js';
import * as R from './rubric.js';
import * as T from './findings.js';

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

export interface Scored {
  factors: FactorResult[];
  rawScore: number;
  score: number;
  caps: Cap[];
  safety: SafetyFlag[];
  checks: CrossCheck[];
  verdict: Verdict;
  confidence: Confidence;
}

function statusOf(value: number): FactorStatus {
  return value >= 0.8 ? 'strong' : value >= 0.55 ? 'ok' : 'weak';
}

export function computeSafety(o: Observation): SafetyFlag[] {
  const s = o.safety;
  const flags: SafetyFlag[] = [];
  if (s.explicitNudity) flags.push({ id: 'explicit', severity: 'block', label: 'Explicit content', message: 'This photo appears to contain explicit nudity. Dating apps do not allow it as a profile photo.' });
  if (s.violenceOrWeapons) flags.push({ id: 'violence', severity: 'block', label: 'Violence or weapons', message: 'Weapons or violent content are visible. Choose a different photo.' });
  if (s.hateSymbols) flags.push({ id: 'hate', severity: 'block', label: 'Hateful symbols', message: 'A hateful symbol appears to be visible. This will be rejected by moderation.' });
  if (s.suggestive) flags.push({ id: 'suggestive', severity: 'warn', label: 'Suggestive content', message: 'This may be treated as suggestive and could be declined or hidden by the app.' });
  if (s.minorsVisible) flags.push({ id: 'minors', severity: 'warn', label: 'Children in the photo', message: 'Children appear in this photo. Crop them out or pick another photo; apps often remove these.' });
  if (s.personalInfoVisible) flags.push({ id: 'personal_info', severity: 'warn', label: 'Personal details visible', message: 'Something readable (ID, plate, address or phone number) may be visible. Crop or cover it before posting.' });
  if (s.alcoholOrDrugsProminent) flags.push({ id: 'substances', severity: 'warn', label: 'Alcohol or drugs prominent', message: 'Prominent alcohol or drugs can put people off and may break app rules.' });
  return flags;
}

function computeCaps(o: Observation, m: PhotoMetrics, mainFace: Observation['mainFace'], safety: SafetyFlag[]): Cap[] {
  const caps: Cap[] = [];
  const add = (label: string) => {
    const d = R.CAP_DEFS.find((c) => c.label === label)!;
    caps.push({ id: label.toLowerCase().replace(/[^a-z]+/g, '_'), label: d.label, maxScore: d.maxScore, reason: d.reason });
  };
  if (mainFace === 'none') add('No clear face');
  if (o.occlusions.includes('back_turned') && mainFace !== 'none') add('Face hidden or back turned');
  if (o.occlusions.includes('sunglasses') || o.occlusions.includes('face_mask')) add('Sunglasses or mask on');
  if (o.isGroupPhoto) add('Group photo');
  if (mainFace !== 'none' && o.faceAreaRatio < 0.01) add('Face too small to read');
  if (Math.min(m.width, m.height) < 400) add('Very low resolution');
  if (o.authenticity.screenshotOrScreenPhoto) add('Screenshot or photo of a screen');
  if (o.authenticity.looksAiGenerated === 'likely') add('Looks AI-generated');
  if (o.safety.suggestive || o.safety.minorsVisible) add('Other children visible / suggestive content');
  if (safety.some((s) => s.severity === 'block')) add('Unsafe content');
  return caps;
}

/** Pure scoring function: observations + measurements in, score out. Used for the report and for what-if improvement estimates. */
export function scoreCore(o: Observation, m: PhotoMetrics, withText = false): Scored {
  const checks: CrossCheck[] = [];
  const conf = clamp(o.confidence);
  const mainFace: Observation['mainFace'] = o.faceCount === 0 ? 'none' : o.mainFace;
  if (o.faceCount === 0 && o.mainFace !== 'none') checks.push({ id: 'face_count', message: 'The AI reported a face but also a face count of 0. We trusted the count of 0.' });
  const soft = (v: number) => R.shrinkToward(v, conf);

  // 1. Face visibility
  let face = R.FACE_CLARITY[mainFace];
  for (const oc of o.occlusions) face *= R.OCCLUSION[oc];
  if (o.isGroupPhoto) face *= 0.6;

  // 2. Expression & eye contact (subjective -> shrunk when the model is unsure)
  const expression = soft(0.55 * R.EXPRESSION[o.expression] + 0.45 * R.EYE_CONTACT[o.eyeContact]);

  // 3. Lighting = AI judgement blended with a histogram measurement
  const lightAi = R.LIGHTING[o.lighting];
  if (Math.abs(lightAi - m.exposure) > 0.5) {
    checks.push({ id: 'lighting', message: `The AI and the histogram disagree about lighting (AI ${Math.round(lightAi * 100)}%, measured ${Math.round(m.exposure * 100)}%). We blended both.` });
  }
  const lighting = 0.6 * lightAi + 0.4 * m.exposure;

  // 4. Sharpness: AI judgement is checked against measured edge detail and corrected if they clash
  let focusAi = R.FOCUS[o.focus];
  if (focusAi >= 0.9 && m.sharpness < 0.25) {
    checks.push({ id: 'focus_down', message: 'The AI called the photo sharp, but measured edge detail is very low. We lowered the AI value.' });
    focusAi = 0.5;
  } else if (focusAi <= 0.2 && m.sharpness > 0.8) {
    checks.push({ id: 'focus_up', message: 'The AI called the photo blurry, but measured edge detail is high. We raised the AI value.' });
    focusAi = 0.6;
  }
  const sharpness = 0.45 * focusAi + 0.3 * m.sharpness + 0.25 * R.resolutionValue(m.width, m.height);

  // 5. Composition
  const composition = 0.35 * R.FRAMING[o.framing] + 0.25 * R.POSE[o.pose] + 0.25 * R.faceSizeValue(mainFace === 'none' ? 0 : o.faceAreaRatio) + 0.15 * R.aspectValue(m.aspectRatio);

  // 6. Authenticity
  const a = o.authenticity;
  let auth = 1;
  if (a.heavyFilter) auth -= 0.35;
  auth -= a.looksAiGenerated === 'likely' ? 0.5 : a.looksAiGenerated === 'possible' ? 0.2 : 0;
  if (a.screenshotOrScreenPhoto) auth -= 0.4;
  if (a.textOrWatermarkOverlay) auth -= 0.2;
  if (a.selfieStyle === 'mirror') auth -= 0.1;
  const authenticity = soft(clamp(auth));

  // 7. Personality & context, 8. Background
  const personality = soft(o.showsActivityOrContext ? 0.9 : 0.5);
  const background = soft(R.BACKGROUND[o.background]);

  const values: Record<FactorId, number> = {
    face: clamp(face),
    expression: clamp(expression),
    lighting: clamp(lighting),
    sharpness: clamp(sharpness),
    composition: clamp(composition),
    authenticity: clamp(authenticity),
    personality: clamp(personality),
    background: clamp(background),
  };

  const findings: Record<FactorId, string> = withText
    ? {
        face: T.describeFace(o, mainFace),
        expression: T.describeExpression(o),
        lighting: T.describeLighting(o, m),
        sharpness: T.describeSharpness(o, m),
        composition: T.describeComposition(o, m),
        authenticity: T.describeAuthenticity(o),
        personality: T.describePersonality(o),
        background: T.describeBackground(o),
      }
    : ({} as Record<FactorId, string>);
  const evidenceFor: Partial<Record<FactorId, string>> = {
    face: o.evidence.face,
    expression: o.evidence.expression,
    lighting: o.evidence.lighting,
    composition: o.evidence.composition,
    background: o.evidence.background,
    authenticity: o.evidence.authenticity,
  };

  const factors: FactorResult[] = R.FACTORS.map((f) => {
    const value = values[f.id];
    const evidence = withText ? sanitizeEvidence(evidenceFor[f.id]) : undefined;
    return {
      id: f.id,
      label: f.label,
      maxPoints: f.maxPoints,
      points: Math.round(R.creditFor(value) * f.maxPoints * 100) / 100,
      value: Math.round(value * 100) / 100,
      status: statusOf(value),
      finding: findings[f.id] ?? '',
      ...(evidence ? { evidence } : {}),
    };
  });

  const rawScore = factors.reduce((s, f) => s + f.points, 0);
  const safety = computeSafety(o);
  const caps = computeCaps(o, m, mainFace, safety);
  const score = round1(Math.min(rawScore, ...caps.map((c) => c.maxScore)));

  const verdict: Verdict = safety.some((s) => s.severity === 'block') ? 'not_suitable' : score >= 7 ? 'suitable' : score >= 5 ? 'needs_work' : 'not_suitable';

  const confValue = conf - 0.1 * checks.length;
  const confidence: Confidence = confValue >= 0.75 ? 'high' : confValue >= 0.5 ? 'medium' : 'low';

  return { factors, rawScore: round1(rawScore), score, caps, safety, checks, verdict, confidence };
}
