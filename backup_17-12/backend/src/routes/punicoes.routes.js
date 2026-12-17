/**
 * @file backend/routes/punicoes.routes.js
 * @description Rotas REST de verificação de punições no Supabase.
 */

import { Router } from 'express';
import * as punicoesController from '../controllers/punicoes.controller.js';

const router = Router();

router.post('/verificar', punicoesController.verificar);

export default router;
