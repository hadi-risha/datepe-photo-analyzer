import { config } from '../../config.js';
import { createGeminiProvider } from './gemini.js';
import { createMockProvider } from './mock.js';
import type { VisionProvider } from './types.js';

export function createProvider(): VisionProvider {
  if (config.VISION_PROVIDER === 'mock') return createMockProvider();
  if (!config.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing. Add it to server/.env (see .env.example), or set VISION_PROVIDER=mock for UI-only work.');
  }
  return createGeminiProvider(config.GEMINI_API_KEY, config.GEMINI_MODEL);
}
