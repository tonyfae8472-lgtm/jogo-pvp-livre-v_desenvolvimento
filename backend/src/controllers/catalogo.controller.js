/**
 * @file backend/controllers/catalogo.controller.js
 * @description Controller do catálogo oficial de armas e escudos.
 */

import { asyncHandler } from '../lib/erros.js';
import * as catalogoService from '../services/catalogo.service.js';

export const obterCatalogo = asyncHandler(async (_req, res) => {
  const catalogo = await catalogoService.obterCatalogo();
  res.status(200).json(catalogo);
});
