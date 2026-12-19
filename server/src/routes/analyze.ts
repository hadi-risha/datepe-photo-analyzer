import { Router } from 'express';
import type { AnalyzeResponse, FileError, PhotoReport } from '../../../shared/types.js';
import { config } from '../config.js';
import { AppError } from '../errors.js';
import { upload } from '../middleware/upload.js';
import { analyzePhoto } from '../services/analyzePhoto.js';
import { compare } from '../services/scoring/compare.js';
import { RUBRIC_VERSION, rubricInfo } from '../services/scoring/rubric.js';
import type { VisionProvider } from '../services/vision/types.js';

export function analyzeRouter(provider: VisionProvider) {
  const router = Router();

  router.get('/health', (_req, res) => res.json({ ok: true, provider: provider.name }));
  router.get('/rubric', (_req, res) => res.json(rubricInfo()));

  router.post('/analyze', (req, res, next) => {
    upload(req, res, async (uploadErr) => {
      try {
        if (uploadErr) {
          if (uploadErr instanceof AppError) throw uploadErr;
          const code = (uploadErr as { code?: string }).code;
          if (code === 'LIMIT_FILE_SIZE') throw new AppError(413, 'FILE_TOO_LARGE', `Each photo must be under ${config.MAX_FILE_MB} MB.`);
          if (code === 'LIMIT_FILE_COUNT' || code === 'LIMIT_UNEXPECTED_FILE') throw new AppError(400, 'TOO_MANY_FILES', 'You can compare up to 3 photos at a time.');
          throw new AppError(400, 'BAD_UPLOAD', 'The upload could not be read.');
        }
        const files = (req.files as Express.Multer.File[] | undefined) ?? [];
        if (files.length === 0) throw new AppError(400, 'NO_FILE', 'Add at least one photo.');

        const started = Date.now();
        const settled = await Promise.allSettled(files.map((f) => analyzePhoto(f, provider)));
        const reports: PhotoReport[] = [];
        const errors: FileError[] = [];
        settled.forEach((r, i) => {
          const fileName = files[i]!.originalname;
          if (r.status === 'fulfilled') reports.push({ ...r.value, index: i });
          else errors.push({ fileName, message: r.reason instanceof AppError ? r.reason.message : 'This photo could not be analysed.' });
        });
        if (reports.length === 0) {
          const first = settled.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
          throw first?.reason instanceof AppError ? first.reason : new AppError(500, 'ANALYSIS_FAILED', 'This photo could not be analysed.');
        }

        const body: AnalyzeResponse = {
          reports,
          errors,
          meta: { provider: provider.name, model: provider.model, durationMs: Date.now() - started, rubricVersion: RUBRIC_VERSION },
        };
        if (reports.length > 1) {
          const { ordered, comparison } = compare(reports);
          body.reports = ordered;
          body.comparison = comparison;
        }
        res.json(body);
      } catch (err) {
        next(err);
      }
    });
  });

  return router;
}
