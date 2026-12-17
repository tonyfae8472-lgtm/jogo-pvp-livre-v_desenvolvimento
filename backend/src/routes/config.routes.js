/**
 * @file backend/src/routes/config.routes.js
 * @description Rotas REST para configurações dinâmicas do cliente.
 */

import { Router } from 'express';
import * as configController from '../controllers/config.controller.js';

const router = Router();

router.get('/cliente', configController.obterCliente);

export default router;
