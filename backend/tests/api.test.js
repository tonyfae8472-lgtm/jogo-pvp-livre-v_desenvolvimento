import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { desconectarPrisma, prisma } from '../src/lib/prisma.js';
import { supabase } from '../src/lib/supabase.js';
import { compararSenha, gerarHashSenha } from '../src/lib/senha.js';
import { criarServidor } from '../src/app.js';

const raizBackend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const servidor = criarServidor();
let baseUrl;
const emailsTesteCriados = [];

async function listarJavaScript(diretorio) {
  const encontrados = [];
  for (const entrada of await readdir(diretorio, { withFileTypes: true })) {
    const caminho = join(diretorio, entrada.name);
    if (entrada.isDirectory()) encontrados.push(...await listarJavaScript(caminho));
    else if (entrada.isFile() && entrada.name.endsWith('.js')) encontrados.push(caminho);
  }
  return encontrados;
}

before(async () => {
  await new Promise((resolveListen, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', resolveListen);
  });
  const endereco = servidor.address();
  baseUrl = `http://127.0.0.1:${endereco.port}`;
});

after(async () => {
  if (emailsTesteCriados.length) {
    await prisma.usuario.deleteMany({
      where: { email: { in: emailsTesteCriados } }
    });
  }
  await desconectarPrisma();
  await new Promise((resolveClose, reject) => {
    servidor.close(erro => (erro ? reject(erro) : resolveClose()));
  });
});

test('todos os arquivos JavaScript do backend passam a verificação de sintaxe', async () => {
  const arquivos = [
    join(raizBackend, 'prisma', 'seed.js'),
    ...(await listarJavaScript(join(raizBackend, 'src'))),
    ...(await listarJavaScript(join(raizBackend, 'tests')))
  ];

  for (const arquivo of arquivos) {
    const resultado = spawnSync(process.execPath, ['--check', arquivo], { encoding: 'utf8' });
    assert.equal(resultado.status, 0, `${arquivo}\n${resultado.stderr || resultado.stdout}`);
  }
});

test('API Express aplica rate limit e lê saúde, catálogo e usuários do Supabase via Prisma', async () => {
  const saude = await fetch(`${baseUrl}/api/health?db=true`);
  assert.equal(saude.status, 200);
  assert.ok(saude.headers.get('ratelimit-limit'), 'Header ratelimit-limit ausente');
  const saudeJson = await saude.json();
  assert.equal(saudeJson.ok, true);
  assert.equal(saudeJson.servico, 'pvp-livre-api');
  assert.equal(saudeJson.supabase?.conexao?.conectado, true);
  assert.equal(saudeJson.prisma?.conexao?.conectado, true);

  const respostaCatalogo = await fetch(`${baseUrl}/api/catalogo`);
  assert.equal(respostaCatalogo.status, 200);
  const catalogo = await respostaCatalogo.json();
  assert.equal(catalogo.armas.find(item => item.id === 'espada_ferro').dano, 8);
  assert.equal(catalogo.armas.find(item => item.id === 'espada_ferro').alcance, 155);
  assert.equal(catalogo.escudos.find(item => item.id === 'escudo_madeira').danoAtaque, 2);
  assert.equal(catalogo.escudos.find(item => item.id === 'escudo_madeira').reducaoDano, 1);

  const listaUsuarios = await fetch(`${baseUrl}/api/usuarios`);
  assert.equal(listaUsuarios.status, 200);
  const jsonUsuarios = await listaUsuarios.json();
  assert.ok(Array.isArray(jsonUsuarios.usuarios));
  for (const u of jsonUsuarios.usuarios) {
    assert.equal(u.senhaHash, undefined);
    assert.equal(u.email, undefined);
  }
});

