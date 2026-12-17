import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { criarServidor } from '../src/app.js';
import { definirVerificadorFirebaseParaTeste } from '../src/lib/firebase-token.js';
import { desconectarPrisma, prisma } from '../src/lib/prisma.js';

const servidor = criarServidor();
let baseUrl;
const uidsCriados = [];
const usuarioIdsCriados = [];

before(async () => {
  await new Promise((resolveListen, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', resolveListen);
  });
  const endereco = servidor.address();
  baseUrl = `http://127.0.0.1:${endereco.port}`;
});

after(async () => {
  definirVerificadorFirebaseParaTeste(null);
  if (uidsCriados.length) {
    await prisma.perfil.deleteMany({
      where: { firebaseUid: { in: uidsCriados } }
    });
  }
  if (usuarioIdsCriados.length) {
    await prisma.usuario.deleteMany({
      where: { id: { in: usuarioIdsCriados } }
    });
  }
  await desconectarPrisma();
  await new Promise((resolveClose, reject) => {
    servidor.close(erro => (erro ? reject(erro) : resolveClose()));
  });
});

test('POST /api/auth/firebase-sync exige Bearer Firebase ID Token válido', async () => {
  const semToken = await fetch(`${baseUrl}/api/auth/firebase-sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uid: 'forjado', email: 'forjado@pvplivre.local' })
  });
  assert.equal(semToken.status, 401);

  definirVerificadorFirebaseParaTeste(() => null);
  const tokenInvalido = await fetch(`${baseUrl}/api/auth/firebase-sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer token-invalido'
    },
    body: JSON.stringify({ uid: 'forjado', email: 'forjado@pvplivre.local' })
  });
  assert.equal(tokenInvalido.status, 401);
  definirVerificadorFirebaseParaTeste(null);
});

test('POST /api/auth/firebase-sync cria backup idempotente em perfis e usuarios e resolve colisões', async () => {
  const sufixo = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const uid1 = `fb_uid_1_${sufixo}`;
  const uid2 = `fb_uid_2_${sufixo}`;
  const email1 = `fb_backup_1_${sufixo}@pvplivre.local`;
  const email2 = `fb_backup_2_${sufixo}@pvplivre.local`;
  const identificadorComum = `fb_${sufixo.slice(-8)}`.toLowerCase();

  uidsCriados.push(uid1, uid2);

  definirVerificadorFirebaseParaTeste((token) => {
    if (token === 'token-fb-1') {
      return {
        uid: uid1,
        email: email1,
        nome: 'Jogador Firebase',
        fotoUrl: 'https://exemplo.com/avatar.png',
        provedor: 'google.com'
      };
    }
    if (token === 'token-fb-2') {
      return {
        uid: uid2,
        email: email2,
        nome: 'Jogador Firebase',
        provedor: 'password'
      };
    }
    return null;
  });

  // Mesmo se alguém tentar forjar uid diferente no body, o servidor usa o uid do token verificado
  const resp1 = await fetch(`${baseUrl}/api/auth/firebase-sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer token-fb-1'
    },
    body: JSON.stringify({
      uid: 'uid_forjado_ignorado',
      email: 'outro@forjado.local',
      nome: 'Jogador Firebase',
      fotoUrl: 'https://exemplo.com/avatar.png',
      provedor: 'google.com',
      identificador: identificadorComum,
      skin: 'cyber'
    })
  });
  assert.equal(resp1.status, 200);
  const dados1 = await resp1.json();
  assert.equal(dados1.sincronizado, true);
  assert.equal(dados1.perfil.firebaseUid, uid1);
  assert.equal(dados1.perfil.identificador, identificadorComum);
  assert.equal(dados1.usuario.email, email1);
  assert.equal(dados1.usuario.senhaHash, undefined);
  usuarioIdsCriados.push(dados1.usuario.id);

  // Segunda chamada com o mesmo token deve ser idempotente e não duplicar registros
  const resp1Bis = await fetch(`${baseUrl}/api/auth/firebase-sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer token-fb-1'
    },
    body: JSON.stringify({
      nome: 'Jogador Firebase',
      identificador: identificadorComum
    })
  });
  assert.equal(resp1Bis.status, 200);
  const dados1Bis = await resp1Bis.json();
  assert.equal(dados1Bis.perfil.id, dados1.perfil.id);
  assert.equal(dados1Bis.usuario.id, dados1.usuario.id);

  // Outro usuário Firebase verificado com o mesmo identificador desejado recebe sufixo único automaticamente
  const resp2 = await fetch(`${baseUrl}/api/auth/firebase-sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer token-fb-2'
    },
    body: JSON.stringify({
      nome: 'Jogador Firebase',
      identificador: identificadorComum,
      provedor: 'password'
    })
  });
  assert.equal(resp2.status, 200);
  const dados2 = await resp2.json();
  assert.equal(dados2.perfil.firebaseUid, uid2);
  assert.notEqual(dados2.perfil.identificador, identificadorComum);
  assert.match(dados2.perfil.identificador, /^[a-z0-9_]{3,20}$/);
  assert.equal(dados2.usuario.email, email2);
  assert.equal(dados2.usuario.senhaHash, undefined);
  usuarioIdsCriados.push(dados2.usuario.id);
});
