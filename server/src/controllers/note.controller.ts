import type { Request, RequestHandler } from 'express';
import CustomError from '../errors/CustomError.ts';
import { validateCreateNoteBody, validateUpdateNoteBody } from '../models/note.schema.ts';
import {
  createNote as createNoteService,
  deleteNote as deleteNoteService,
  getApplicationActivity,
  listNotes,
  updateNote as updateNoteService,
} from '../services/note.service.ts';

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

export const listNotesController: RequestHandler = async (req, res, next) => {
  try {
    const notes = await listNotes(routeParam(req, 'applicationId'), getUserId(req));
    res.json({ data: notes });
  } catch (error) {
    next(error);
  }
};

export const createNoteController: RequestHandler = async (req, res, next) => {
  try {
    const data = validateCreateNoteBody(req.body);
    const note = await createNoteService(routeParam(req, 'applicationId'), data, getUserId(req));
    res.status(201).json({ data: note });
  } catch (error) {
    next(error);
  }
};

export const updateNoteController: RequestHandler = async (req, res, next) => {
  try {
    const data = validateUpdateNoteBody(req.body);
    const note = await updateNoteService(routeParam(req, 'noteId'), data, getUserId(req));
    res.json({ data: note });
  } catch (error) {
    next(error);
  }
};

export const deleteNoteController: RequestHandler = async (req, res, next) => {
  try {
    await deleteNoteService(routeParam(req, 'noteId'), getUserId(req));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export const getActivityController: RequestHandler = async (req, res, next) => {
  try {
    const activity = await getApplicationActivity(routeParam(req, 'applicationId'), getUserId(req));
    res.json({ data: activity });
  } catch (error) {
    next(error);
  }
};
