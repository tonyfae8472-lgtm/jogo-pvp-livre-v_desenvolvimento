import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { criarServidor } from '../src/app.js';
import { desconectarPrisma, prisma } from '../src/lib/prisma.js';
import { supabase } from '../src/lib/supabase.js';

const servidor = criarServidor();
let baseUrl = '';
const chavesCriadas = [];
const perfisCriados = [];
const hashesComunitariosCriados = [];
const sufixo = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

function registrarChave(firebaseUid) {
  const chave = `uid:${firebaseUid}`;
  chavesCriadas.push(chave);
  return chave;
}

async function criarPerfilCompletoTeste() {
  const uid = `fb_comp_${sufixo}_${perfisCriados.length}`;
  const ident = `sup_t_${Date.now().toString(36).slice(-6)}_${perfisCriados.length}`.slice(0, 20);
  const perfil = await prisma.perfil.create({
    data: {
      firebaseUid: uid,
      identificador: ident,
      nome: 'Teste Suporte',
      progressaoEconomia: {
        create: {
          suporteCompletoDesbloqueado: true
        }
      }
    }
  });
  perfisCriados.push(perfil.id);
  chavesCriadas.push(`uid:${uid}`, `supa:${perfil.id}`);
  return { perfil, firebaseUid: uid };
}

async function limparCotasTeste() {
  if (chavesCriadas.length) {
    await prisma.suporteIaCota.deleteMany({
      where: { chaveJogador: { in: chavesCriadas } }
    });
  }
  if (perfisCriados.length) {
    await prisma.perfil.deleteMany({
      where: { id: { in: perfisCriados } }
    });
    perfisCriados.length = 0;
  }
  if (hashesComunitariosCriados.length) {
    await prisma.suporteConhecimentoComunitario.deleteMany({
      where: { hashConteudo: { in: hashesComunitariosCriados } }
    });
    hashesComunitariosCriados.length = 0;
  }
}

before(async () => {
  await new Promise((resolveListen, reject) => {
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', resolveListen);
  });
  const endereco = servidor.address();
  baseUrl = `http://127.0.0.1:${endereco.port}`;
});

afterEach(async () => {
  await limparCotasTeste();
});

after(async () => {
  await limparCotasTeste();
  await desconectarPrisma();
  await new Promise((resolveClose, reject) => {
    servidor.close(erro => (erro ? reject(erro) : resolveClose()));
  });
});

test('cota inicial sem Suporte Completo (Básico) é 1.000/dia e 10.000/semana e registra consumo no Supabase', async () => {
  const fb = `fb_init_${sufixo}`;
  const chave = registrarChave(fb);
  const deviceId = `dev_init_${sufixo}`;

  const respInicial = await fetch(`${baseUrl}/api/suporte/cota?firebaseUid=${fb}&deviceId=${deviceId}`);
  assert.equal(respInicial.status, 200);
  const cotaInicial = await respInicial.json();
  assert.equal(cotaInicial.permitido, true);
  assert.equal(cotaInicial.limiteDia, 1000);
  assert.equal(cotaInicial.limiteSemana, 10000);
  assert.equal(cotaInicial.restanteDia, 1000);
  assert.equal(cotaInicial.restanteSemana, 10000);

  const respConsumir = await fetch(`${baseUrl}/api/suporte/consumir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firebaseUid: fb,
      deviceId,
      pergunta: 'Como atacar?',
      resposta: 'Use a tecla J ou clique na arena.'
    })
  });
  assert.equal(respConsumir.status, 200);
  const consumo = await respConsumir.json();
  assert.equal(consumo.permitido, true);
  assert.equal(consumo.limiteDia, 1000);
  assert.equal(consumo.limiteSemana, 10000);
  assert.ok(consumo.tokensGastos >= 12);
  assert.equal(consumo.tokensDia, consumo.tokensGastos);
  assert.equal(consumo.tokensSemana, consumo.tokensGastos);

  const registro = await prisma.suporteIaCota.findUnique({
    where: { chaveJogador: chave },
    include: { logs: true }
  });
  assert.ok(registro);
  assert.equal(registro.tokensDia, consumo.tokensGastos);
  assert.equal(registro.logs.length, 1);
});

test('bloqueia ao atingir 1.000 tokens diários no Básico e impede burla por troca de conta no mesmo dispositivo/IP', async () => {
  const fb1 = `fb_dia_${sufixo}`;
  const fb2 = `fb_dia_alt_${sufixo}`;
  const chave1 = registrarChave(fb1);
  registrarChave(fb2);
  const deviceId = `dev_dia_${sufixo}`;

  const respostaLonga = 'R'.repeat(4000);
  const r1 = await fetch(`${baseUrl}/api/suporte/consumir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firebaseUid: fb1,
      deviceId,
      pergunta: 'Pergunta de teste',
      resposta: respostaLonga
    })
  });
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.tokensDia, 1000);

  const rBloq = await fetch(`${baseUrl}/api/suporte/consumir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firebaseUid: fb1,
      deviceId,
      pergunta: 'Mais uma pergunta no mesmo dia',
      resposta: 'Resposta bloqueada'
    })
  });
  assert.equal(rBloq.status, 429);
  const dBloq = await rBloq.json();
  assert.equal(dBloq.permitido, false);
  assert.equal(dBloq.motivo, 'LIMITE_DIARIO');

  // Outra conta no mesmo dispositivo/IP também é bloqueada pela checagem cruzada
  const rBurla = await fetch(`${baseUrl}/api/suporte/consumir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firebaseUid: fb2,
      deviceId,
      pergunta: 'Tentando burlar trocando de conta',
      resposta: 'Não deve passar'
    })
  });
  assert.equal(rBurla.status, 429);
  const dBurla = await rBurla.json();
  assert.equal(dBurla.permitido, false);
  assert.equal(dBurla.motivo, 'LIMITE_DIARIO');

  const reg = await prisma.suporteIaCota.findUnique({ where: { chaveJogador: chave1 } });
  assert.ok(reg);
  assert.equal(reg.tokensDia, 1000);
});

