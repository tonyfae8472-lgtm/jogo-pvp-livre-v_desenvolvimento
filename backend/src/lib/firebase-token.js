/**
 * @file backend/src/lib/firebase-token.js
 * @description Verificação criptográfica (RS256) de Firebase ID Tokens com certificados X.509 do Google.
 */

import jwt from 'jsonwebtoken';
import { env } from './env.js';
import { ErroApi } from './erros.js';

const URL_CERTIFICADOS_FIREBASE =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cacheCertificados = {};
let cacheExpiraEm = 0;
let verificadorCustomTeste = null;

/**
 * Define verificador customizado exclusivamente para suíte de testes automatizados.
 * @param {((token: string) => Promise<object>|object)|null} fn
 */
export function definirVerificadorFirebaseParaTeste(fn) {
  verificadorCustomTeste = typeof fn === 'function' ? fn : null;
}

async function obterCertificadosFirebase(forcarAtualizacao = false) {
  const agora = Date.now();
  if (!forcarAtualizacao && agora < cacheExpiraEm && Object.keys(cacheCertificados).length > 0) {
    return cacheCertificados;
  }

  const resp = await fetch(URL_CERTIFICADOS_FIREBASE, {
    headers: { Accept: 'application/json' }
  });
  if (!resp.ok) {
    throw new ErroApi(503, 'Não foi possível obter certificados públicos do Firebase.');
  }

  const certs = await resp.json();
  if (!certs || typeof certs !== 'object') {
    throw new ErroApi(503, 'Certificados públicos do Firebase inválidos.');
  }

  const cacheControl = resp.headers.get('cache-control') || '';
  const matchMaxAge = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeg = matchMaxAge ? Number(matchMaxAge[1]) : 3600;

  cacheCertificados = certs;
  cacheExpiraEm = agora + Math.max(60, maxAgeSeg) * 1000;
  return cacheCertificados;
}

/**
 * Verifica assinatura RS256, audiência e emissor de um Firebase ID Token.
 * @param {string} idToken
 * @param {string} [projectIdOverride]
 * @returns {Promise<{uid: string, email: string, nome: string, fotoUrl: string, provedor: string}>}
 */
export async function verificarIdTokenFirebase(idToken, projectIdOverride = '') {
  const token = String(idToken || '').trim();
  if (!token) {
    throw new ErroApi(401, 'Token de autenticação do Firebase obrigatório.', 'FIREBASE_TOKEN_INVALIDO');
  }

  if (verificadorCustomTeste) {
    const res = await verificadorCustomTeste(token);
    if (!res || !res.uid) {
      throw new ErroApi(401, 'Token do Firebase inválido ou expirado.', 'FIREBASE_TOKEN_INVALIDO');
    }
    return {
      uid: String(res.uid).trim(),
      email: String(res.email || '').trim().toLowerCase(),
      nome: String(res.nome || res.name || '').trim(),
      fotoUrl: String(res.fotoUrl || res.picture || '').trim(),
      provedor: String(res.provedor || '').trim()
    };
  }

  const decodificado = jwt.decode(token, { complete: true });
  const header = decodificado?.header;
  const projectId = (projectIdOverride || env.firebaseProjectId || '').trim();

  if (!projectId) {
    throw new ErroApi(500, 'FIREBASE_PROJECT_ID não configurado no servidor.');
  }
  if (!header || header.alg !== 'RS256' || !header.kid) {
    throw new ErroApi(401, 'Cabeçalho do token Firebase inválido.', 'FIREBASE_TOKEN_INVALIDO');
  }

  let certs = await obterCertificadosFirebase(false);
  if (!certs[header.kid]) {
    certs = await obterCertificadosFirebase(true);
  }
  const certificado = certs[header.kid];
  if (!certificado) {
    throw new ErroApi(401, 'Chave pública do token Firebase não reconhecida.', 'FIREBASE_TOKEN_INVALIDO');
  }

  try {
    const payload = jwt.verify(token, certificado, {
      algorithms: ['RS256'],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`
    });

    const uid = String(payload?.sub || payload?.user_id || '').trim();
    if (!uid || uid.length > 128) {
      throw new ErroApi(401, 'Subject do token Firebase inválido.', 'FIREBASE_TOKEN_INVALIDO');
    }

    return {
      uid,
      email: String(payload.email || '').trim().toLowerCase(),
      nome: String(payload.name || '').trim(),
      fotoUrl: String(payload.picture || '').trim(),
      provedor: String(payload.firebase?.sign_in_provider || '').trim()
    };
  } catch (erro) {
    if (erro instanceof ErroApi) throw erro;
    throw new ErroApi(401, 'Token do Firebase inválido ou expirado.', 'FIREBASE_TOKEN_INVALIDO');
  }
}
