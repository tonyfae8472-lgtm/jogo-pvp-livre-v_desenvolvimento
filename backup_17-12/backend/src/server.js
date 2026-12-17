/**
 * @file backend/src/server.js
 * @description Ponto de entrada do servidor HTTP Express do PvP Livre.
 */

import { env } from './lib/env.js';
import { statusSupabase } from './lib/supabase.js';
import { criarApp } from './app.js';

const app = criarApp();
const supa = statusSupabase();

app.listen(env.port, () => {
  console.log(`[PvP Livre] Backend Express ativo em http://localhost:${env.port}`);
  console.log(`[PvP Livre] Supabase: ${supa.configurado ? `configurado (modo ${supa.modo})` : 'não configurado'}`);
  console.log('[PvP Livre] Segurança: Rate Limit, JWT e bcrypt ativos');
});
