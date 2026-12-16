import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import helmet from 'helmet';
import morgan from 'morgan';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { toNodeHandler } from 'better-auth/node';

// Local Imports
import { auth } from './auth.ts';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger.ts';
import routes from './routes/index.ts';
import applicationRoutes from './routes/applications.routes.ts';
import dashboardRoutes from './routes/dashboard.routes.ts';
import notesRoutes from './routes/notes.routes.ts';
import eventsRoutes from './routes/events.routes.ts';
import contactsRoutes from './routes/contacts.routes.ts';
import resumeRoutes from './routes/resumes.routes.ts';
import userRoutes from './routes/users.routes.ts';
import EntityNotFoundError from './errors/EntityNotFoundError.ts';
import { globalErrorHandler } from './middleware/error.middleware.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverDirectory = path.dirname(__dirname);
const publicDirectory = path.join(serverDirectory, 'public');

const app: express.Application = express();
app.set('trust proxy', 1);

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  }),
);

app.get('/api-docs.json', (_req, res) => {
  res.json(swaggerSpec);
});

const authLimiter = rateLimit({
  limit: 20,
  windowMs: 15 * 60 * 1000,
  message: 'Too many authentication requests from this IP, please try again in 15 minutes!',
});

const limiter = rateLimit({
  limit: 100, // <-- Updated from 'max' to 'limit' for consistency
  windowMs: 60 * 60 * 1000,
  message: 'Too many requests from this IP, please try again in an hour!',
});

app.use('/api/auth', authLimiter);
app.use('/api', limiter);

// --- 1. BETTER AUTH HANDLER ---
// This must be mounted BEFORE express.json() so Better-Auth can handle its own body parsing.
// Using '/api/auth/*splat' for Express 5.
app.all('/api/auth/*splat', toNodeHandler(auth));

// --- 2. GLOBAL MIDDLEWARES ---
app.use(express.static(publicDirectory));
app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: '10kb' }));

app.use(helmet());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// --- 3. ROUTES ---
app.use('/api/v1/', routes);
app.use('/api/applications', applicationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api', notesRoutes);
app.use('/api', eventsRoutes);
app.use('/api', contactsRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/users', userRoutes);

app.get('/', (_req, res) => {
  res.status(200).json({
    service: 'JobTrack API',
    status: 'running',
    message: 'The JobTrack backend is running.',
    endpoints: {
      health: '/health',
      apiV1: '/api/v1/',
    },
  });
});

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'success', message: 'Server is running' });
});

app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(null, {
    swaggerUrl: '/api-docs.json',
    swaggerOptions: { validatorUrl: null },
  }),
);

// --- 4. ERROR HANDLING ---
app.use((req, res, next) => {
  next(
    new EntityNotFoundError({
      message: `Can't find ${req.originalUrl} on this server!`,
      code: 'ERR_NF',
      statusCode: 404,
    }),
  );
});

app.use(globalErrorHandler);

export default app;