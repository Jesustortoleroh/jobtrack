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
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Application'
 *                 pagination:
 *                   type: object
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
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Application'
 *       400:
 *         description: Bad Request
 *       401:
 *         description: Unauthorized
 */
router.post('/', createApplication);

/**
 * @swagger
 * /api/applications/{applicationId}:
 *   get:
 *     summary: Get an application and its related data
 *     tags:
 *       - Applications
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: applicationId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Application retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Application'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Application not found
 */
router.get('/:applicationId', getApplication);

/**
 * @swagger
 * /api/applications/{applicationId}:
 *   patch:
 *     summary: Update an application
 *     tags:
 *       - Applications
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: applicationId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               company:
 *                 type: string
 *               jobTitle:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [wishlist, applied, interviewing, offer, closed]
 *               priority:
 *                 type: string
 *                 enum: [low, medium, high]
 *               postingUrl:
 *                 type: string
 *                 nullable: true
 *               location:
 *                 type: string
 *                 nullable: true
 *               workArrangement:
 *                 type: string
 *                 enum: [onsite, hybrid, remote]
 *                 nullable: true
 *               salaryMin:
 *                 type: number
 *                 nullable: true
 *               salaryMax:
 *                 type: number
 *                 nullable: true
 *               salaryCurrency:
 *                 type: string
 *                 nullable: true
 *               description:
 *                 type: string
 *                 nullable: true
 *               dateApplied:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *               nextAction:
 *                 type: string
 *                 nullable: true
 *               nextActionAt:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *               closedReason:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Application updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Application'
 *       400:
 *         description: Invalid application data
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Application not found
 */
router.patch('/:applicationId', updateApplication);

/**
 * @swagger
 * /api/applications/{applicationId}/status:
 *   patch:
 *     summary: Update an application's status
 *     tags:
 *       - Applications
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: applicationId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [wishlist, applied, interviewing, offer, closed]
 *     responses:
 *       200:
 *         description: Application status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Application'
 *       400:
 *         description: Invalid application status
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Application not found
 */
router.patch('/:applicationId/status', updateApplicationStatus);

/**
 * @swagger
 * /api/applications/{applicationId}:
 *   delete:
 *     summary: Delete an application
 *     tags:
 *       - Applications
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: applicationId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Application deleted successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Application not found
 */
router.delete('/:applicationId', deleteApplication);

export default router;
