import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  /** gemini | mock. "mock" never calls an AI service; it is for UI work only. */
  VISION_PROVIDER: z.enum(['gemini', 'mock']).default('gemini'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  MAX_FILE_MB: z.coerce.number().default(8),
  VISION_TIMEOUT_MS: z.coerce.number().default(40_000),
});

export const config = schema.parse(process.env);
export const MAX_FILES = 3;
