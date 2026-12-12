import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auth } from '../../../src/auth.ts';
import authRoutes from '../../../src/routes/auth.routes.ts';

vi.mock('../../../src/auth.ts', () => ({
  auth: {
    api: {
      verifyEmail: vi.fn(),
    },
  },
}));

const app = express();
app.use(authRoutes);
const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('email verification route', () => {
  it('verifies the supplied token and redirects to sign in', async () => {
    vi.mocked(auth.api.verifyEmail).mockResolvedValue({ status: true });

    const response = await request(app)
      .get('/api/auth/verify-email')
      .query({ token: 'verification-token' });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(`${clientUrl}/#/login?verified=true`);
    expect(auth.api.verifyEmail).toHaveBeenCalledWith({
      query: { token: 'verification-token' },
    });
  });

  it('redirects to sign in with a failure state when the token is missing', async () => {
    const response = await request(app).get('/api/auth/verify-email');

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(`${clientUrl}/#/login?verified=false`);
    expect(auth.api.verifyEmail).not.toHaveBeenCalled();
  });
});
