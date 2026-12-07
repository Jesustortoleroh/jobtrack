import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import {
  createApplication,
  deleteApplication,
  getApplication,
  listApplications,
  updateApplication,
  updateApplicationStatus,
} from '../controllers/application.controller.ts';

const router: Router = Router();

router.use(requireAuth);

/**
 * @swagger
 * /api/applications:
 *   get:
 *     summary: Get the authenticated user's applications
 *     tags:
 *       - Applications
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Applications retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/', listApplications);

/**
 * @swagger
 * /api/applications:
 *   post:
 *     summary: Create an application
 *     tags:
 *       - Applications
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - company
 *               - jobTitle
 *             properties:
 *               company:
 *                 type: string
 *               jobTitle:
 *                 type: string
 *     responses:
 *       201:
 *         description: Application created successfully
 *       400:
 *         description: Bad Request
 *       401:
 *         description: Unauthorized
 */
router.post('/', createApplication);

router.get('/:applicationId', getApplication);

router.patch('/:applicationId', updateApplication);

router.patch('/:applicationId/status', updateApplicationStatus);

router.delete('/:applicationId', deleteApplication);

export default router;
