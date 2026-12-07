import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import {
  createContactController,
  deleteContactController,
  getContactController,
  linkContactController,
  listContactsController,
  unlinkContactController,
  updateContactController,
} from '../controllers/contact.controller.ts';

const router: Router = Router();

router.use(requireAuth);

router.get('/contacts', listContactsController);
router.post('/contacts', createContactController);
router.get('/contacts/:contactId', getContactController);
router.patch('/contacts/:contactId', updateContactController);
router.delete('/contacts/:contactId', deleteContactController);
router.put('/applications/:applicationId/contacts/:contactId', linkContactController);
router.delete('/applications/:applicationId/contacts/:contactId', unlinkContactController);

export default router;
