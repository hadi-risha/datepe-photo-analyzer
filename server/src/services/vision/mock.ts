import { createHash } from 'node:crypto';
import type { Observation } from './schema.js';
import type { VisionProvider } from './types.js';

/**
 * Offline stand-in used only for UI development (VISION_PROVIDER=mock).
 * It does NOT look at the picture: it derives a stable fake observation from the file hash,
 * and the API marks the response as "mock" so the UI shows a visible demo banner.
 */
export function createMockProvider(): VisionProvider {
  return {
    name: 'mock',
    model: 'none',
    async observe(image) {
      const h = createHash('sha256').update(image.data).digest();
      const pick = <T,>(items: T[], i: number) => items[(h[i] ?? 0) % items.length] as T;
      const obs: Observation = {
        faceCount: 1,
        isGroupPhoto: false,
        mainFace: pick(['clear', 'clear', 'mostly_clear', 'partly_hidden'] as const, 0),
        occlusions: pick([[], [], ['hair_over_face'], ['sunglasses']] as Observation['occlusions'][], 1),
        faceAreaRatio: 0.06 + ((h[2] ?? 0) % 20) / 100,
        eyeContact: pick(['direct', 'near_direct', 'looking_away'] as const, 3),
        expression: pick(['genuine_smile', 'soft_smile', 'neutral_relaxed', 'stiff_or_blank'] as const, 4),
        pose: pick(['natural_frontal', 'three_quarter', 'looking_down_or_up'] as const, 5),
        framing: pick(['head_and_shoulders', 'upper_body', 'close_headshot', 'far_away'] as const, 6),
        lighting: pick(['soft_even', 'good_natural', 'harsh_shadows', 'dim'] as const, 7),
        focus: pick(['sharp', 'sharp', 'slightly_soft', 'blurry'] as const, 8),
        background: pick(['clean', 'pleasant_context', 'busy', 'distracting'] as const, 9),
        authenticity: {
          heavyFilter: (h[10] ?? 0) % 7 === 0,
          looksAiGenerated: 'unlikely',
          screenshotOrScreenPhoto: false,
          textOrWatermarkOverlay: false,
          selfieStyle: pick(['arm_length', 'taken_by_someone', 'mirror'] as const, 11),
        },
        showsActivityOrContext: (h[12] ?? 0) % 2 === 0,
        safety: {
          explicitNudity: false,
          suggestive: false,
          violenceOrWeapons: false,
          hateSymbols: false,
          minorsVisible: false,
          personalInfoVisible: false,
          alcoholOrDrugsProminent: false,
        },
        confidence: 0.8,
        evidence: {
          face: 'Demo mode: no AI looked at this photo.',
          expression: 'Demo mode: no AI looked at this photo.',
          lighting: 'Demo mode: no AI looked at this photo.',
          composition: 'Demo mode: no AI looked at this photo.',
          background: 'Demo mode: no AI looked at this photo.',
          authenticity: 'Demo mode: no AI looked at this photo.',
        },
      };
      return obs;
    },
  } satisfies VisionProvider;
}
