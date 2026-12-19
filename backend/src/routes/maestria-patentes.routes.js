/**
 * @file backend/src/routes/maestria-patentes.routes.js
 * @description Rotas REST isoladas de Patentes de Maestria Individual (/api/maestria-patentes).
 */

import { Router } from 'express';
import { exigirAuth } from '../middlewares/auth.middleware.js';
import * as maestriaPatentesController from '../controllers/maestria-patentes.controller.js';

const router = Router();

router.get('/escada', maestriaPatentesController.listarEscada);
router.get('/:userId/historico-mensal', exigirAuth, maestriaPatentesController.listarHistoricoMensal);
router.get('/:userId', exigirAuth, maestriaPatentesController.buscarPorUsuario);
router.put('/:userId', exigirAuth, maestriaPatentesController.salvarProgresso);

export default router;
