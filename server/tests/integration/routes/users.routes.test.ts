import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { auth } from '../../../src/auth.ts';
import usersRoutes from '../../../src/routes/users.routes.ts';
import { createApiTestApp } from '../../helpers/http.ts';

vi.mock('../../../src/auth.ts', () => ({
  auth: {
    api: {
      updateUser: vi.fn(),
      getSession: vi.fn(),
      changePassword: vi.fn(),
    },
  },
  requireAuth: (req: Request, res: Response, next: NextFunction) => {
    const userId = req.get('x-test-user');
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    Reflect.set(req, 'auth', { user: { id: userId, email: 'person@example.com' } });
    next();
  },
}));

const app = createApiTestApp(usersRoutes);
const now = new Date('2026-01-01T00:00:00.000Z');
function objectValue(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError('Expected a JSON object');
  }
  return value as Record<string, unknown>;
}

const updatedSession: NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>> = {
  session: {
    id: 'session-1',
    createdAt: now,
    updatedAt: now,
    userId: 'user-1',
    expiresAt: new Date('2027-01-01T00:00:00.000Z'),
    token: 'test-token',
  },
  user: {
    id: 'user-1',
    createdAt: now,
    updatedAt: now,
    email: 'person@example.com',
    emailVerified: false,
    name: 'Updated Name',
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth.api.updateUser).mockResolvedValue({ status: true });
  vi.mocked(auth.api.getSession).mockResolvedValue(updatedSession);
  vi.mocked(auth.api.changePassword).mockResolvedValue({
    token: null,
    user: updatedSession.user,
  });
});

describe('user routes', () => {
  it('updates the name and returns the current user', async () => {
    const response = await request(app)
      .patch('/api/v1/me')
      .set('x-test-user', 'user-1')
      .send({ name: ' Updated Name ', email: 'person@example.com' });

    expect(response.status).toBe(200);
    expect(objectValue(objectValue(response.body).data)).toMatchObject({
      id: 'user-1',
      name: 'Updated Name',
      email: 'person@example.com',
    });
    expect(auth.api.updateUser).toHaveBeenCalledWith(
      expect.objectContaining({ body: { name: 'Updated Name' } }),
    );
  });

  it('rejects email changes until verification is configured', async () => {
    const response = await request(app)
      .patch('/api/v1/me')
      .set('x-test-user', 'user-1')
      .send({ name: 'Updated Name', email: 'new@example.com' });

    expect(response.status).toBe(400);
    expect(objectValue(objectValue(response.body).error).message).toContain(
      'Email changes are unavailable',
    );
    expect(auth.api.updateUser).not.toHaveBeenCalled();
  });

  it('changes the password without returning Better Auth session tokens', async () => {
    const response = await request(app)
      .patch('/api/v1/me/password')
      .set('x-test-user', 'user-1')
      .send({ currentPassword: 'current-password', newPassword: 'new-password' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { success: true } });
    expect(auth.api.changePassword).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { currentPassword: 'current-password', newPassword: 'new-password' },
      }),
    );
  });

  it('protects the profile endpoints', async () => {
    const response = await request(app).patch('/api/v1/me').send({
      name: 'Updated Name',
      email: 'person@example.com',
    });

    expect(response.status).toBe(401);
  });
});
