/**
 * @file backend/src/routes/suporte.routes.js
 * @description Rotas REST para cotas de tokens da IA de suporte 24h no Supabase.
 */

import { Router } from 'express';
import * as suporteController from '../controllers/suporte.controller.js';

const router = Router();

router.get('/cota', suporteController.obterCota);
router.post('/consumir', suporteController.consumir);

export default router;
