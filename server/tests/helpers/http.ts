import express, { type ErrorRequestHandler, type Express, type Router } from 'express';
import CustomError from '../../src/errors/CustomError.ts';

export function createApiTestApp(router: Router): Express {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', router);

  const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }

    const errorValue: unknown = error;
    if (errorValue instanceof CustomError) {
      const payload: { error: string; code?: string } = { error: errorValue.message };
      if (typeof errorValue.code === 'string') payload.code = errorValue.code;
      res.status(errorValue.statusCode).json(payload);
      return;
    }

    res.status(500).json({ error: 'Internal Server Error' });
  };
  app.use(errorHandler);

  return app;
}
