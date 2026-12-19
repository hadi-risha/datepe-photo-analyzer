export interface VisionProvider {
  readonly name: string;
  readonly model: string;
  /** Returns the raw (unvalidated) observation JSON for one image. */
  observe(image: { data: Buffer; mimeType: 'image/jpeg' }, signal: AbortSignal): Promise<unknown>;
}

/** The AI service refused to look at the image (its own content policy). */
export class ProviderBlockedError extends Error {}
/** The AI service failed or timed out. */
export class ProviderUnavailableError extends Error {}
