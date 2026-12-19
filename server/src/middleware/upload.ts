import multer from 'multer';
import { config, MAX_FILES } from '../config.js';
import { AppError } from '../errors.js';

export const upload = multer({
  storage: multer.memoryStorage(), // photos live in memory only and are never written to disk
  limits: { fileSize: config.MAX_FILE_MB * 1024 * 1024, files: MAX_FILES },
  fileFilter: (_req, file, cb) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.mimetype)) return cb(new AppError(415, 'UNSUPPORTED_FORMAT', 'Please use a JPG, PNG or WebP photo.'));
    cb(null, true);
  },
}).array('photos', MAX_FILES);