test('Suporte Completo desbloqueado libera 10.000/dia e 100.000/semana com reset após 7 dias completos', async () => {
  const { perfil, firebaseUid: fb } = await criarPerfilCompletoTeste();
  const chave = `uid:${fb}`;
  const deviceId = `dev_sem_${sufixo}`;

  // Cria o registro inicial via API com userId do perfil completo
  const rInit = await fetch(`${baseUrl}/api/suporte/consumir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firebaseUid: fb,
      userId: perfil.id,
      deviceId,
      pergunta: 'Primeira pergunta da semana',
      resposta: 'Resposta inicial completa'
    })
  });
  assert.equal(rInit.status, 200);
  const dInit = await rInit.json();
  assert.equal(dInit.limiteDia, 10000);
  assert.equal(dInit.limiteSemana, 100000);

  // Simula que o jogador bateu 100.000 tokens no 2º dia e agora virou para o 3º dia (dia_referencia = hoje - 1, semana_inicio = hoje - 2)
  await prisma.$executeRaw`
    update public.suporte_ia_cotas
    set tokens_dia = 10000,
        tokens_semana = 100000,
        dia_referencia = ((now() at time zone 'America/Sao_Paulo')::date - 1),
        semana_inicio = ((now() at time zone 'America/Sao_Paulo')::date - 2)
    where chave_jogador = ${chave}
  `;

  // Mesmo no novo dia, continua bloqueado porque 100.000 já foi batido e os 7 dias não fecharam
  const rAntes7Dias = await fetch(`${baseUrl}/api/suporte/cota?firebaseUid=${fb}&userId=${perfil.id}&deviceId=${deviceId}`);
  assert.equal(rAntes7Dias.status, 200);
  const cAntes = await rAntes7Dias.json();
  assert.equal(cAntes.bloqueado, true);
  assert.equal(cAntes.motivo, 'LIMITE_SEMANAL');
  assert.equal(cAntes.restanteDia, 0);
  assert.equal(cAntes.restanteSemana, 0);

  const rConsumoBloq = await fetch(`${baseUrl}/api/suporte/consumir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firebaseUid: fb,
      userId: perfil.id,
      deviceId,
      pergunta: 'Tentando antes de completar 7 dias',
      resposta: 'Bloqueado'
    })
  });
  assert.equal(rConsumoBloq.status, 429);
  const dConsumoBloq = await rConsumoBloq.json();
  assert.equal(dConsumoBloq.motivo, 'LIMITE_SEMANAL');

  // Avança a semana para exatamente 7 dias completos (semana_inicio = hoje - 7)
  await prisma.$executeRaw`
    update public.suporte_ia_cotas
    set semana_inicio = ((now() at time zone 'America/Sao_Paulo')::date - 7)
    where chave_jogador = ${chave}
  `;

  const rDepois7Dias = await fetch(`${baseUrl}/api/suporte/cota?firebaseUid=${fb}&userId=${perfil.id}&deviceId=${deviceId}`);
  assert.equal(rDepois7Dias.status, 200);
  const cDepois = await rDepois7Dias.json();
  assert.equal(cDepois.permitido, true);
  assert.equal(cDepois.bloqueado, false);
  assert.equal(cDepois.restanteDia, 10000);
  assert.equal(cDepois.restanteSemana, 100000);

  const rNovoConsumo = await fetch(`${baseUrl}/api/suporte/consumir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firebaseUid: fb,
      userId: perfil.id,
      deviceId,
      pergunta: 'Pergunta na nova semana',
      resposta: 'Restaurado com sucesso'
    })
  });
  assert.equal(rNovoConsumo.status, 200);
  const dNovo = await rNovoConsumo.json();
  assert.equal(dNovo.permitido, true);
  assert.equal(dNovo.tokensDia, dNovo.tokensGastos);
  assert.equal(dNovo.tokensSemana, dNovo.tokensGastos);
});

test('RLS bloqueia leitura direta de suporte_ia_cotas e suporte_ia_logs via anon key', async () => {
  const { data: cotas, error: errCotas } = await supabase.from('suporte_ia_cotas').select('id').limit(5);
  assert.ok(errCotas || (Array.isArray(cotas) && cotas.length === 0));

  const { data: logs, error: errLogs } = await supabase.from('suporte_ia_logs').select('id').limit(5);
  assert.ok(errLogs || (Array.isArray(logs) && logs.length === 0));
});

test('conhecimento comunitário executa funil de 3 etapas, remove PII/nomes e garante anonimato absoluto no banco', async () => {
  const marcador = `zqx${Date.now().toString(36).slice(-5)}`;
  const msgComPii =
    `Mano @joaosilva, fala com o CarlosEduardo sobre o combo ${marcador} usando parry e espada perto da muralha! ` +
    `Meu email é teste.privado@gmail.com, cpf 123.456.789-01, zap 11 98765-4321, sala AB12 e https://exemplo.com/dica`;

  const resp = await fetch(`${baseUrl}/api/suporte/comunitario/ingerir`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': '00000000-0000-4000-8000-000000000099',
      'x-firebase-uid': 'fb_proibido_nao_salvar'
    },
    body: JSON.stringify({
      texto: msgComPii,
      nomesConhecidos: ['CarlosEduardo'],
      // Campos proibidos que devem ser sumariamente ignorados
      userId: '00000000-0000-4000-8000-000000000099',
      uid: 'fb_proibido_nao_salvar',
      ip: '192.168.0.1',
      email: 'autor@secreto.com'
    })
  });
  assert.equal(resp.status, 201);
  const body = await resp.json();
  assert.equal(body.aceito, true);
  assert.equal(body.gravado, true);
  assert.equal(body.duplicado, false);
  assert.equal(body.registro.status, 'pendente');
  assert.equal(body.registro.confirmacoes, 1);
  hashesComunitariosCriados.push(body.registro.hashConteudo);

  const refinado = body.registro.textoRefinado;
  assert.equal(refinado.includes('@joaosilva'), false);
  assert.equal(refinado.includes('CarlosEduardo'), false);
  assert.equal(refinado.includes('teste.privado@gmail.com'), false);
  assert.equal(refinado.includes('123.456.789-01'), false);
  assert.equal(refinado.includes('98765-4321'), false);
  assert.equal(refinado.includes('AB12'), false);
  assert.equal(refinado.includes('https://exemplo.com'), false);
  assert.equal(refinado.includes('fb_proibido_nao_salvar'), false);
  assert.equal(refinado.includes('autor@secreto.com'), false);
  assert.match(refinado, /\[jogador\]/);
  assert.match(refinado, /parry/i);

  // Deduplicação: reenvio equivalente incrementa confirmações em vez de criar novo registro
  const respDup = await fetch(`${baseUrl}/api/suporte/comunitario/ingerir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      texto: `MANO @outro, fala com o CarlosEduardo sobre o combo ${marcador} usando parry e espada perto da muralha! ` +
        `Meu email é x@y.com, cpf 000.111.222-33, zap 21 91234-5678, sala ZZ99 e https://outro.com/x`,
      nomesConhecidos: ['CarlosEduardo']
    })
  });
  assert.equal(respDup.status, 200);
  const bodyDup = await respDup.json();
  assert.equal(bodyDup.duplicado, true);
  assert.equal(bodyDup.registro.confirmacoes, 2);

  // Schema sem nenhuma coluna de vínculo com autor/conta/IP
  const registroDb = await prisma.suporteConhecimentoComunitario.findUnique({
    where: { hashConteudo: body.registro.hashConteudo }
  });
  assert.ok(registroDb);
  const chavesPermitidas = ['id', 'textoRefinado', 'topico', 'hashConteudo', 'confirmacoes', 'status', 'createdAt', 'updatedAt'];
  assert.deepEqual(Object.keys(registroDb).sort(), chavesPermitidas.sort());

  // Filtro de respeito (etapa 2) bloqueia ofensa mesmo em leetspeak
  const respOfensa = await fetch(`${baseUrl}/api/suporte/comunitario/ingerir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto: 'Esse jogo de espada tem um b0t muito f0d4 e l1xo mano' })
  });
  assert.equal(respOfensa.status, 202);
  const bodyOfensa = await respOfensa.json();
  assert.equal(bodyOfensa.aceito, false);
  assert.equal(bodyOfensa.etapaRejeicao, 'respeito');

  // Filtro de relevância (etapa 3) bloqueia assunto fora do universo do PVP Livre
  const respIrrel = await fetch(`${baseUrl}/api/suporte/comunitario/ingerir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto: 'Hoje o almoco com arroz feijao e batata frita ficou muito bom demais' })
  });
  assert.equal(respIrrel.status, 202);
  const bodyIrrel = await respIrrel.json();
  assert.equal(bodyIrrel.aceito, false);
  assert.equal(bodyIrrel.etapaRejeicao, 'relevancia');
});

