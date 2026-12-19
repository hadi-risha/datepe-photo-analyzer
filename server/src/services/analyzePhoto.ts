import type { PhotoReport } from '../../../shared/types.js';
import { config } from '../config.js';
import { AppError } from '../errors.js';
import { prepareImage } from './imageMetrics.js';
import { buildBlockedReport, buildReport } from './scoring/report.js';
import { observationSchema, type Observation } from './vision/schema.js';
import { ProviderBlockedError, ProviderUnavailableError, type VisionProvider } from './vision/types.js';

async function observe(provider: VisionProvider, image: Buffer): Promise<Observation> {
  let lastError = 'unknown';
  // Up to 3 tries with a short wait: the model is sometimes overloaded (503), rate limited (429) or returns malformed output.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 1500 * attempt));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.VISION_TIMEOUT_MS);
    try {
      const raw = await provider.observe({ data: image, mimeType: 'image/jpeg' }, controller.signal);
      const parsed = observationSchema.safeParse(raw);
      if (parsed.success) return parsed.data;
      lastError = 'AI answer did not match the schema: ' + parsed.error.issues.slice(0, 3).map((i) => i.path.join('.') + ' ' + i.message).join('; ');
    } catch (err) {
      if (err instanceof ProviderBlockedError) throw err;
      lastError = err instanceof ProviderUnavailableError ? err.message : 'AI request failed';
      if (controller.signal.aborted) lastError = 'The AI took too long to respond.';
    } finally {
      clearTimeout(timer);
    }
  }
  console.error('[vision] failed after 3 tries:', lastError);
  throw new AppError(502, 'VISION_FAILED', 'The photo could not be analysed right now. Please try again in a moment.');
}

export async function analyzePhoto(file: { originalname: string; buffer: Buffer; size: number }, provider: VisionProvider): Promise<PhotoReport> {
  const { metrics, forModel } = await prepareImage(file.buffer, file.size);
  try {
    const observation = await observe(provider, forModel);
    return buildReport(file.originalname, observation, metrics);
  } catch (err) {
    if (err instanceof ProviderBlockedError) return buildBlockedReport(file.originalname, metrics);
    throw err;
  }
}