test('rotas de mutação em /api/usuarios exigem JWT do próprio jogador e /api/config/cliente lê do Supabase com RLS', async () => {
  const semAuth = await fetch(`${baseUrl}/api/usuarios/Alguem/equipar`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tipo: 'arma', itemId: 'espada_ferro' })
  });
  assert.equal(semAuth.status, 401);

  const semAuthPartida = await fetch(`${baseUrl}/api/usuarios/Alguem/partida`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ venceu: true })
  });
  assert.equal(semAuthPartida.status, 401);

  const sufixo = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const emailDono = `dono_${sufixo}@pvplivre.local`;
  const nomeDono = `Don${sufixo.slice(-9)}`;
  const emailOutro = `outro_${sufixo}@pvplivre.local`;
  const nomeOutro = `Out${sufixo.slice(-9)}`;
  emailsTesteCriados.push(emailDono, emailOutro);

  const rDono = await fetch(`${baseUrl}/api/auth/registrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: nomeDono, email: emailDono, senha: 'SenhaForte123', skin: 'guerreiro' })
  });
  assert.equal(rDono.status, 201);
  const donoJson = await rDono.json();

  const rOutro = await fetch(`${baseUrl}/api/auth/registrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: nomeOutro, email: emailOutro, senha: 'SenhaForte123', skin: 'guerreiro' })
  });
  assert.equal(rOutro.status, 201);
  const outroJson = await rOutro.json();

  const tentativaAlheia = await fetch(`${baseUrl}/api/usuarios/${encodeURIComponent(nomeDono)}/equipar`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${outroJson.token}`
    },
    body: JSON.stringify({ tipo: 'arma', itemId: 'espada_ferro' })
  });
  assert.equal(tentativaAlheia.status, 403);

  const tentativaDono = await fetch(`${baseUrl}/api/usuarios/${encodeURIComponent(nomeDono)}/partida`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${donoJson.token}`
    },
    body: JSON.stringify({ venceu: true })
  });
  assert.equal(tentativaDono.status, 200);
  const donoAtualizado = await tentativaDono.json();
  assert.equal(donoAtualizado.usuario.estatisticas.vitorias, 1);

  const cfgResp = await fetch(`${baseUrl}/api/config/cliente`);
  assert.equal(cfgResp.status, 200);
  const cfgJson = await cfgResp.json();
  assert.ok(cfgJson.piesocket && cfgJson.piesocket.clusterId && cfgJson.piesocket.apiKey);
  assert.ok(cfgJson.doacaoPix && cfgJson.doacaoPix.chave);
  assert.ok(cfgJson.firebase && cfgJson.firebase.apiKey);

  const { data: cfgPublicas, error: errCfgSelect } = await supabase.from('configuracoes_app').select('chave');
  assert.equal(errCfgSelect, null);
  const chavesVisiveis = (cfgPublicas || []).map(c => c.chave);
  assert.ok(chavesVisiveis.includes('piesocket'));
  assert.ok(chavesVisiveis.includes('firebase_web'));
  assert.ok(chavesVisiveis.includes('doacao_pix'));

  const { error: errCfgInsert } = await supabase.from('configuracoes_app').insert({
    chave: 'invasao_rls_teste',
    valor: { teste: true },
    publica: true
  });
  assert.ok(errCfgInsert, 'anon não deve poder inserir em configuracoes_app');

  const { error: errRpcZero } = await supabase.rpc('suporte_ia_consumir_tokens', {
    p_chave: 'anon_zero_teste',
    p_tokens: 0,
    p_user_id: null,
    p_firebase_uid: null,
    p_device_id: null,
    p_ip_hash: null
  });
  assert.ok(errRpcZero, 'RPC deve rejeitar p_tokens <= 0');

  const chaveMinTeste = `rpc_min_${Date.now()}`;
  try {
    const { data: resMin, error: errMin } = await supabase.rpc('suporte_ia_consumir_tokens', {
      p_chave: chaveMinTeste,
      p_tokens: 1,
      p_user_id: null,
      p_firebase_uid: null,
      p_device_id: null,
      p_ip_hash: null
    });
    assert.equal(errMin, null);
    assert.ok(Array.isArray(resMin) && resMin[0]);
    assert.equal(resMin[0].tokens_gastos, 12, 'RPC deve impor mínimo de 12 tokens');
  } finally {
    await prisma.suporteIaCota.deleteMany({ where: { chaveJogador: chaveMinTeste } });
  }
});

test('autenticação com bcrypt + JWT persiste no Supabase, valida senha, protege /api/auth/me e oculta senhaHash', async () => {
  const hash = await gerarHashSenha('Segredo123!');
  assert.equal(await compararSenha('Segredo123!', hash), true);
  assert.equal(await compararSenha('errada', hash), false);

  const semToken = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(semToken.status, 401);

  const sufixo = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const emailTeste = `teste_${sufixo}@pvplivre.local`;
  const nomeTeste = `Usr${sufixo.slice(-10)}`;
  emailsTesteCriados.push(emailTeste);

  const registro = await fetch(`${baseUrl}/api/auth/registrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome: nomeTeste,
      email: emailTeste,
      senha: 'MinhaSenha123',
      skin: 'guerreiro'
    })
  });
  assert.equal(registro.status, 201);
  const dadosReg = await registro.json();
  assert.ok(dadosReg.token);
  assert.equal(dadosReg.usuario.nome, nomeTeste);
  assert.equal(dadosReg.usuario.senhaHash, undefined);

  const loginErrado = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: emailTeste, senha: 'senha-incorreta' })
  });
  assert.equal(loginErrado.status, 401);

  const loginCerto = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: emailTeste, senha: 'MinhaSenha123' })
  });
  assert.equal(loginCerto.status, 200);
  const dadosLogin = await loginCerto.json();
  assert.ok(dadosLogin.token);
  assert.equal(dadosLogin.usuario.senhaHash, undefined);

  const me = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${dadosLogin.token}` }
  });
  assert.equal(me.status, 200);
  const dadosMe = await me.json();
  assert.equal(dadosMe.usuario.email, emailTeste);
  assert.equal(dadosMe.usuario.senhaHash, undefined);
});

test('API Express valida parâmetros das rotas Supabase e responde 404 em rota inexistente', async () => {
  const idInvalido = await fetch(`${baseUrl}/api/perfis/disponivel/!!invalido!!`);
  assert.equal(idInvalido.status, 400);

  const uuidInvalido = await fetch(`${baseUrl}/api/perfis/nao-e-uuid`);
  assert.equal(uuidInvalido.status, 400);

  const msgComLink = await fetch(`${baseUrl}/api/mensagens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      de: '11111111-1111-1111-1111-111111111111',
      para: '22222222-2222-2222-2222-222222222222',
      tipo: 'texto',
      conteudo: 'acesse https://exemplo.com'
    })
  });
  assert.equal(msgComLink.status, 400);

  const naoEncontrada = await fetch(`${baseUrl}/api/rota-inexistente`);
  assert.equal(naoEncontrada.status, 404);
  const json404 = await naoEncontrada.json();
  assert.equal(typeof json404.erro, 'string');
});

test('RLS do Supabase bloqueia leitura anônima de pacotes_operador', async () => {
  assert.ok(supabase, 'Cliente Supabase precisa estar configurado para validar RLS');
  const { data, error } = await supabase.from('pacotes_operador').select('id');
  const bloqueado = Boolean(error) || !data || data.length === 0;
  assert.equal(bloqueado, true, 'Usuário anônimo não deve conseguir ler pacotes_operador');
});
