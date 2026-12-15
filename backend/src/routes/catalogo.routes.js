/**
 * @file backend/routes/catalogo.routes.js
 * @description Rotas do catálogo de armas e escudos.
 */

import { Router } from 'express';
import { obterCatalogo } from '../controllers/catalogo.controller.js';

const router = Router();

router.get('/', obterCatalogo);

export default router;
