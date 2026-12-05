/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const {DatabaseSync} = require('node:sqlite');
const {test} = require('node:test');
const ts = require('typescript');

// Executa os módulos reais sem importar credenciais nem conectar ao banco remoto.
function carregarTS(arquivo, substituicoes = {}) {
  const filename = path.resolve(__dirname, '..', arquivo);
  const modulo = new Module(filename, module);
  modulo.paths = Module._nodeModulePaths(path.dirname(filename));
  const requerer = Module.createRequire(filename);
  modulo.require = nome => {
    if (Object.hasOwn(substituicoes, nome)) return substituicoes[nome];
    if (nome.startsWith('.')) {
      const destino = path.resolve(path.dirname(filename), nome).replace(/\.js$/, '');
      if (fs.existsSync(`${destino}.ts`)) return carregarTS(path.relative(path.resolve(__dirname, '..'), `${destino}.ts`), substituicoes);
    }
    return requerer(nome);
  };
  const compilado = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
    fileName: filename,
  });
  modulo._compile(compilado.outputText, filename);
  return modulo.exports;
}

const agenda = carregarTS('src/utils/agenda.ts');

function preparar(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  // SQLite verifica a consulta e as mutações; apenas casts e TO_CHAR são adaptados.
  db.function('TO_CHAR', (valor, formato) => formato === 'HH24:MI' ? String(valor).slice(0, 5) : valor);
  db.exec(`
    CREATE TABLE pet(id_usuario INTEGER, id_pet INTEGER, nome TEXT, PRIMARY KEY(id_usuario, id_pet));
    CREATE TABLE agenda(id_usuario INTEGER, id_pet INTEGER, id_agenda INTEGER,
      titulo TEXT, tipo_evento TEXT, data TEXT, hora TEXT, observacoes TEXT);
    CREATE TABLE lembrete(id_usuario INTEGER, id_pet INTEGER, id_lembrete INTEGER DEFAULT 100,
      titulo TEXT, tipo_lembrete TEXT, data TEXT, hora TEXT, status TEXT DEFAULT 'pendente', observacoes TEXT);
    INSERT INTO pet VALUES (1, 1, 'Luna'), (1, 2, 'Thor'), (2, 1, 'Outro tutor');
    INSERT INTO agenda VALUES
      (1,1,5,'Consulta','Consulta veterinária','2026-12-05','10:00:00',NULL),
      (2,1,5,'Consulta privada','Consulta veterinária','2026-12-05','10:00:00',NULL);
    INSERT INTO lembrete VALUES
      (1,1,5,'Comprimido','Medicamento','2026-12-05','09:00:00','pendente',NULL),
      (1,1,6,'Cuidado concluído','Cuidado','2026-12-05','11:00:00','concluido',NULL),
      (1,2,7,'Cuidado Thor','Cuidado','2026-12-06','10:00:00','pendente',NULL),
      (2,1,5,'Lembrete privado','Cuidado','2026-12-05','08:00:00','pendente',NULL);
  `);
  const pool = {query: async (sql, valores = []) => {
    const binds = [];
    const consulta = sql.replace(/::(?:text|date|time)\b/g, '').replace(/\$(\d+)/g, (_, indice) => {
      binds.push(valores[Number(indice) - 1]);
      return '?';
    });
    const rows = db.prepare(consulta).all(...binds).map(row => ({...row}));
    return {rows, rowCount: rows.length};
  }};
  const router = carregarTS('backend/src/routes/recursos.ts', {'../config.js': {pool}}).default;
  async function chamar(metodo, rota, {usuario = 1, params = {}, body = {}} = {}) {
    const camada = router.stack.find(layer => layer.route?.path === rota && layer.route.methods[metodo]);
    assert.ok(camada, `Rota ausente: ${metodo} ${rota}`);
    const resposta = {
      locals: {idUsuario: usuario}, statusCode: 200, body: undefined,
      status(codigo) {this.statusCode = codigo; return this;},
      json(corpo) {this.body = corpo; return this;},
    };
    await camada.route.stack[0].handle({params, body}, resposta);
    return resposta;
  }
  return {db, chamar};
}

test('agenda inclui compromissos e lembretes, ordenados e restritos ao tutor', async t => {
  const {chamar} = preparar(t);
  const resposta = await chamar('get', '/agenda');
  assert.equal(resposta.statusCode, 200);
  assert.deepEqual(resposta.body.eventos.map(item => item.titulo), ['Comprimido', 'Consulta', 'Cuidado concluído', 'Cuidado Thor']);
  assert.equal(resposta.body.eventos[0].origem, 'lembrete');
  assert.equal(resposta.body.eventos[0].hora, '09:00');
  assert.equal(resposta.body.eventos[1].origem, 'agenda');
  assert.equal(resposta.body.eventos[1].status, null);
  const outro = await chamar('get', '/agenda', {usuario: 2});
  assert.deepEqual(outro.body.eventos.map(item => item.titulo), ['Lembrete privado', 'Consulta privada']);
});

