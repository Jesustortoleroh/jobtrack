import express, { type Router } from 'express';
import { auth } from '../auth.ts';

const router: Router = express.Router();
const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

router.get('/api/auth/verify-email', async (req, res) => {
  const token = req.query.token;

  if (typeof token !== 'string' || token.length === 0) {
    res.redirect(302, `${clientUrl}/#/login?verified=false`);
    return;
  }

  try {
    const result = await auth.api.verifyEmail({ query: { token } });
    res.redirect(302, `${clientUrl}/#/login?verified=${result?.status === true}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Email verification failed:', message);
    res.redirect(302, `${clientUrl}/#/login?verified=false`);
  }
});

export default router;
