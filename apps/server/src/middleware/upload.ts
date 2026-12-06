import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_AVATAR_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const ALLOWED_MEDIA_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/webm',
  'audio/ogg',
  'video/mp4',
  'video/webm',
  'application/octet-stream', // Verified afterwards via inspectAndValidateLectureMediaFile magic bytes
]);

const ALLOWED_RESOURCE_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/markdown',
  'text/vtt',
  'application/x-subrip',
  'text/srt',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/octet-stream', // Android document picker fallback, verified later via magic bytes
]);

export const avatarUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_BYTES,
    files: 1,
  },
  fileFilter(_req, file, callback) {
    if (!ALLOWED_AVATAR_MIMES.has(file.mimetype)) {
      callback(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Profile image must be PNG, JPEG, or WEBP format',
        ),
      );
      return;
    }
    callback(null, true);
  },
});

export const resourceUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxResourceFileBytes,
    files: 1,
  },
  fileFilter(_req, file, callback) {
    if (!ALLOWED_RESOURCE_MIMES.has(file.mimetype)) {
      callback(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Unsupported file MIME type. Allowed: PDF, DOCX, PPTX, TXT, PNG, JPEG, WEBP.',
        ),
      );
      return;
    }
    callback(null, true);
  },
});

export const lectureMediaUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxMediaFileBytes,
    files: 1,
  },
  fileFilter(_req, file, callback) {
    const cleanMime = (file.mimetype ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
    if (!ALLOWED_MEDIA_MIMES.has(cleanMime)) {
      callback(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Unsupported media MIME type. Allowed: MP3, WAV, M4A, MP4, WebM, OGG.',
        ),
      );
      return;
    }
    callback(null, true);
  },
});

export function detectImageExtensionFromMagicBytes(
  buffer: Buffer,
): 'png' | 'jpg' | 'webp' | null {
  if (buffer.length < 12) return null;

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}
