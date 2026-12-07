import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import {
  createNoteController,
  deleteNoteController,
  getActivityController,
  listNotesController,
  updateNoteController,
} from '../controllers/note.controller.ts';

const router: Router = Router();

router.use(requireAuth);

router.get('/applications/:applicationId/notes', listNotesController);
router.post('/applications/:applicationId/notes', createNoteController);
router.patch('/notes/:noteId', updateNoteController);
router.delete('/notes/:noteId', deleteNoteController);
router.get('/applications/:applicationId/activity', getActivityController);

export default router;
