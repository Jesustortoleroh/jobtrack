import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import {
  createResumeController,
  deleteResumeController,
  downloadResumeFileController,
  getResumeController,
  listResumesController,
  removeResumeFileController,
  updateResumeController,
  uploadResumeFileController,
} from '../controllers/resume.controller.ts';
import { resumeFileUpload } from '../middleware/resume-upload.middleware.ts';

const router: Router = Router();

router.use(requireAuth);

router.get('/', listResumesController);
router.post('/', createResumeController);
router.get('/:resumeId', getResumeController);
router.patch('/:resumeId', updateResumeController);
router.delete('/:resumeId', deleteResumeController);
router.get('/:resumeId/file', downloadResumeFileController);
router.put('/:resumeId/file', resumeFileUpload, uploadResumeFileController);
router.delete('/:resumeId/file', removeResumeFileController);

export default router;
