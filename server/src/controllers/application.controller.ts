import type { Request, RequestHandler } from 'express';
import CustomError from '../errors/CustomError.ts';
import {
  validateCreateApplicationBody,
  validateUpdateApplicationBody,
} from '../models/application.schema.ts';
import {
  createApplication as createApplicationService,
  deleteApplication as deleteApplicationService,
  getApplicationById as getApplicationByIdService,
  getApplicationsByUserId,
  updateApplication as updateApplicationService,
} from '../services/application.service.ts';

function getUserId(req: Request): string {
  const userId = req.auth?.user.id;
  if (!userId) {
    throw new CustomError({ message: 'Unauthorized', statusCode: 401, code: 'ERR_AUTH' });
  }
  return userId;
}

function getApplicationId(req: Request): string {
  const applicationId = req.params.applicationId;
  if (typeof applicationId !== 'string' || !applicationId) {
    throw new CustomError({
      message: 'Invalid route parameter',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return applicationId;
}

export const listApplications: RequestHandler = async (req, res, next) => {
  try {
    const result = await getApplicationsByUserId(getUserId(req), req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

export const createApplication: RequestHandler = async (req, res, next) => {
  try {
    const data = validateCreateApplicationBody(req.body);
    const application = await createApplicationService(data, getUserId(req));
    res.status(201).json({ data: application });
  } catch (error) {
    next(error);
  }
};

export const getApplication: RequestHandler = async (req, res, next) => {
  try {
    const application = await getApplicationByIdService(getApplicationId(req), getUserId(req));
    res.json({ data: application });
  } catch (error) {
    next(error);
  }
};

export const updateApplication: RequestHandler = async (req, res, next) => {
  try {
    const data = validateUpdateApplicationBody(req.body);
    const application = await updateApplicationService(getApplicationId(req), data, getUserId(req));
    res.json({ data: application });
  } catch (error) {
    next(error);
  }
};

export const updateApplicationStatus: RequestHandler = async (req, res, next) => {
  try {
    const body: unknown = req.body;
    const statusBody =
      body && typeof body === 'object' && !Array.isArray(body)
        ? { status: (body as Record<string, unknown>).status }
        : body;
    const data = validateUpdateApplicationBody(statusBody);
    const application = await updateApplicationService(getApplicationId(req), data, getUserId(req));
    res.json({ data: application });
  } catch (error) {
    next(error);
  }
};

export const deleteApplication: RequestHandler = async (req, res, next) => {
  try {
    await deleteApplicationService(getApplicationId(req), getUserId(req));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};
