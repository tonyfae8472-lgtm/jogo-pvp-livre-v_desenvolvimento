/**
 * @file backend/routes/mensagens.routes.js
 * @description Rotas REST de mensagens de chat entre amigos no Supabase.
 */

import { Router } from 'express';
import * as mensagensController from '../controllers/mensagens.controller.js';

const router = Router();

router.get('/:userId/:amigoId', mensagensController.listarConversa);
router.post('/', mensagensController.enviar);

export default router;
