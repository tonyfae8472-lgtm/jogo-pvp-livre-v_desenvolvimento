/**
 * @file backend/routes/ranking.routes.js
 * @description Rotas REST do ranking global no Supabase.
 */

import { Router } from 'express';
import * as rankingController from '../controllers/ranking.controller.js';

const router = Router();

router.get('/', rankingController.obterRanking);
router.get('/recompensas', rankingController.obterRecompensas);

export default router;
