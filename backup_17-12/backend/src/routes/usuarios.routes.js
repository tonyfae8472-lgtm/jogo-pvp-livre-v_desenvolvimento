/**
 * @file backend/routes/usuarios.routes.js
 * @description Rotas REST para usuários e inventário local (JSON).
 */

import { Router } from 'express';
import * as usuariosController from '../controllers/usuarios.controller.js';

const router = Router();

router.get('/', usuariosController.listar);
router.post('/', usuariosController.registrar);
router.get('/:nome', usuariosController.buscarPorNome);
router.post('/:nome/inventario', usuariosController.adquirirItem);
router.patch('/:nome/equipar', usuariosController.equiparItem);
router.post('/:nome/partida', usuariosController.registrarPartida);

export default router;
