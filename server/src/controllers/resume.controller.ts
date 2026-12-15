import type { Request, RequestHandler } from 'express';
import CustomError from '../errors/CustomError.ts';
import { validateCreateResumeBody, validateUpdateResumeBody } from '../models/resume.schema.ts';
import {
  createResume as createResumeService,
  deleteResume as deleteResumeService,
  getResumeById as getResumeByIdService,
  listResumes,
  openResumeFile,
  removeResumeFile,
  updateResume as updateResumeService,
  uploadResumeFile,
} from '../services/resume.service.ts';

function getUserId(req: Request): string {
  const userId = req.auth?.user.id;
  if (!userId) {
    throw new CustomError({ message: 'Unauthorized', statusCode: 401, code: 'ERR_AUTH' });
  }
  return userId;
}

function routeParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== 'string' || !value) {
    throw new CustomError({
      message: 'Invalid route parameter',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return value;
}

export const listResumesController: RequestHandler = async (req, res, next) => {
  try {
    res.json({ data: await listResumes(getUserId(req)) });
  } catch (error) {
    next(error);
  }
};

export const createResumeController: RequestHandler = async (req, res, next) => {
  try {
    const data = validateCreateResumeBody(req.body);
    const resume = await createResumeService(data, getUserId(req));
    res.status(201).json({ data: resume });
  } catch (error) {
    next(error);
  }
};

export const getResumeController: RequestHandler = async (req, res, next) => {
  try {
    const resume = await getResumeByIdService(routeParam(req, 'resumeId'), getUserId(req));
    res.json({ data: resume });
  } catch (error) {
    next(error);
  }
};

export const updateResumeController: RequestHandler = async (req, res, next) => {
  try {
    const data = validateUpdateResumeBody(req.body);
    const resume = await updateResumeService(routeParam(req, 'resumeId'), data, getUserId(req));
    res.json({ data: resume });
  } catch (error) {
    next(error);
  }
};

export const deleteResumeController: RequestHandler = async (req, res, next) => {
  try {
    await deleteResumeService(routeParam(req, 'resumeId'), getUserId(req));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export const uploadResumeFileController: RequestHandler = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new CustomError({
        message: 'Choose a file to upload',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    const resume = await uploadResumeFile(routeParam(req, 'resumeId'), req.file, getUserId(req));
    res.json({ data: resume });
  } catch (error) {
    next(error);
  }
};

export const removeResumeFileController: RequestHandler = async (req, res, next) => {
  try {
    const resume = await removeResumeFile(routeParam(req, 'resumeId'), getUserId(req));
    res.json({ data: resume });
  } catch (error) {
    next(error);
  }
};

export const downloadResumeFileController: RequestHandler = async (req, res, next) => {
  try {
    const file = await openResumeFile(routeParam(req, 'resumeId'), getUserId(req));
    res.setHeader('Content-Type', file.fileType);
    if (file.fileSize) res.setHeader('Content-Length', String(file.fileSize));
    // "inline" lets the browser show a PDF in the tab; Word files still download.
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    file.stream.once('error', next);
    file.stream.pipe(res);
  } catch (error) {
    next(error);
  }
};
