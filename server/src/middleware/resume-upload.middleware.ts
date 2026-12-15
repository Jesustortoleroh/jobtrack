import type { RequestHandler } from 'express';
import multer from 'multer';
import CustomError from '../errors/CustomError.ts';

export const MAX_RESUME_FILE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_RESUME_FILE_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function uploadError(message: string, statusCode = 400): CustomError<'ERR_VALID'> {
  return new CustomError({ message, statusCode, code: 'ERR_VALID' });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_FILE_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (ALLOWED_RESUME_FILE_TYPES.has(file.mimetype)) callback(null, true);
    else callback(uploadError('Resume files must be a PDF or Word document'));
  },
}).single('file');

/** Reads one resume file from a multipart form field named "file". */
export const resumeFileUpload: RequestHandler = (req, res, next) => {
  upload(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        next(uploadError('Resume files must be 5 MB or smaller', 413));
        return;
      }
      next(uploadError('Upload one resume file in a field named "file"'));
      return;
    }
    if (error) {
      next(error);
      return;
    }
    if (!req.file) {
      next(uploadError('Choose a file to upload'));
      return;
    }
    next();
  });
};
