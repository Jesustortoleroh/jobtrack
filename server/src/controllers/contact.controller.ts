import type { Request, RequestHandler } from 'express';
import CustomError from '../errors/CustomError.ts';
import {
  validateContactSearch,
  validateCreateContactBody,
  validateUpdateContactBody,
} from '../models/contact.schema.ts';
import {
  createContact as createContactService,
  deleteContact as deleteContactService,
  getContactById as getContactByIdService,
  linkContactToApplication as linkContactToApplicationService,
  listContacts,
  unlinkContactFromApplication as unlinkContactFromApplicationService,
  updateContact as updateContactService,
} from '../services/contact.service.ts';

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

export const listContactsController: RequestHandler = async (req, res, next) => {
  try {
    const search = validateContactSearch(req.query.search);
    res.json({ data: await listContacts(getUserId(req), search) });
  } catch (error) {
    next(error);
  }
};

export const createContactController: RequestHandler = async (req, res, next) => {
  try {
    const data = validateCreateContactBody(req.body);
    const contact = await createContactService(data, getUserId(req));
    res.status(201).json({ data: contact });
  } catch (error) {
    next(error);
  }
};

export const getContactController: RequestHandler = async (req, res, next) => {
  try {
    const contact = await getContactByIdService(routeParam(req, 'contactId'), getUserId(req));
    res.json({ data: contact });
  } catch (error) {
    next(error);
  }
};

export const updateContactController: RequestHandler = async (req, res, next) => {
  try {
    const data = validateUpdateContactBody(req.body);
    const contact = await updateContactService(routeParam(req, 'contactId'), data, getUserId(req));
    res.json({ data: contact });
  } catch (error) {
    next(error);
  }
};

export const deleteContactController: RequestHandler = async (req, res, next) => {
  try {
    await deleteContactService(routeParam(req, 'contactId'), getUserId(req));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export const linkContactController: RequestHandler = async (req, res, next) => {
  try {
    const contact = await linkContactToApplicationService(
      routeParam(req, 'applicationId'),
      routeParam(req, 'contactId'),
      getUserId(req),
    );
    res.json({ data: contact });
  } catch (error) {
    next(error);
  }
};

export const unlinkContactController: RequestHandler = async (req, res, next) => {
  try {
    const contact = await unlinkContactFromApplicationService(
      routeParam(req, 'applicationId'),
      routeParam(req, 'contactId'),
      getUserId(req),
    );
    res.json({ data: contact });
  } catch (error) {
    next(error);
  }
};
