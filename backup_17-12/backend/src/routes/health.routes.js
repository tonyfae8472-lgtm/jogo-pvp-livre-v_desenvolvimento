/**
 * @file backend/routes/health.routes.js
 * @description Rotas de verificação de saúde da API.
 */

import { Router } from 'express';
import { obterSaude } from '../controllers/health.controller.js';

const router = Router();

router.get('/', obterSaude);

export default router;
