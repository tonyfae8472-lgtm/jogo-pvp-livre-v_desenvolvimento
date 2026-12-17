import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  exigirIdentificador,
  exigirUuid,
  extrairBearerToken,
  normalizarNome,
  validarIdentificador,
  validarTextoChat
} from '../src/lib/validacao.js';
import { ErroApi } from '../src/lib/erros.js';
import { gerarToken, verificarToken } from '../src/lib/jwt.js';
import { compararSenha, gerarHashSenha } from '../src/lib/senha.js';

test('normalizarNome remove selos, espaços extras e limita a 16 caracteres', () => {
  assert.equal(normalizarNome('  Guerreiro✔️  '), 'Guerreiro');
  assert.equal(normalizarNome('NomeMuitoGrandeParaArena'), 'NomeMuitoGrandeP');
  assert.equal(normalizarNome(''), '');
});

test('validarIdentificador e exigirIdentificador validam formato @identificador', () => {
  assert.equal(validarIdentificador('@Guerreiro_123'), 'guerreiro_123');
  assert.equal(validarIdentificador('ab'), null);
  assert.equal(validarIdentificador('nome-invalido!'), null);
  assert.equal(exigirIdentificador('@Mago_01'), 'mago_01');
  assert.throws(() => exigirIdentificador('@@'), ErroApi);
});

test('exigirUuid aceita UUID válido e rejeita formato inválido', () => {
  const uuid = '11111111-2222-3333-4444-555555555555';
  assert.equal(exigirUuid(uuid, 'Perfil'), uuid);
  assert.throws(() => exigirUuid('nao-eh-uuid', 'Perfil'), ErroApi);
});

test('validarTextoChat aceita texto simples até 300 chars e bloqueia links/vazio', () => {
  assert.equal(validarTextoChat('  Olá, bora duelo!\n'), 'Olá, bora duelo!');
  assert.throws(() => validarTextoChat('   '), ErroApi);
  assert.throws(() => validarTextoChat('a'.repeat(301)), ErroApi);
  assert.throws(() => validarTextoChat('entre em https://exemplo.com'), ErroApi);
  assert.throws(() => validarTextoChat('acesse www.site.com.br'), ErroApi);
  assert.throws(() => validarTextoChat('meusite.io/sala'), ErroApi);
});

test('extrairBearerToken extrai token JWT do cabeçalho Authorization', () => {
  assert.equal(extrairBearerToken({ headers: { authorization: 'Bearer abc.def.ghi' } }), 'abc.def.ghi');
  assert.equal(extrairBearerToken({ headers: { authorization: 'bearer token123' } }), 'token123');
  assert.equal(extrairBearerToken({ headers: {} }), null);
});

test('JWT e bcrypt assinam, verificam e rejeitam credenciais inválidas', async () => {
  const token = gerarToken({ sub: 'u1', nome: 'Teste' }, { expiresIn: '1h' });
  const payload = verificarToken(token);
  assert.equal(payload.sub, 'u1');
  assert.equal(payload.nome, 'Teste');
  assert.throws(() => verificarToken('token.invalido.aqui'), ErroApi);

  const hash = await gerarHashSenha('SenhaForte99');
  assert.notEqual(hash, 'SenhaForte99');
  assert.equal(await compararSenha('SenhaForte99', hash), true);
  assert.equal(await compararSenha('Errada', hash), false);
});
