import type { FactorId, Improvement, PhotoMetrics } from '../../../../shared/types.js';
import type { Observation } from '../vision/schema.js';
import { scoreCore } from './score.js';

interface State {
  o: Observation;
  m: PhotoMetrics;
}
interface Advice {
  id: string;
  factor: FactorId;
  title: string;
  detail: string;
  applies: (s: State) => boolean;
  /** Returns the state as it would be if the user did this well. */
  fix: (s: State) => State;
}

const without = <T,>(arr: T[], item: T) => arr.filter((x) => x !== item);
const edit = (s: State, change: (o: Observation, m: PhotoMetrics) => void): State => {
  const next = structuredClone(s);
  change(next.o, next.m);
  return next;
};
const portrait = (m: PhotoMetrics) => {
  const h = Math.max(m.height, 1350);
  m.height = h;
  m.width = Math.round(h * 0.8);
  m.aspectRatio = 0.8;
};
const setFaceVisible = (o: Observation) => {
  o.faceCount = Math.max(1, o.faceCount);
  o.mainFace = 'clear';
  o.occlusions = [];
  if (o.eyeContact === 'not_visible') o.eyeContact = 'near_direct';
  if (o.expression === 'not_visible') o.expression = 'soft_smile';
};

export const ADVICE: Advice[] = [
  // ---- face
  { id: 'no_face', factor: 'face', title: 'Use a photo where your face is clearly visible', detail: 'A profile photo has one job: show who you are. Pick or retake a shot where your face fills a good part of the frame and nothing covers it.', applies: ({ o }) => o.faceCount === 0 || o.mainFace === 'none' || o.occlusions.includes('back_turned'), fix: (s) => edit(s, (o) => { setFaceVisible(o); o.faceAreaRatio = Math.max(o.faceAreaRatio, 0.12); }) },
  { id: 'sunglasses', factor: 'face', title: 'Take the sunglasses off', detail: 'Eyes are what people read first. Keep sunglasses for a later photo, and use natural light so you are not squinting.', applies: ({ o }) => o.occlusions.includes('sunglasses'), fix: (s) => edit(s, (o) => { o.occlusions = without(o.occlusions, 'sunglasses'); if (o.eyeContact === 'not_visible') o.eyeContact = 'near_direct'; }) },
  { id: 'mask', factor: 'face', title: 'Retake without the mask', detail: 'People need to see your whole face for this to work as a first impression.', applies: ({ o }) => o.occlusions.includes('face_mask'), fix: (s) => edit(s, (o) => { o.occlusions = without(o.occlusions, 'face_mask'); }) },
  { id: 'hand', factor: 'face', title: 'Move your hand away from your face', detail: 'Let your hands rest in the frame or out of it. A hand across the face makes the photo feel guarded.', applies: ({ o }) => o.occlusions.includes('hand_over_face'), fix: (s) => edit(s, (o) => { o.occlusions = without(o.occlusions, 'hand_over_face'); }) },
  { id: 'hair', factor: 'face', title: 'Tuck hair back so your eyes and cheeks show', detail: 'A quick tuck behind the ear or a small part change keeps your whole face readable.', applies: ({ o }) => o.occlusions.includes('hair_over_face'), fix: (s) => edit(s, (o) => { o.occlusions = without(o.occlusions, 'hair_over_face'); }) },
  { id: 'hat', factor: 'face', title: 'Lift the hat brim or take it off', detail: 'A brim casts a shadow across the eyes. Tilt it up, or shoot in open shade.', applies: ({ o }) => o.occlusions.includes('hat_brim_shadow'), fix: (s) => edit(s, (o) => { o.occlusions = without(o.occlusions, 'hat_brim_shadow'); }) },
  { id: 'object', factor: 'face', title: 'Remove whatever is blocking your face', detail: 'Put the object down or step so it is not between you and the camera.', applies: ({ o }) => o.occlusions.includes('object_over_face'), fix: (s) => edit(s, (o) => { o.occlusions = without(o.occlusions, 'object_over_face'); }) },
  { id: 'cropped', factor: 'face', title: 'Leave space around your head', detail: 'Keep your whole head inside the frame with a little room above it.', applies: ({ o }) => o.occlusions.includes('cropped_face'), fix: (s) => edit(s, (o) => { o.occlusions = without(o.occlusions, 'cropped_face'); }) },
  { id: 'group', factor: 'face', title: 'Use a solo photo as your main picture', detail: 'In a group, viewers have to guess which person is you. Keep group photos for later slots.', applies: ({ o }) => o.isGroupPhoto, fix: (s) => edit(s, (o) => { o.isGroupPhoto = false; o.faceCount = 1; }) },
  { id: 'face_partial', factor: 'face', title: 'Face the camera so your face is fully visible', detail: 'Turn slightly toward the light and the lens so your whole face is clear.', applies: ({ o }) => (o.mainFace === 'partly_hidden' || o.mainFace === 'mostly_clear' || o.mainFace === 'hidden') && o.faceCount > 0 && o.occlusions.length === 0 && !o.isGroupPhoto, fix: (s) => edit(s, (o) => { o.mainFace = 'clear'; }) },
  // ---- expression
  { id: 'expr_stiff', factor: 'expression', title: 'Relax and go for a genuine smile', detail: 'Take a breath, think of something that makes you laugh, and shoot a few frames in a row. The natural one is usually the third or fourth.', applies: ({ o }) => o.mainFace !== 'none' && ['stiff_or_blank', 'intense_or_angry'].includes(o.expression), fix: (s) => edit(s, (o) => { o.expression = 'genuine_smile'; }) },
  { id: 'expr_neutral', factor: 'expression', title: 'Try a soft, real smile', detail: 'A neutral face reads as distant. A small relaxed smile, with the eyes joining in, feels more approachable.', applies: ({ o }) => o.mainFace !== 'none' && o.expression === 'neutral_relaxed', fix: (s) => edit(s, (o) => { o.expression = 'soft_smile'; }) },
  { id: 'eye', factor: 'expression', title: 'Look at the camera lens', detail: 'Eye contact with the lens feels like eye contact with the viewer. Hold the phone at eye level and look into the lens, not at the screen.', applies: ({ o }) => o.mainFace !== 'none' && !o.occlusions.includes('sunglasses') && ['looking_away', 'eyes_closed'].includes(o.eyeContact), fix: (s) => edit(s, (o) => { o.eyeContact = 'direct'; }) },
  // ---- lighting
  { id: 'light', factor: 'lighting', title: 'Reshoot in soft natural light', detail: 'Face a window or step into open shade. Avoid strong sun overhead, a light behind you, and the camera flash.', applies: ({ o, m }) => ['harsh_shadows', 'dim', 'backlit_silhouette', 'overexposed', 'color_cast'].includes(o.lighting) || m.exposure < 0.6, fix: (s) => edit(s, (o, m) => { o.lighting = 'soft_even'; m.exposure = 0.95; }) },
  // ---- sharpness
  { id: 'focus', factor: 'sharpness', title: 'Retake it sharp', detail: 'Clean the lens, tap on your face to focus, hold still or lean on something, and use a timer or a friend to avoid shake.', applies: ({ o, m }) => ['blurry', 'motion_blur', 'slightly_soft'].includes(o.focus) || m.sharpness < 0.4, fix: (s) => edit(s, (o, m) => { o.focus = 'sharp'; m.sharpness = 0.85; }) },
  { id: 'resolution', factor: 'sharpness', title: 'Upload the original, higher-resolution file', detail: 'Use the photo straight from your camera roll (not a screenshot or a messenger copy). Aim for at least 1080 pixels on the short side.', applies: ({ m }) => Math.min(m.width, m.height) < 800, fix: (s) => edit(s, (_o, m) => { const r = m.width / m.height; m.height = Math.max(m.height, 1350); m.width = Math.round(m.height * r); }) },
  // ---- composition
  { id: 'closer', factor: 'composition', title: 'Step closer: head and shoulders', detail: 'For your first photo, frame from the chest up so your face is easy to read on a small card. Keep the full-body shots for later slots.', applies: ({ o }) => o.mainFace !== 'none' && ['far_away', 'full_body', 'awkward_crop'].includes(o.framing), fix: (s) => edit(s, (o) => { o.framing = 'head_and_shoulders'; o.faceAreaRatio = Math.max(o.faceAreaRatio, 0.12); }) },
  { id: 'pose', factor: 'composition', title: 'Shoot at eye level with a slight angle', detail: 'Hold the camera level with your eyes and turn your shoulders a little away from the lens. A camera held too high or low distorts the face.', applies: ({ o }) => o.mainFace !== 'none' && ['profile', 'looking_down_or_up', 'stiff_posed'].includes(o.pose), fix: (s) => edit(s, (o) => { o.pose = 'three_quarter'; }) },
  { id: 'aspect', factor: 'composition', title: 'Use a portrait (vertical) shape', detail: 'Profile cards are tall. A 4:5 photo fills the card; a wide landscape photo gets cropped, sometimes through your face.', applies: ({ m }) => m.aspectRatio > 1.2, fix: (s) => edit(s, (_o, m) => portrait(m)) },
  // ---- background
  { id: 'bg', factor: 'background', title: 'Pick a simpler backdrop', detail: 'Move in front of a plain wall, trees, or an open street. Remove clutter, bright signs and other people from behind you.', applies: ({ o }) => ['busy', 'distracting', 'cluttered_personal'].includes(o.background), fix: (s) => edit(s, (o) => { o.background = 'clean'; }) },
  // ---- authenticity
  { id: 'filter', factor: 'authenticity', title: 'Turn off beauty filters and heavy edits', detail: 'People can usually tell, and meeting someone who looks different from their photos is the quickest way to lose trust. Light colour correction is fine.', applies: ({ o }) => o.authenticity.heavyFilter, fix: (s) => edit(s, (o) => { o.authenticity.heavyFilter = false; }) },
  { id: 'ai', factor: 'authenticity', title: 'Use a real photo of yourself', detail: 'AI-generated images are against most apps\' rules and matches will notice.', applies: ({ o }) => o.authenticity.looksAiGenerated !== 'unlikely', fix: (s) => edit(s, (o) => { o.authenticity.looksAiGenerated = 'unlikely'; }) },
  { id: 'screenshot', factor: 'authenticity', title: 'Upload the original photo, not a screenshot', detail: 'Screenshots and photos of screens lose quality and add borders, glare and interface elements.', applies: ({ o }) => o.authenticity.screenshotOrScreenPhoto, fix: (s) => edit(s, (o) => { o.authenticity.screenshotOrScreenPhoto = false; }) },
  { id: 'overlay', factor: 'authenticity', title: 'Remove text, stickers or watermarks', detail: 'Overlays hide your face and make the photo look like an ad or a meme.', applies: ({ o }) => o.authenticity.textOrWatermarkOverlay, fix: (s) => edit(s, (o) => { o.authenticity.textOrWatermarkOverlay = false; }) },
  { id: 'mirror', factor: 'authenticity', title: 'Ask a friend to take it (or use a timer)', detail: 'A photo someone else takes lets you pose naturally and look at the lens. Mirror selfies show clutter and a phone in front of your face.', applies: ({ o }) => o.authenticity.selfieStyle === 'mirror', fix: (s) => edit(s, (o) => { o.authenticity.selfieStyle = 'taken_by_someone'; }) },
  // ---- personality
  { id: 'context', factor: 'personality', title: 'Show something you enjoy in a later photo', detail: 'Keep this one as a clear portrait. In your second and third photos, show a hobby, a trip, or a pet. It gives matches something to start a chat with.', applies: ({ o }) => !o.showsActivityOrContext && o.mainFace !== 'none', fix: (s) => edit(s, (o) => { o.showsActivityOrContext = true; }) },
  // ---- safety-driven (changes the cap, not the factors)
  { id: 'suggestive', factor: 'authenticity', title: 'Choose a less revealing photo', detail: 'Keep the first photo friendly and clothed. Suggestive photos are often hidden by moderation.', applies: ({ o }) => o.safety.suggestive, fix: (s) => edit(s, (o) => { o.safety.suggestive = false; }) },
  { id: 'minors', factor: 'composition', title: 'Crop out or avoid photos with children', detail: 'Other people\'s children should not appear in a dating profile photo.', applies: ({ o }) => o.safety.minorsVisible, fix: (s) => edit(s, (o) => { o.safety.minorsVisible = false; }) },
];