test('IDs iguais nas duas tabelas têm chaves e rotas distintas', async t => {
  const {chamar} = preparar(t);
  const {body} = await chamar('get', '/agenda');
  const [lembrete, compromisso] = body.eventos;
  assert.equal(lembrete.id, compromisso.id);
  assert.notEqual(agenda.chaveItemAgenda(lembrete), agenda.chaveItemAgenda(compromisso));
  assert.equal(agenda.rotaItemAgenda(lembrete), '/recursos/lembretes/5');
  assert.equal(agenda.rotaItemAgenda(compromisso), '/recursos/agenda/5');
});

test('excluir lembrete mantém o compromisso com mesmo ID e os dados do outro tutor', async t => {
  const {db, chamar} = preparar(t);
  const resposta = await chamar('delete', '/lembretes/:id', {params: {id: '5'}});
  assert.equal(resposta.statusCode, 200);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM agenda WHERE id_usuario=1 AND id_agenda=5').get().n, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM lembrete WHERE id_usuario=2 AND id_lembrete=5').get().n, 1);
  const {body} = await chamar('get', '/agenda');
  assert.ok(!body.eventos.some(item => item.titulo === 'Comprimido'));
});

test('excluir compromisso mantém o lembrete com mesmo ID', async t => {
  const {db, chamar} = preparar(t);
  assert.equal((await chamar('delete', '/agenda/:id', {params: {id: '5'}})).statusCode, 200);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM lembrete WHERE id_usuario=1 AND id_lembrete=5').get().n, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM agenda WHERE id_usuario=2 AND id_agenda=5').get().n, 1);
});

test('concluir e reabrir lembrete altera o status retornado na agenda', async t => {
  const {chamar} = preparar(t);
  for (const status of ['concluido', 'pendente']) {
    assert.equal((await chamar('patch', '/lembretes/:id', {params: {id: '5'}, body: {status}})).statusCode, 200);
    const {body} = await chamar('get', '/agenda');
    assert.equal(body.eventos.find(item => item.origem === 'lembrete' && item.id === 5).status, status);
  }
  assert.equal((await chamar('patch', '/lembretes/:id', {params: {id: '5'}, body: {status: 'invalido'}})).statusCode, 400);
});

test('cadastrar lembrete aparece na agenda sem criar um compromisso duplicado', async t => {
  const {db, chamar} = preparar(t);
  const resposta = await chamar('post', '/lembretes', {body: {
    id_pet: 1, titulo: 'Dar remédio', tipo_lembrete: 'Medicamento', data: '2026-12-07', hora: '08:30',
  }});
  assert.equal(resposta.statusCode, 201);
  const {body} = await chamar('get', '/agenda');
  assert.equal(body.eventos.filter(item => item.titulo === 'Dar remédio').length, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM agenda WHERE id_usuario=1').get().n, 1);
});

test('filtros distinguem compromissos, lembretes e status', async t => {
  const {chamar} = preparar(t);
  const itens = (await chamar('get', '/agenda')).body.eventos;
  assert.equal(agenda.filtrarAgenda(itens, 'todos').length, 4);
  assert.equal(agenda.filtrarAgenda(itens, 'agenda').length, 1);
  assert.equal(agenda.filtrarAgenda(itens, 'lembrete').length, 3);
  assert.deepEqual(agenda.filtrarAgenda(itens, 'concluido').map(item => item.titulo), ['Cuidado concluído']);
  assert.deepEqual(agenda.filtrarAgenda(itens, 'pendente').map(item => item.titulo), ['Comprimido', 'Cuidado Thor']);
});

test('próximos eventos usam pet, status, data local e horário, preservando a lista original', () => {
  const comum = {id: 1, id_pet: 1, nome_pet: 'Luna', titulo: 'Cuidado', tipo_evento: 'Cuidado', observacoes: null};
  const itens = [
    {...comum, origem: 'agenda', status: null, data: '2026-12-06', hora: '09:00'},
    {...comum, origem: 'lembrete', status: 'pendente', data: '2026-12-05', hora: '23:50'},
    {...comum, origem: 'lembrete', status: 'pendente', data: '2026-12-05', hora: '23:40'},
    {...comum, origem: 'lembrete', status: 'concluido', data: '2026-12-06', hora: '10:00'},
    {...comum, origem: 'agenda', status: null, data: '2026-12-05', hora: '23:00'},
    {...comum, origem: 'lembrete', status: 'pendente', id_pet: 2, data: '2026-12-06', hora: '08:00'},
  ];
  const antes = JSON.stringify(itens);
  const proximos = agenda.proximosDaAgenda(itens, 1, new Date(2026, 11, 5, 23, 30));
  assert.deepEqual(proximos.map(item => `${item.data} ${item.hora}`), ['2026-12-05 23:40', '2026-12-05 23:50', '2026-12-06 09:00']);
  assert.equal(JSON.stringify(itens), antes);
});
