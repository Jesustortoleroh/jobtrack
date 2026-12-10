import { isAPIError } from 'better-auth/api';
import { fromNodeHeaders } from 'better-auth/node';
import type { NextFunction, RequestHandler, Response } from 'express';
import { auth } from '../auth.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sendBadRequest(res: Response, message: string) {
  res.status(400).json({ error: { message } });
}

function handleAuthError(error: unknown, res: Response, next: NextFunction) {
  if (isAPIError(error) && error.statusCode < 500) {
    sendBadRequest(res, error.message);
    return;
  }

  next(error);
}

export const updateUser: RequestHandler = async (req, res, next) => {
  if (!isRecord(req.body) || typeof req.body.name !== 'string' || !req.body.name.trim()) {
    sendBadRequest(res, 'A non-empty name is required.');
    return;
  }

  const currentUser = req.auth?.user;
  if (!currentUser) {
    res.status(401).json({ error: { message: 'Unauthorized' } });
    return;
  }

  if (req.body.email !== undefined && typeof req.body.email !== 'string') {
    sendBadRequest(res, 'Email must be a string.');
    return;
  }

  const requestedEmail =
    typeof req.body.email === 'string' ? req.body.email.trim() : currentUser.email;
  if (!requestedEmail) {
    sendBadRequest(res, 'Email cannot be empty.');
    return;
  }

  if (requestedEmail.toLowerCase() !== currentUser.email.toLowerCase()) {
    sendBadRequest(res, 'Email changes are unavailable until email verification is configured.');
    return;
  }

  const headers = fromNodeHeaders(req.headers);
  try {
    const result = await auth.api.updateUser({
      headers,
      body: { name: req.body.name.trim() },
    });

    if (!result.status) {
      sendBadRequest(res, 'Could not update the user profile.');
      return;
    }

    const session = await auth.api.getSession({ headers });
    if (!session) {
      res.status(401).json({ error: { message: 'Unauthorized' } });
      return;
    }

    res.status(200).json({ data: session.user });
  } catch (error) {
    handleAuthError(error, res, next);
  }
};

export const changePassword: RequestHandler = async (req, res, next) => {
  if (
    !isRecord(req.body) ||
    typeof req.body.currentPassword !== 'string' ||
    !req.body.currentPassword ||
    typeof req.body.newPassword !== 'string' ||
    !req.body.newPassword
  ) {
    sendBadRequest(res, 'Current and new passwords are required.');
    return;
  }

  try {
    await auth.api.changePassword({
      headers: fromNodeHeaders(req.headers),
      body: {
        currentPassword: req.body.currentPassword,
        newPassword: req.body.newPassword,
      },
    });

    res.status(200).json({ data: { success: true } });
  } catch (error) {
    handleAuthError(error, res, next);
  }
};
