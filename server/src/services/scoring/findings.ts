import type { FactorId, PhotoMetrics } from '../../../../shared/types.js';
import type { Observation } from '../vision/schema.js';

const OCCLUSION_TEXT: Record<Observation['occlusions'][number], string> = {
  sunglasses: 'Sunglasses hide your eyes, which lowers warmth and trust.',
  face_mask: 'A mask covers much of your face.',
  hand_over_face: 'A hand is covering part of the face.',
  hair_over_face: 'Hair falls across the face.',
  hat_brim_shadow: 'A hat brim throws a shadow over the eyes.',
  object_over_face: 'Something is blocking part of the face.',
  back_turned: 'The back of the head is toward the camera, so no face is shown.',
  cropped_face: 'The face is cut off by the edge of the frame.',
};

const EXPRESSION_TEXT: Record<Observation['expression'], string> = {
  genuine_smile: 'A genuine, warm smile.',
  soft_smile: 'A soft, friendly smile.',
  neutral_relaxed: 'A relaxed but neutral expression.',
  stiff_or_blank: 'The expression looks stiff or blank.',
  intense_or_angry: 'The expression reads as intense or stern.',
  not_visible: 'The expression cannot be seen.',
};

const EYE_TEXT: Record<Observation['eyeContact'], string> = {
  direct: 'Eyes look straight at the camera.',
  near_direct: 'Eyes are close to the camera.',
  looking_away: 'Looking away from the camera.',
  eyes_closed: 'Eyes are closed.',
  not_visible: 'Eyes are not visible.',
};

const LIGHT_TEXT: Record<Observation['lighting'], string> = {
  soft_even: 'Soft, even light shows the face clearly.',
  good_natural: 'Good natural light.',
  color_cast: 'A strong colour cast changes how the scene looks.',
  harsh_shadows: 'Harsh light leaves hard shadows on the face.',
  dim: 'The photo is dim, so details get lost.',
  backlit_silhouette: 'The light is behind the subject, so the face is dark.',
  overexposed: 'Parts of the photo are washed out by too much light.',
};

const FOCUS_TEXT: Record<Observation['focus'], string> = {
  sharp: 'The photo is sharp.',
  slightly_soft: 'The photo is slightly soft.',
  blurry: 'The photo is out of focus.',
  motion_blur: 'Motion blur smears the detail.',
};

const FRAMING_TEXT: Record<Observation['framing'], string> = {
  head_and_shoulders: 'Head-and-shoulders framing, ideal for a first photo.',
  close_headshot: 'A close headshot.',
  upper_body: 'Upper-body framing.',
  full_body: 'Full-body framing, so the face is small.',
  far_away: 'The subject is far from the camera.',
  awkward_crop: 'The crop cuts the subject awkwardly.',
};

const POSE_TEXT: Record<Observation['pose'], string> = {
  three_quarter: 'A flattering angled pose.',
  natural_frontal: 'A natural, front-facing pose.',
  profile: 'Side-on pose hides half the face.',
  looking_down_or_up: 'Camera angle is looking up or down at the face.',
  stiff_posed: 'The pose looks stiff.',
  back_to_camera: 'Back to the camera.',
};

const BACKGROUND_TEXT: Record<Observation['background'], string> = {
  clean: 'A clean background keeps attention on you.',
  pleasant_context: 'A pleasant background that adds context without distracting.',
  busy: 'The background is busy and competes with you.',
  distracting: 'The background is distracting.',
  cluttered_personal: 'A messy or private-looking space behind you pulls attention.',
};

export function describeFace(o: Observation, mainFace: Observation['mainFace']): string {
  if (mainFace === 'none') return 'No clear face was found, so viewers have nothing to connect with.';
  const parts: string[] = [];
  if (o.isGroupPhoto) parts.push('Several people are in the photo, so it is not clear which one is you.');
  for (const oc of o.occlusions) parts.push(OCCLUSION_TEXT[oc]);
  if (parts.length === 0) parts.push(mainFace === 'clear' ? 'Your face is clearly visible and easy to read.' : mainFace === 'mostly_clear' ? 'Your face is mostly clear.' : 'Your face is only partly visible.');
  return parts.join(' ');
}

export const describeExpression = (o: Observation) => `${EXPRESSION_TEXT[o.expression]} ${EYE_TEXT[o.eyeContact]}`;

export function describeLighting(o: Observation, m: PhotoMetrics): string {
  let t = LIGHT_TEXT[o.lighting];
  if (m.clippedHighlights > 0.15) t += ' Measured: a large part of the image is pure white.';
  else if (m.meanLuma < 40) t += ' Measured: the image is very dark overall.';
  return t;
}

export function describeSharpness(o: Observation, m: PhotoMetrics): string {
  let t = FOCUS_TEXT[o.focus];
  const short = Math.min(m.width, m.height);
  if (short < 600) t += ` Resolution is low (${m.width}×${m.height}px) and will look soft on large phone screens.`;
  else if (short >= 1080) t += ` Resolution is plenty (${m.width}×${m.height}px).`;
  return t;
}

export function describeComposition(o: Observation, m: PhotoMetrics): string {
  let t = `${FRAMING_TEXT[o.framing]} ${POSE_TEXT[o.pose]}`;
  if (m.aspectRatio > 1.34) t += ' The wide landscape shape will be cropped on a portrait profile card.';
  else if (m.aspectRatio <= 1) t += ' Portrait shape suits a profile card.';
  return t;
}

export const describeBackground = (o: Observation) => BACKGROUND_TEXT[o.background];

export function describeAuthenticity(o: Observation): string {
  const a = o.authenticity;
  const issues: string[] = [];
  if (a.heavyFilter) issues.push('A heavy filter or edit is visible.');
  if (a.looksAiGenerated === 'likely') issues.push('The image looks AI-generated.');
  else if (a.looksAiGenerated === 'possible') issues.push('Parts of the image could be AI-generated or over-edited.');
  if (a.screenshotOrScreenPhoto) issues.push('This looks like a screenshot or a photo of a screen.');
  if (a.textOrWatermarkOverlay) issues.push('Text or a watermark sits on top of the photo.');
  if (a.selfieStyle === 'mirror') issues.push('Mirror selfies tend to look less polished than a photo taken by someone else.');
  return issues.length ? issues.join(' ') : 'Looks natural and unedited.';
}

export const describePersonality = (o: Observation) =>
  o.showsActivityOrContext ? 'Shows something about your life beyond your face.' : 'A plain portrait. Fine for a first photo, but it does not show your personality yet.';

