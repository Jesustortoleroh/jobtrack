import { Router } from 'express';
import applicationRoutes from './applications.routes.ts';
import dashboardRoutes from './dashboard.routes.ts';
import notesRoutes from './notes.routes.ts';
import eventsRoutes from './events.routes.ts';
import contactsRoutes from './contacts.routes.ts';
import resumeRoutes from './resumes.routes.ts';

const router: Router = Router();

// The home page route
router.get('/', (req, res) => {
  res.json({ title: 'API V1' });
});

router.use('/applications', applicationRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/', notesRoutes);
router.use('/', eventsRoutes);
router.use('/', contactsRoutes);
router.use('/resumes', resumeRoutes);

export default router;
