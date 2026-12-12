import { betterAuth } from 'better-auth';
import { mongodbAdapter } from '@better-auth/mongo-adapter';
import { Resend } from 'resend';
import { getDatabase } from './database/index.ts';
import { fromNodeHeaders } from 'better-auth/node';
import type { NextFunction, Request, Response } from 'express';

// We get the database instance that was already initialized in app.ts
const db = getDatabase();
const resendApiKey = process.env.RESEND_API_KEY;
const resend = new Resend(resendApiKey, {
  baseUrl: process.env.RESEND_API_BASE_URL,
});
const useCrossSiteCookies = process.env.CLIENT_URL?.startsWith('https://') ?? false;
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (Boolean(googleClientId) !== Boolean(googleClientSecret)) {
  throw new Error('GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must both be configured');
}

export const auth = betterAuth({
  // Provide the base URL for production redirects and cookies
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3000',

  database: mongodbAdapter(db),

  //  Explicitly allow local development, Netlify production, and Render preview
  trustedOrigins: [
    'http://localhost:5173',
    'https://jobtrack-client.netlify.app',
    'https://jobtrack-client-7xtj.onrender.com',
    process.env.CLIENT_URL || 'http://localhost:5173',
  ],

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
      // For cross-site (Netlify -> Render), we need SameSite=None and Secure=true
      sameSite: useCrossSiteCookies ? 'none' : 'lax',
      secure: useCrossSiteCookies,
    },
    database: {
      joins: true,
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, token }) => {
      const resendFromEmail = process.env.RESEND_FROM_EMAIL;
      const clientUrl = process.env.CLIENT_URL;

      if (!resendApiKey || !resendFromEmail || !clientUrl) {
        throw new Error(
          'RESEND_API_KEY, RESEND_FROM_EMAIL, and CLIENT_URL must be configured for email verification',
        );
      }

      const verificationUrl = `${clientUrl.replace(/\/+$/, '')}/#/verify-email?token=${encodeURIComponent(token)}`;
      const emailVerificationUrl = verificationUrl.replace(/&/g, '&amp;');

      void resend.emails
        .send({
          from: resendFromEmail,
          to: user.email,
          subject: 'Verify your JobTrack email',
          html: `<p>Verify your email address to finish creating your JobTrack account.</p><p><a href="${emailVerificationUrl}">Verify email address</a></p>`,
          text: `Verify your email address to finish creating your JobTrack account: ${verificationUrl}`,
        })
        .then(({ error }) => {
          if (error) {
            console.error('Failed to send verification email:', error.message);
          }
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          console.error('Failed to send verification email:', message);
        });
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['google'],
      requireLocalEmailVerified: true,
    },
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
