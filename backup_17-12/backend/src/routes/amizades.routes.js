/**
 * @file backend/routes/amizades.routes.js
 * @description Rotas REST de amizades e solicitações no Supabase.
 */

import { Router } from 'express';
import * as amizadesController from '../controllers/amizades.controller.js';

const router = Router();

router.get('/:userId', amizadesController.listar);
router.post('/', amizadesController.solicitar);
router.patch('/:id', amizadesController.responder);
router.delete('/:id', amizadesController.remover);

export default router;
