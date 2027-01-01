import multer from 'multer';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import { sanitizeFilename } from '../utils/filename.js';
import { ALLOWED_FILE_TYPES } from '../models/Document.js';

const DECLARED_MIMES = [...ALLOWED_FILE_TYPES, 'image/jpg'];
export const ALLOWED_MIME_LABEL = 'PDF, JPG or PNG';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxFileBytes,
    files: 1,
    fields: 25,
    fieldSize: 20 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    if (!DECLARED_MIMES.includes(String(file.mimetype).toLowerCase())) {
      callback(new ApiError(400, `Only ${ALLOWED_MIME_LABEL} files are allowed.`));
      return;
    }
    callback(null, true);
  },
});

export const uploadDocumentFile = upload.single('file');

/** Detect the real file type from magic bytes, not only the browser MIME type. */
export function detectMimeFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return null;
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(pngSignature)) {
    return 'image/png';
  }
  return null;
}

/** Validate the uploaded file and return normalized data. Throws ApiError on bad input. */
export function normalizeUploadedFile(file) {
  if (!file) return null;
  if (!file.buffer || file.buffer.length === 0) {
    throw new ApiError(400, 'The uploaded file is empty.');
  }
  if (file.buffer.length > env.maxFileBytes) {
    throw new ApiError(400, 'File is too large. The maximum size is 5 MB.');
  }

  const detected = detectMimeFromBuffer(file.buffer);
  const declared = String(file.mimetype).toLowerCase() === 'image/jpg' ? 'image/jpeg' : String(file.mimetype).toLowerCase();
  if (!detected || detected !== declared || !ALLOWED_FILE_TYPES.includes(detected)) {
    throw new ApiError(400, 'File content does not match an allowed PDF, JPG or PNG file.');
  }

  return {
    buffer: file.buffer,
    originalName: sanitizeFilename(file.originalname),
    contentType: detected,
    size: file.buffer.length,
  };
}
