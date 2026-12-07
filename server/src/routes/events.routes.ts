import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import {
  createEventController,
  deleteEventController,
  getEventController,
  listEventsController,
  updateEventController,
} from '../controllers/event.controller.ts';

const router: Router = Router();

router.use(requireAuth);

router.get('/events', listEventsController);
router.post('/applications/:applicationId/events', createEventController);
router.get('/events/:eventId', getEventController);
router.patch('/events/:eventId', updateEventController);
router.delete('/events/:eventId', deleteEventController);

export default router;
