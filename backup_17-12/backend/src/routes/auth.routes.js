/**
 * @file backend/src/routes/auth.routes.js
 * @description Rotas de autenticação (JWT + bcrypt + rate limit dedicado).
 */

import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { exigirAuth } from '../middlewares/auth.middleware.js';
import { limitadorAuth } from '../middlewares/rateLimit.middleware.js';

const router = Router();

router.post('/registrar', limitadorAuth, authController.registrar);
router.post('/login', limitadorAuth, authController.login);
router.post('/firebase-sync', limitadorAuth, authController.sincronizarFirebase);
router.get('/me', exigirAuth, authController.me);

export default router;
