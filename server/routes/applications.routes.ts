import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAuth } from '../auth.ts';
import CustomError from '../errors/CustomError.ts';
import {
  createApplication,
  deleteApplication,
  getApplicationById,
  getApplicationsByUserId,
  updateApplication,
} from '../services/application.service.ts';

const router: Router = Router();

function getUserId(req: Request): string {
  const userId = req.auth?.user.id;
  if (!userId) {
    throw new CustomError({ message: 'Unauthorized', statusCode: 401, code: 'ERR_AUTH' });
  }
  return userId;
}

function getApplicationId(req: Request): string {
  const applicationId = req.params.applicationId;
  if (typeof applicationId !== 'string' || !applicationId) {
    throw new CustomError({
      message: 'Invalid route parameter',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return applicationId;
}

router.use(requireAuth);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await getApplicationsByUserId(getUserId(req), req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const application = await createApplication(req.body, getUserId(req));
    res.status(201).json({ data: application });
  } catch (error) {
    next(error);
  }
});

router.get('/:applicationId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const application = await getApplicationById(getApplicationId(req), getUserId(req));
    res.json({ data: application });
  } catch (error) {
    next(error);
  }
});

router.patch('/:applicationId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const application = await updateApplication(getApplicationId(req), req.body, getUserId(req));
    res.json({ data: application });
  } catch (error) {
    next(error);
  }
});

router.patch('/:applicationId/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as { status?: unknown } | undefined;
    const application = await updateApplication(
      getApplicationId(req),
      { status: body?.status },
      getUserId(req),
    );
    res.json({ data: application });
  } catch (error) {
    next(error);
  }
});

router.delete('/:applicationId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await deleteApplication(getApplicationId(req), getUserId(req));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
