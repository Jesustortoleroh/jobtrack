import type { Request, RequestHandler } from 'express';
import CustomError from '../errors/CustomError.ts';
import {
  validateCreateEventBody,
  validateEventListQuery,
  validateUpdateEventBody,
} from '../models/event.schema.ts';
import {
  createEvent as createEventService,
  deleteEvent as deleteEventService,
  getEventById as getEventByIdService,
  getOwnedApplicationId,
  listEvents,
  updateEvent as updateEventService,
} from '../services/event.service.ts';

function getUserId(req: Request): string {
  const userId = req.auth?.user.id;
  if (!userId) {
    throw new CustomError({ message: 'Unauthorized', statusCode: 401, code: 'ERR_AUTH' });
  }
  return userId;
}

function routeParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== 'string') {
    throw new CustomError({
      message: 'Invalid route parameter',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return value;
}

export const listEventsController: RequestHandler = async (req, res, next) => {
  try {
    const filters = validateEventListQuery(req.query);
    res.json({ data: await listEvents(getUserId(req), filters) });
  } catch (error) {
    next(error);
  }
};

export const createEventController: RequestHandler = async (req, res, next) => {
  try {
    const userId = getUserId(req);
    const applicationId = await getOwnedApplicationId(routeParam(req, 'applicationId'), userId);
    const data = validateCreateEventBody(req.body);
    const event = await createEventService(applicationId, data, userId);
    res.status(201).json({ data: event });
  } catch (error) {
    next(error);
  }
};

export const getEventController: RequestHandler = async (req, res, next) => {
  try {
    const event = await getEventByIdService(routeParam(req, 'eventId'), getUserId(req));
    res.json({ data: event });
  } catch (error) {
    next(error);
  }
};

export const updateEventController: RequestHandler = async (req, res, next) => {
  try {
    const data = validateUpdateEventBody(req.body);
    const event = await updateEventService(routeParam(req, 'eventId'), data, getUserId(req));
    res.json({ data: event });
  } catch (error) {
    next(error);
  }
};

export const deleteEventController: RequestHandler = async (req, res, next) => {
  try {
    await deleteEventService(routeParam(req, 'eventId'), getUserId(req));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};