const priorityOf = (gain: number): Improvement['priority'] => (gain >= 1 ? 'high' : gain >= 0.4 ? 'medium' : 'low');

/**
 * Gain for each tip = (score with every applicable fix) - (score with every fix except this one).
 * Using "leave one out" means tips that must be done together (for example two things that both cap the score)
 * each get credit instead of showing 0. All numbers come from re-running the same scoring rules.
 */
export function buildImprovements(o: Observation, m: PhotoMetrics, limit = 5) {
  const start: State = { o, m };
  const applicable = ADVICE.filter((a) => a.applies(start));
  const applyAll = (skip?: string) => applicable.filter((a) => a.id !== skip).reduce((s, a) => a.fix(s), start);
  const full = scoreCore(applyAll().o, applyAll().m).score;

  const ranked = applicable
    .map((a) => {
      const without = applyAll(a.id);
      return { a, gain: Math.round((full - scoreCore(without.o, without.m).score) * 10) / 10 };
    })
    .filter((x) => x.gain >= 0.1)
    .sort((x, y) => y.gain - x.gain)
    .slice(0, limit);

  const shown = ranked.reduce((s, x) => x.a.fix(s), start);
  const projectedScore = Math.min(9.5, Math.max(scoreCore(o, m).score, scoreCore(shown.o, shown.m).score));

  const improvements: Improvement[] = ranked.map(({ a, gain }) => ({ id: a.id, factor: a.factor, title: a.title, detail: a.detail, gain, priority: priorityOf(gain) }));
  return { improvements, projectedScore: Math.round(projectedScore * 10) / 10 };
}
