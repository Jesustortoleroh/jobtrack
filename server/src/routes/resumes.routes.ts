import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import {
  createResumeController,
  deleteResumeController,
  getResumeController,
  listResumesController,
  updateResumeController,
} from '../controllers/resume.controller.ts';

const router: Router = Router();

router.use(requireAuth);

router.get('/', listResumesController);
router.post('/', createResumeController);
router.get('/:resumeId', getResumeController);
router.patch('/:resumeId', updateResumeController);
router.delete('/:resumeId', deleteResumeController);

export default router;
