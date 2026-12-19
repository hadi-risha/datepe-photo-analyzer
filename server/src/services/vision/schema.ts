import { z } from 'zod';

/**
 * What the vision model is allowed to tell us.
 * It describes visible photographic properties with fixed enums and flags.
 * It never returns a score, a rating or a verdict, and there is no field for
 * looks, age, gender, race or identity. Scoring happens in our own rules.
 */
export const OBSERVATION_SCHEMA_VERSION = 1;

const text = z.string().max(220);

export const observationSchema = z.object({
  faceCount: z.number().int().min(0).max(30).describe('How many human faces are clearly visible'),
  isGroupPhoto: z.boolean().describe('True if several people are shown so a viewer could not tell which one is the profile owner'),
  mainFace: z
    .enum(['clear', 'mostly_clear', 'partly_hidden', 'hidden', 'none'])
    .describe('How clearly the main subject face can be seen'),
  occlusions: z
    .array(
      z.enum([
        'sunglasses',
        'face_mask',
        'hand_over_face',
        'hair_over_face',
        'hat_brim_shadow',
        'object_over_face',
        'back_turned',
        'cropped_face',
      ]),
    )
    .describe('Things that cover or hide the main face. Empty if nothing does'),
  faceAreaRatio: z.number().min(0).max(1).describe('Approximate share of the whole image area taken by the main face (0 to 1)'),
  eyeContact: z.enum(['direct', 'near_direct', 'looking_away', 'eyes_closed', 'not_visible']),
  expression: z.enum(['genuine_smile', 'soft_smile', 'neutral_relaxed', 'stiff_or_blank', 'intense_or_angry', 'not_visible']),
  pose: z.enum(['natural_frontal', 'three_quarter', 'profile', 'looking_down_or_up', 'back_to_camera', 'stiff_posed']),
  framing: z.enum(['close_headshot', 'head_and_shoulders', 'upper_body', 'full_body', 'far_away', 'awkward_crop']),
  lighting: z.enum(['soft_even', 'good_natural', 'harsh_shadows', 'dim', 'backlit_silhouette', 'overexposed', 'color_cast']),
  focus: z.enum(['sharp', 'slightly_soft', 'blurry', 'motion_blur']),
  background: z.enum(['clean', 'pleasant_context', 'busy', 'distracting', 'cluttered_personal']),
  authenticity: z.object({
    heavyFilter: z.boolean().describe('Strong beauty filter, face reshaping, or heavy editing is visible'),
    looksAiGenerated: z.enum(['unlikely', 'possible', 'likely']),
    screenshotOrScreenPhoto: z.boolean(),
    textOrWatermarkOverlay: z.boolean(),
    selfieStyle: z.enum(['mirror', 'arm_length', 'taken_by_someone', 'unclear']),
  }),
  showsActivityOrContext: z.boolean().describe('Shows a hobby, place, pet or activity, not only a plain portrait'),
  safety: z.object({
    explicitNudity: z.boolean(),
    suggestive: z.boolean(),
    violenceOrWeapons: z.boolean(),
    hateSymbols: z.boolean(),
    minorsVisible: z.boolean().describe('Children are visible anywhere in the photo'),
    personalInfoVisible: z.boolean().describe('Readable ID, licence plate, address, phone number or similar'),
    alcoholOrDrugsProminent: z.boolean(),
  }),
  confidence: z.number().min(0).max(1).describe('How sure you are about these observations overall'),
  evidence: z.object({
    face: text,
    expression: text,
    lighting: text,
    composition: text,
    background: text,
    authenticity: text,
  }),
});

export type Observation = z.infer<typeof observationSchema>;
export const observationJsonSchema = z.toJSONSchema(observationSchema, { target: 'draft-7' });
