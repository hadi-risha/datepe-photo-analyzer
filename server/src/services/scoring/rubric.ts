import type { FactorId, RubricInfo } from '../../../../shared/types.js';
import type { Observation } from '../vision/schema.js';

export const RUBRIC_VERSION = '1.0.0';

/**
 * Weights are "points out of 10" and add up to exactly 10, so a factor's weight is also the
 * most it can ever add to the rating. Order = importance for a FIRST profile photo:
 * people decide in a fraction of a second, so "can I see a real, friendly face?" matters most.
 */
export const FACTORS: { id: FactorId; label: string; maxPoints: number; description: string }[] = [
  { id: 'face', label: 'Face visibility', maxPoints: 2.0, description: 'One person, face clearly visible, eyes not hidden by sunglasses, a mask, a hand or hair.' },
  { id: 'expression', label: 'Expression & eye contact', maxPoints: 1.4, description: 'A relaxed, genuine expression and eyes toward the camera feel warm and trustworthy.' },
  { id: 'lighting', label: 'Lighting', maxPoints: 1.2, description: 'Soft, even light that shows the face. Judged on legibility and clipping, never on skin tone.' },
  { id: 'sharpness', label: 'Sharpness & resolution', maxPoints: 1.2, description: 'In focus, no motion blur, enough pixels to look good on a large phone screen.' },
  { id: 'composition', label: 'Framing & composition', maxPoints: 1.2, description: 'Head-and-shoulders style framing, a natural angle, portrait-friendly dimensions.' },
  { id: 'authenticity', label: 'Authenticity', maxPoints: 1.2, description: 'Looks like a real, recent photo: no heavy filters, AI look, screenshots or overlays.' },
  { id: 'personality', label: 'Personality & context', maxPoints: 1.0, description: 'Shows something about your life (hobby, place, pet), not only a plain portrait.' },
  { id: 'background', label: 'Background', maxPoints: 0.8, description: 'Simple or pleasant surroundings that do not pull attention from you.' },
];

export const WEIGHT: Record<FactorId, number> = Object.fromEntries(FACTORS.map((f) => [f.id, f.maxPoints])) as Record<FactorId, number>;
export const LABEL: Record<FactorId, string> = Object.fromEntries(FACTORS.map((f) => [f.id, f.label])) as Record<FactorId, string>;

/**
 * Partial credit is stricter than linear: a so-so factor (0.6) earns about 46% of its points, not 60%.
 * Without this, several mediocre factors hide behind one perfect one and almost every photo lands at 8.
 * A perfect factor (1.0) still earns every point, so lost points always add up to 10 minus the score.
 */
export const creditFor = (value: number) => Math.pow(Math.min(1, Math.max(0, value)), 1.5);

// ---- Lookup tables: AI observation (an enum) -> 0..1 quality value -------------------------------------------
export const FACE_CLARITY: Record<Observation['mainFace'], number> = { clear: 1, mostly_clear: 0.8, partly_hidden: 0.4, hidden: 0.1, none: 0 };

/** Multipliers, applied on top of face clarity. */
export const OCCLUSION: Record<Observation['occlusions'][number], number> = {
  sunglasses: 0.4,
  face_mask: 0.25,
  hand_over_face: 0.6,
  hair_over_face: 0.8,
  hat_brim_shadow: 0.8,
  object_over_face: 0.6,
  back_turned: 0.1,
  cropped_face: 0.5,
};

export const EXPRESSION: Record<Observation['expression'], number> = { genuine_smile: 1, soft_smile: 0.9, neutral_relaxed: 0.6, stiff_or_blank: 0.35, intense_or_angry: 0.3, not_visible: 0.2 };
export const EYE_CONTACT: Record<Observation['eyeContact'], number> = { direct: 1, near_direct: 0.85, looking_away: 0.55, eyes_closed: 0.1, not_visible: 0.2 };
export const LIGHTING: Record<Observation['lighting'], number> = { soft_even: 1, good_natural: 0.95, color_cast: 0.55, harsh_shadows: 0.45, overexposed: 0.35, dim: 0.3, backlit_silhouette: 0.2 };
export const FOCUS: Record<Observation['focus'], number> = { sharp: 1, slightly_soft: 0.6, blurry: 0.15, motion_blur: 0.15 };
export const FRAMING: Record<Observation['framing'], number> = { head_and_shoulders: 1, close_headshot: 0.95, upper_body: 0.85, full_body: 0.65, far_away: 0.2, awkward_crop: 0.3 };
export const POSE: Record<Observation['pose'], number> = { three_quarter: 1, natural_frontal: 0.9, profile: 0.5, looking_down_or_up: 0.45, stiff_posed: 0.55, back_to_camera: 0.1 };
export const BACKGROUND: Record<Observation['background'], number> = { clean: 1, pleasant_context: 0.95, busy: 0.5, distracting: 0.25, cluttered_personal: 0.25 };

