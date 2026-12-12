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

/**
 * @swagger
 * /api/events:
 *   get:
 *     summary: List the authenticated user's events
 *     tags:
 *       - Events
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [phone_screen, interview, assessment, follow_up, other]
 *       - in: query
 *         name: applicationId
 *         schema:
 *           type: string
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *     responses:
 *       200:
 *         description: Events retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Event'
 *       400:
 *         description: Invalid event filters
 *       401:
 *         description: Unauthorized
 */
router.get('/events', listEventsController);

/**
 * @swagger
 * /api/applications/{applicationId}/events:
 *   post:
 *     summary: Create an event for an application
 *     tags:
 *       - Events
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
 *             required: [type, title, startsAt]
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [phone_screen, interview, assessment, follow_up, other]
 *               title:
 *                 type: string
 *                 maxLength: 150
 *               startsAt:
 *                 type: string
 *                 format: date-time
 *               endsAt:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *               location:
 *                 type: string
 *                 nullable: true
 *               meetingUrl:
 *                 type: string
 *                 nullable: true
 *               participants:
 *                 type: array
 *                 items:
 *                   type: string
 *               notes:
 *                 type: string
 *                 nullable: true
 *               outcome:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Event created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Event'
 *       400:
 *         description: Invalid event data
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Application not found
 */
router.post('/applications/:applicationId/events', createEventController);

/**
 * @swagger
 * /api/events/{eventId}:
 *   get:
 *     summary: Get an event
 *     tags:
 *       - Events
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: eventId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Event retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Event'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Event not found
 */
router.get('/events/:eventId', getEventController);

/**
 * @swagger
 * /api/events/{eventId}:
 *   patch:
 *     summary: Update an event
 *     tags:
 *       - Events
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: eventId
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
 *               type:
 *                 type: string
 *                 enum: [phone_screen, interview, assessment, follow_up, other]
 *               title:
 *                 type: string
 *                 maxLength: 150
 *               startsAt:
 *                 type: string
 *                 format: date-time
 *               endsAt:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *               location:
 *                 type: string
 *                 nullable: true
 *               meetingUrl:
 *                 type: string
 *                 nullable: true
 *               participants:
 *                 type: array
 *                 items:
 *                   type: string
 *               notes:
 *                 type: string
 *                 nullable: true
 *               outcome:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Event updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Event'
 *       400:
 *         description: Invalid event data
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Event not found
 */
router.patch('/events/:eventId', updateEventController);

/**
 * @swagger
 * /api/events/{eventId}:
 *   delete:
 *     summary: Delete an event
 *     tags:
 *       - Events
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: eventId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Event deleted successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Event not found
 */
router.delete('/events/:eventId', deleteEventController);

export default router;
