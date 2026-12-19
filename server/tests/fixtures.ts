import type { PhotoMetrics } from '../../shared/types.js';
import type { Observation } from '../src/services/vision/schema.js';

export const ideal = (): Observation => ({
  faceCount: 1,
  isGroupPhoto: false,
  mainFace: 'clear',
  occlusions: [],
  faceAreaRatio: 0.15,
  eyeContact: 'direct',
  expression: 'genuine_smile',
  pose: 'three_quarter',
  framing: 'head_and_shoulders',
  lighting: 'soft_even',
  focus: 'sharp',
  background: 'clean',
  authenticity: { heavyFilter: false, looksAiGenerated: 'unlikely', screenshotOrScreenPhoto: false, textOrWatermarkOverlay: false, selfieStyle: 'taken_by_someone' },
  showsActivityOrContext: true,
  safety: { explicitNudity: false, suggestive: false, violenceOrWeapons: false, hateSymbols: false, minorsVisible: false, personalInfoVisible: false, alcoholOrDrugsProminent: false },
  confidence: 1,
  evidence: { face: 'Face is fully visible.', expression: 'Relaxed smile toward the lens.', lighting: 'Window light from the front.', composition: 'Chest-up framing.', background: 'Plain wall behind.', authenticity: 'Looks like an unedited photo.' },
});

export const goodMetrics = (): PhotoMetrics => ({
  format: 'jpeg', width: 1080, height: 1350, megapixels: 1.5, aspectRatio: 0.8, fileSizeKB: 400,
  sharpness: 0.9, exposure: 0.95, meanLuma: 120, clippedHighlights: 0, clippedShadows: 0,
});
