import { betterAuth } from 'better-auth';
import { mongodbAdapter } from '@better-auth/mongo-adapter';
import { getDatabase } from './database/index.ts';
import { fromNodeHeaders } from 'better-auth/node';
import type { NextFunction, Request, Response } from 'express';

// We get the database instance that was already initialized in app.ts
const db = getDatabase();
const useCrossSiteCookies = process.env.CLIENT_URL?.startsWith('https://') ?? false;
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (Boolean(googleClientId) !== Boolean(googleClientSecret)) {
  throw new Error('GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must both be configured');
}

export const auth = betterAuth({
  database: mongodbAdapter(db),
  trustedOrigins: [process.env.CLIENT_URL || 'http://localhost:5173'],
  socialProviders:
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        }
      : undefined,
  advanced: {
    defaultCookieAttributes: {
      sameSite: useCrossSiteCookies ? 'none' : 'lax',
      secure: useCrossSiteCookies,
    },
    database: {
      joins: true,
    },
  },
  emailAndPassword: {
    enabled: true,
  },
});

type AuthSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

declare global {
  // Express request augmentation is defined through its global Express namespace.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthSession;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    req.auth = session;
    next();
  } catch (error) {
    console.error('Session validation failed:', error);
    res.status(500).json({ error: 'Unable to validate session' });
  }
}
