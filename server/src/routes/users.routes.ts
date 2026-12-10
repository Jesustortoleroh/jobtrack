import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import { changePassword, updateUser } from '../controllers/user.controller.ts';

const router: Router = Router();

router.use(requireAuth);

router.patch('/me', updateUser);
router.patch('/me/password', changePassword);

export default router;
