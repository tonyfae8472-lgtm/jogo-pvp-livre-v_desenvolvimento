/**
 * @file backend/routes/usuarios.routes.js
 * @description Rotas REST para usuários e inventário local (JSON).
 */

import { Router } from 'express';
import * as usuariosController from '../controllers/usuarios.controller.js';
import { exigirAuth } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', usuariosController.listar);
router.post('/', exigirAuth, usuariosController.registrar);
router.get('/:nome', usuariosController.buscarPorNome);
router.post('/:nome/inventario', exigirAuth, usuariosController.adquirirItem);
router.patch('/:nome/equipar', exigirAuth, usuariosController.equiparItem);
router.post('/:nome/partida', exigirAuth, usuariosController.registrarPartida);

export default router;
