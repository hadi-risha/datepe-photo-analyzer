import sharp, { type Metadata } from 'sharp';
import type { PhotoMetrics } from '../../../shared/types.js';
import { AppError } from '../errors.js';

const ALLOWED = new Set(['jpeg', 'png', 'webp']);
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

export interface PreparedImage {
  metrics: PhotoMetrics;
  /** Re-encoded JPEG for the vision model: rotated upright, max 1024px, all metadata (EXIF/GPS) stripped. */
  forModel: Buffer;
}

/** Variance of the Laplacian on a grey image: a standard focus measure. */
function laplacianVariance(grey: Buffer, w: number, h: number, x0: number, y0: number, x1: number, y1: number) {
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = Math.max(1, y0); y < Math.min(h - 1, y1); y++) {
    for (let x = Math.max(1, x0); x < Math.min(w - 1, x1); x++) {
      const i = y * w + x;
      const v = 4 * grey[i]! - grey[i - 1]! - grey[i + 1]! - grey[i - w]! - grey[i + w]!;
      sum += v;
      sumSq += v * v;
      n++;
    }
  }
  if (n === 0) return 0;
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

/** Maps Laplacian variance (on a <=512px grey image) to 0..1. ~20 is clearly soft, ~400 is crisp. */
export function sharpnessScore(variance: number) {
  const lo = Math.log10(20);
  const hi = Math.log10(400);
  return clamp((Math.log10(variance + 1) - lo) / (hi - lo));
}

/**
 * Exposure from the histogram only. We deliberately do NOT aim for a "bright face":
 * the mean-brightness band is wide and clipping is what we punish, so a well exposed
 * photo of a person with darker skin is never marked down for being darker.
 */
export function exposureScore(meanLuma: number, clippedHighlights: number, clippedShadows: number, contrastStd: number) {
  let s = 1;
  if (meanLuma < 40) s -= ((40 - meanLuma) / 40) * 0.6;
  if (meanLuma > 215) s -= ((meanLuma - 215) / 40) * 0.6;
  if (clippedHighlights > 0.15) s -= Math.min(0.5, (clippedHighlights - 0.15) * 2);
  if (clippedShadows > 0.35) s -= Math.min(0.4, (clippedShadows - 0.35) * 1.5);
  if (contrastStd < 25) s -= 0.2;
  return clamp(s);
}

export async function prepareImage(file: Buffer, fileSizeBytes: number): Promise<PreparedImage> {
  let meta: Metadata;
  try {
    meta = await sharp(file, { failOn: 'error' }).metadata();
  } catch {
    throw new AppError(415, 'UNREADABLE_IMAGE', 'This file could not be read as an image.');
  }
  const format = meta.format ?? 'unknown';
  if (!ALLOWED.has(format)) {
    throw new AppError(415, 'UNSUPPORTED_FORMAT', 'Please use a JPG, PNG or WebP photo.');
  }
  // EXIF orientation 5-8 means the stored width/height are swapped relative to what people see.
  const swapped = (meta.orientation ?? 1) >= 5;
  const width = (swapped ? meta.height : meta.width) ?? 0;
  const height = (swapped ? meta.width : meta.height) ?? 0;
  if (!width || !height) throw new AppError(415, 'UNREADABLE_IMAGE', 'This file could not be read as an image.');

  const { data: grey, info } = await sharp(file).rotate().resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true }).greyscale().raw().toBuffer({ resolveWithObject: true });

  // Focus is measured on the central 60% where the subject normally is, so a soft
  // portrait-mode background does not make a sharp face look blurry.
  const w = info.width;
  const h = info.height;
  const variance = laplacianVariance(grey, w, h, Math.floor(w * 0.2), Math.floor(h * 0.2), Math.ceil(w * 0.8), Math.ceil(h * 0.8));

  let sum = 0;
  let sumSq = 0;
  let hi = 0;
  let lo = 0;
  for (const v of grey) {
    sum += v;
    sumSq += v * v;
    if (v >= 250) hi++;
    if (v <= 5) lo++;
  }
  const n = grey.length;
  const mean = sum / n;
  const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  const clippedHighlights = hi / n;
  const clippedShadows = lo / n;

  const forModel = await sharp(file).rotate().resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();

  return {
    forModel,
    metrics: {
      format,
      width,
      height,
      megapixels: Math.round(((width * height) / 1e6) * 10) / 10,
      aspectRatio: Math.round((width / height) * 100) / 100,
      fileSizeKB: Math.round(fileSizeBytes / 1024),
      sharpness: Math.round(sharpnessScore(variance) * 100) / 100,
      exposure: Math.round(exposureScore(mean, clippedHighlights, clippedShadows, std) * 100) / 100,
      meanLuma: Math.round(mean),
      clippedHighlights: Math.round(clippedHighlights * 1000) / 1000,
      clippedShadows: Math.round(clippedShadows * 1000) / 1000,
    },
  };
}
