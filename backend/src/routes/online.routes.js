/**
 * @file backend/src/routes/online.routes.js
 * @description Rotas REST dos novos modos online e envio voluntário de replays.
 */

import { Router } from 'express';
import { authOpcional } from '../middlewares/auth.middleware.js';
import * as onlineController from '../controllers/online.controller.js';

const router = Router();

router.post('/matchmaking/entrar', onlineController.entrarMatchmaking);
router.get('/matchmaking/:ticketId', onlineController.consultarMatchmaking);
router.delete('/matchmaking/:ticketId', onlineController.sairMatchmaking);

router.get('/desafios-ranking', onlineController.listarDesafiosRanking);
router.post('/desafios-ranking', authOpcional, onlineController.publicarDesafioRanking);
router.delete('/desafios-ranking', authOpcional, onlineController.cancelarDesafioRanking);

router.post('/replays-tutorial', onlineController.enviarReplayTutorial);

export default router;
