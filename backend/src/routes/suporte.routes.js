/**
 * @file backend/src/routes/suporte.routes.js
 * @description Rotas REST para cotas de tokens e moderação da IA de suporte 24h no Supabase.
 */

import { Router } from 'express';
import * as suporteController from '../controllers/suporte.controller.js';
import { moderarEntradaSuporte } from '../middlewares/moderacao.middleware.js';
import { limitadorComunitario } from '../middlewares/rateLimit.middleware.js';

const router = Router();

router.get('/cota', suporteController.obterCota);
router.post('/consumir', moderarEntradaSuporte, suporteController.consumir);
router.post('/moderar', suporteController.verificarModeracao);
router.get('/moderacao/metricas', suporteController.obterMetricas);
router.get('/comunitario', suporteController.listarComunitarioAprovado);
router.post('/comunitario/ingerir', limitadorComunitario, suporteController.ingerirComunitario);

export default router;