/** How large the face is in the frame. Too small = can't read it; filling the whole frame is slightly worse too. */
export function faceSizeValue(ratio: number) {
  if (ratio < 0.01) return 0.1;
  if (ratio < 0.03) return 0.35;
  if (ratio < 0.06) return 0.65;
  if (ratio <= 0.45) return 1;
  if (ratio <= 0.7) return 0.75;
  return 0.5;
}

/** Dating apps show portrait cards, so portrait/near-square crops survive best; wide landscape gets cropped. */
export function aspectValue(ratio: number) {
  if (ratio >= 0.5 && ratio <= 1.0) return 1;
  if (ratio <= 1.34) return 0.85;
  if (ratio <= 1.9) return 0.6;
  if (ratio < 0.5) return 0.6;
  return 0.3;
}

/** Short side of 300px -> 0, 1000px+ -> 1. */
export function resolutionValue(width: number, height: number) {
  return Math.min(1, Math.max(0, (Math.min(width, height) - 300) / 700));
}

/** Subjective observations are pulled toward neutral (0.5) when the model says it is unsure. */
export function shrinkToward(value: number, modelConfidence: number) {
  const trust = 0.4 + 0.6 * Math.min(1, Math.max(0, modelConfidence));
  return 0.5 + (value - 0.5) * trust;
}

export const CAP_DEFS = [
  { label: 'No clear face', maxScore: 3, reason: 'Without a visible face there is nothing for a match to connect with.' },
  { label: 'Face hidden or back turned', maxScore: 3, reason: 'If the face cannot be seen, the photo cannot do its main job.' },
  { label: 'Sunglasses or mask on', maxScore: 5, reason: 'Hidden eyes or a covered face lower trust, so a profile photo should not rely on them.' },
  { label: 'Group photo', maxScore: 5, reason: 'Viewers cannot tell which person is you.' },
  { label: 'Face too small to read', maxScore: 4, reason: 'On a phone card the face has to be recognisable at a glance.' },
  { label: 'Very low resolution', maxScore: 5, reason: 'Under 400px on the short side looks blurry on modern screens.' },
  { label: 'Screenshot or photo of a screen', maxScore: 4, reason: 'Looks low effort and loses quality.' },
  { label: 'Looks AI-generated', maxScore: 4, reason: 'Profile photos should show the real person; this can also break app rules.' },
  { label: 'Other children visible / suggestive content', maxScore: 6, reason: 'Needs moderation attention and may be declined by the app.' },
  { label: 'Unsafe content', maxScore: 2, reason: 'Explicit, violent or hateful content is never suitable.' },
];

export const FAIRNESS_NOTES = [
  'We rate the photo, not the person. Nothing in the pipeline measures attractiveness, age, gender, race, skin tone, body or background of the person.',
  'The AI is only allowed to answer with a fixed list of photographic facts (for example "soft even light" or "face partly hidden"). It has no field in which it could describe looks, and no field for a score.',
  'Exposure is judged from clipping (burnt highlights, crushed shadows), not from how bright the face is, so a well lit photo of a darker skinned person is not marked down.',
  'No face recognition or identification is used. The photo is analysed in memory and never stored.',
  'When the AI says it is unsure, subjective factors are pulled toward the middle instead of guessing high or low, and the report says the confidence is lower.',
  'Where a measurement disagrees with the AI (for example it says "sharp" but edge detail is very low), we say so in the report and trust the measurement.',
];

export function rubricInfo(): RubricInfo {
  return { version: RUBRIC_VERSION, factors: FACTORS, caps: CAP_DEFS, fairness: FAIRNESS_NOTES };
}
