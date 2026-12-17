/**
 * @file backend/routes/perfis.routes.js
 * @description Rotas REST dos perfis em nuvem no Supabase.
 */

import { Router } from 'express';
import * as perfisController from '../controllers/perfis.controller.js';

const router = Router();

router.get('/disponivel/:identificador', perfisController.verificarIdentificador);
router.get('/buscar/:identificador', perfisController.buscarPorIdentificador);
router.get('/:id', perfisController.buscarPorId);
router.post('/', perfisController.criar);
router.patch('/:id/progresso', perfisController.atualizarProgresso);
router.patch('/:id/idade', perfisController.definirIdade);
router.post('/:id/vitoria', perfisController.registrarVitoria);

export default router;
