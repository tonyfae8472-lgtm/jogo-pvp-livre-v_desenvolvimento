/**
 * @file backend/src/routes/privacidade.routes.js
 * @description Rotas REST para privacidade, estatísticas de arena e inspeção segura (/api/privacidade).
 */

import { Router } from 'express';
import { exigirAuth } from '../middlewares/auth.middleware.js';
import * as privacidadeController from '../controllers/privacidade.controller.js';

const router = Router();

router.get('/detalhes/:alvoId', exigirAuth, privacidadeController.obterDetalhesPublico);
router.get('/:userId', exigirAuth, privacidadeController.buscarPorUsuario);
router.put('/:userId', exigirAuth, privacidadeController.salvarPrivacidade);
router.put('/:userId/estatisticas', exigirAuth, privacidadeController.salvarEstatisticas);

export default router;
