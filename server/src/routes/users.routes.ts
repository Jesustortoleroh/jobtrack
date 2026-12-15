import { Router } from 'express';
import { requireAuth } from '../auth.ts';
import { changePassword, updateUser } from '../controllers/user.controller.ts';

const router: Router = Router();

router.use(requireAuth);

/**
 * @swagger
 * /api/users/me:
 *   patch:
 *     summary: Update the authenticated user's profile
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 1
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Must match the current email until email verification is configured
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         description: Invalid profile data or unsupported email change
 *       401:
 *         description: Unauthorized
 */
router.patch('/me', updateUser);

/**
 * @swagger
 * /api/users/me/password:
 *   patch:
 *     summary: Change the authenticated user's password
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 format: password
 *               newPassword:
 *                 type: string
 *                 format: password
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       400:
 *         description: Invalid data or current password
 *       401:
 *         description: Unauthorized
 */
router.patch('/me/password', changePassword);

export default router;