test('RLS e API comunitária bloqueiam leitura de pendente/rejeitado e escrita direta via anon key', async () => {
  const marcador = `rls${Date.now().toString(36).slice(-5)}`;
  const rIng = await fetch(`${baseUrl}/api/suporte/comunitario/ingerir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      texto: `Dica ${marcador} para segurar o escudo e dar parry no choque aereo na arena`
    })
  });
  assert.equal(rIng.status, 201);
  const criado = (await rIng.json()).registro;
  hashesComunitariosCriados.push(criado.hashConteudo);

  // Enquanto pendente: NÃO aparece na API pública nem via anon key no Supabase
  const rPendApi = await fetch(`${baseUrl}/api/suporte/comunitario?busca=${marcador}`);
  assert.equal(rPendApi.status, 200);
  const dPendApi = await rPendApi.json();
  assert.equal(dPendApi.itens.length, 0);

  const { data: pendAnon } = await supabase
    .from('suporte_conhecimento_comunitario')
    .select('id,status')
    .eq('hash_conteudo', criado.hashConteudo);
  assert.equal(Array.isArray(pendAnon) ? pendAnon.length : 0, 0);

  // Rejeitado: também NÃO aparece
  await prisma.suporteConhecimentoComunitario.update({
    where: { id: criado.id },
    data: { status: 'rejeitado' }
  });
  const rRejApi = await fetch(`${baseUrl}/api/suporte/comunitario?busca=${marcador}`);
  const dRejApi = await rRejApi.json();
  assert.equal(dRejApi.itens.length, 0);

  // Aprovado: passa a ser visível tanto na API (com aviso obrigatório) quanto via anon key
  await prisma.suporteConhecimentoComunitario.update({
    where: { id: criado.id },
    data: { status: 'aprovado' }
  });
  const rAprApi = await fetch(`${baseUrl}/api/suporte/comunitario?busca=${marcador}`);
  const dAprApi = await rAprApi.json();
  assert.equal(dAprApi.itens.length, 1);
  assert.equal(dAprApi.itens[0].status, 'aprovado');
  assert.equal(
    dAprApi.avisoObrigatorio,
    'Esta informação foi feita pela comunidade e não tem nada oficial nem verificado por pessoas ou operadores.'
  );

  const { data: aprAnon, error: errAprAnon } = await supabase
    .from('suporte_conhecimento_comunitario')
    .select('id,texto_refinado,status')
    .eq('id', criado.id);
  assert.equal(errAprAnon, null);
  assert.equal(aprAnon.length, 1);
  assert.equal(aprAnon[0].status, 'aprovado');

  // Escrita direta via anon key deve ser bloqueada pelo RLS
  const { error: errInsertAnon } = await supabase
    .from('suporte_conhecimento_comunitario')
    .insert({
      texto_refinado: 'Tentativa nao autorizada de inserir espada na tabela',
      hash_conteudo: `anon_bloq_${sufixo}`,
      status: 'aprovado'
    });
  assert.ok(errInsertAnon, 'Escrita direta por anon key deveria ser bloqueada pelo RLS');
});
