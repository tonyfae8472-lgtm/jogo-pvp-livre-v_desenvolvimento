/**
 * @file backend/src/routes/index.js
 * @description Agregador central das rotas da API (/api/*).
 */

import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import catalogoRoutes from './catalogo.routes.js';
import usuariosRoutes from './usuarios.routes.js';
import perfisRoutes from './perfis.routes.js';
import rankingRoutes from './ranking.routes.js';
import amizadesRoutes from './amizades.routes.js';
import mensagensRoutes from './mensagens.routes.js';
import punicoesRoutes from './punicoes.routes.js';
import suporteRoutes from './suporte.routes.js';
import configRoutes from './config.routes.js';
import onlineRoutes from './online.routes.js';
import maestriaPatentesRoutes from './maestria-patentes.routes.js';
import privacidadeRoutes from './privacidade.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/catalogo', catalogoRoutes);
router.use('/usuarios', usuariosRoutes);
router.use('/perfis', perfisRoutes);
router.use('/ranking', rankingRoutes);
router.use('/amizades', amizadesRoutes);
router.use('/mensagens', mensagensRoutes);
router.use('/punicoes', punicoesRoutes);
router.use('/suporte', suporteRoutes);
router.use('/config', configRoutes);
router.use('/online', onlineRoutes);
router.use('/maestria-patentes', maestriaPatentesRoutes);
router.use('/privacidade', privacidadeRoutes);

export default router;
