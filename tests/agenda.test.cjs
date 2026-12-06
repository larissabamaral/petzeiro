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

const compromissos = carregarTS('src/utils/compromissos.ts');

function preparar(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  // SQLite verifica a consulta e as mutações; apenas casts e TO_CHAR são adaptados.
  db.function('TO_CHAR', (valor, formato) => formato === 'HH24:MI' ? String(valor).slice(0, 5) : valor);
  db.exec(`
    CREATE TABLE pet(id_usuario INTEGER, id_pet INTEGER, nome TEXT, PRIMARY KEY(id_usuario, id_pet));
    CREATE TABLE lembrete(id_usuario INTEGER, id_pet INTEGER, id_lembrete INTEGER DEFAULT 100,
      titulo TEXT, tipo_lembrete TEXT, data TEXT, hora TEXT, status TEXT DEFAULT 'pendente', observacoes TEXT,
      PRIMARY KEY(id_usuario,id_pet,id_lembrete));
    INSERT INTO pet VALUES (1, 1, 'Luna'), (1, 2, 'Thor'), (2, 1, 'Outro tutor');
    INSERT INTO lembrete VALUES
      (1,1,5,'Comprimido','Medicamento','2026-12-05','09:00:00','pendente',NULL),
      (1,1,8,'Consulta','Consulta','2026-12-05','10:00:00','pendente',NULL),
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
    const camada = router.stack.find(layer => {
      if (!layer.route?.methods[metodo]) return false;
      const caminhos = Array.isArray(layer.route.path) ? layer.route.path : [layer.route.path];
      return caminhos.includes(rota);
    });
    assert.ok(camada, `Rota ausente: ${metodo} ${rota}`);
    const resposta = {
      locals: {idUsuario: usuario}, statusCode: 200, body: undefined,
      status(codigo) {this.statusCode = codigo; return this;},
      json(corpo) {this.body = corpo; return this;},
    };
    await camada.route.stack[0].handle({params, body, path: rota}, resposta);
    return resposta;
  }
  return {db, chamar};
}

test('GET /compromissos retorna a agenda unificada em ordem e restrita ao tutor', async t => {
  const {chamar} = preparar(t);
  const resposta = await chamar('get', '/compromissos');
  assert.equal(resposta.statusCode, 200);
  assert.deepEqual(resposta.body.compromissos.map(item => item.titulo), ['Comprimido', 'Consulta', 'Cuidado concluído', 'Cuidado Thor']);
  const primeiro = resposta.body.compromissos[0];
  assert.equal(primeiro.id_compromisso, 5);
  assert.equal(primeiro.tipo_lembrete, 'Medicamento');
  assert.equal(primeiro.data, '2026-12-05');
  assert.equal(primeiro.hora, '09:00');
  assert.equal(primeiro.status, 'pendente');
  const outro = await chamar('get', '/compromissos', {usuario: 2});
  assert.deepEqual(outro.body.compromissos.map(item => item.titulo), ['Lembrete privado']);
});

test('aliases de leitura registrados como arrays retornam os mesmos compromissos', async t => {
  const {chamar} = preparar(t);
  const atuais = (await chamar('get', '/compromissos')).body.compromissos;
  assert.deepEqual((await chamar('get', '/agenda')).body.eventos, atuais);
  assert.deepEqual((await chamar('get', '/lembretes')).body.lembretes, atuais);
  for (const item of atuais) {
    assert.equal(item.id_agenda, item.id_compromisso);
    assert.equal(item.id_lembrete, item.id_compromisso);
    assert.equal(item.tipo_evento, item.tipo_lembrete);
  }
});

test('cadastro usa o corpo produzido pelo formulário atual e aparece uma única vez', async t => {
  const {db, chamar} = preparar(t);
  const campos = {...compromissos.camposNovos(1, '2026-12-07'), titulo: '  Dar remédio  ', tipo: 'Medicamento', hora: '08:30', observacoes: '  Após a refeição  '};
  const body = compromissos.corpoValidado(campos);
  assert.notEqual(typeof body, 'string');
  const resposta = await chamar('post', '/compromissos', {body});
  assert.equal(resposta.statusCode, 201);
  assert.equal(resposta.body.id_compromisso, resposta.body.id_lembrete);
  assert.equal(resposta.body.id_compromisso, resposta.body.id_agenda);
  const itens = (await chamar('get', '/compromissos')).body.compromissos;
  const novos = itens.filter(item => item.id_compromisso === resposta.body.id_compromisso);
  assert.equal(novos.length, 1);
  assert.equal(novos[0].titulo, 'Dar remédio');
  assert.equal(novos[0].tipo_lembrete, 'Medicamento');
  assert.equal(novos[0].observacoes, 'Após a refeição');
  assert.equal(novos[0].status, 'pendente');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM lembrete WHERE id_usuario=1').get().n, 5);
});

test('edição atualiza o compromisso e preserva os dados do outro tutor', async t => {
  const {db, chamar} = preparar(t);
  const original = (await chamar('get', '/compromissos')).body.compromissos.find(item => item.id_compromisso === 5);
  const campos = {...compromissos.camposExistentes(original), id_pet: 2, titulo: 'Cuidado ajustado', tipo: 'Cuidado', data: '08/12/2026', hora: '14:30'};
  const body = compromissos.corpoValidado(campos);
  assert.notEqual(typeof body, 'string');
  const resposta = await chamar('put', '/compromissos/:id', {params: {id: '5'}, body});
  assert.equal(resposta.statusCode, 200);
  const atualizado = (await chamar('get', '/compromissos')).body.compromissos.find(item => item.id_compromisso === 5);
  assert.equal(atualizado.id_pet, 2);
  assert.equal(atualizado.nome_pet, 'Thor');
  assert.equal(atualizado.titulo, 'Cuidado ajustado');
  assert.equal(atualizado.data, '2026-12-08');
  assert.equal(atualizado.hora, '14:30');
  assert.equal(atualizado.status, 'pendente');
  assert.equal(db.prepare('SELECT titulo FROM lembrete WHERE id_usuario=2 AND id_lembrete=5').get().titulo, 'Lembrete privado');
});

test('concluir e reabrir compromisso atualiza o status sem afetar outro tutor', async t => {
  const {db, chamar} = preparar(t);
  for (const status of ['concluido', 'pendente']) {
    assert.equal((await chamar('patch', '/compromissos/:id', {params: {id: '5'}, body: {status}})).statusCode, 200);
    const itens = (await chamar('get', '/compromissos')).body.compromissos;
    assert.equal(itens.find(item => item.id_compromisso === 5).status, status);
    assert.equal(db.prepare('SELECT status FROM lembrete WHERE id_usuario=2 AND id_lembrete=5').get().status, 'pendente');
  }
  assert.equal((await chamar('patch', '/compromissos/:id', {params: {id: '5'}, body: {status: 'invalido'}})).statusCode, 400);
});

test('exclusão remove o compromisso e preserva o registro de mesmo ID de outro tutor', async t => {
  const {db, chamar} = preparar(t);
  assert.equal((await chamar('delete', '/compromissos/:id', {params: {id: '5'}})).statusCode, 200);
  assert.ok(!(await chamar('get', '/compromissos')).body.compromissos.some(item => item.id_compromisso === 5));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM lembrete WHERE id_usuario=2 AND id_lembrete=5').get().n, 1);
  assert.equal((await chamar('delete', '/compromissos/:id', {params: {id: '5'}})).statusCode, 404);
});

test('um tutor não pode alterar, concluir nem excluir um compromisso de outro', async t => {
  const {chamar} = preparar(t);
  const body = {id_pet: 1, titulo: 'Alteração não autorizada', tipo: 'Consulta', data: '2026-12-07', hora: '10:00'};
  assert.equal((await chamar('put', '/compromissos/:id', {usuario: 2, params: {id: '8'}, body})).statusCode, 404);
  assert.equal((await chamar('patch', '/compromissos/:id', {usuario: 2, params: {id: '8'}, body: {status: 'concluido'}})).statusCode, 404);
  assert.equal((await chamar('delete', '/compromissos/:id', {usuario: 2, params: {id: '8'}})).statusCode, 404);
  const original = (await chamar('get', '/compromissos')).body.compromissos.find(item => item.id_compromisso === 8);
  assert.equal(original.titulo, 'Consulta');
  assert.equal(original.status, 'pendente');
});

test('cadastro e edição recusam associação a pet que não pertence ao tutor', async t => {
  const {chamar} = preparar(t);
  const body = {id_pet: 2, titulo: 'Pet de outro tutor', tipo: 'Cuidado', data: '2026-12-07', hora: '10:00'};
  assert.equal((await chamar('post', '/compromissos', {usuario: 2, body})).statusCode, 404);
  assert.equal((await chamar('put', '/compromissos/:id', {usuario: 2, params: {id: '5'}, body})).statusCode, 404);
});

test('validação mantém a rejeição de datas inexistentes, horários e campos inválidos', async t => {
  const {chamar} = preparar(t);
  const valido = {id_pet: 1, titulo: 'Compromisso', tipo: 'Cuidado', data: '2026-12-07', hora: '10:00'};
  for (const campos of [{data: '2026-02-30'}, {data: '2026-02-29'}, {data: '07/12/2026'}, {hora: '25:61'}, {titulo: ''}, {tipo: ''}]) {
    assert.equal((await chamar('post', '/compromissos', {body: {...valido, ...campos}})).statusCode, 400);
  }
  assert.equal((await chamar('post', '/compromissos', {body: {...valido, data: '2028-02-29'}})).statusCode, 201);
});

test('IDs inválidos são recusados antes de executar mutações', async t => {
  const {chamar} = preparar(t);
  for (const id of ['0', '-1', 'abc']) {
    assert.equal((await chamar('patch', '/compromissos/:id', {params: {id}, body: {status: 'concluido'}})).statusCode, 400);
    assert.equal((await chamar('delete', '/compromissos/:id', {params: {id}})).statusCode, 400);
  }
});

test('aliases antigos e seus nomes de campos continuam operando sobre a mesma fonte', async t => {
  for (const [rota, campoTipo] of [['/agenda', 'tipo_evento'], ['/lembretes', 'tipo_lembrete']]) {
    await t.test(rota, async sub => {
      const {chamar} = preparar(sub);
      const resposta = await chamar('post', rota, {body: {
        id_pet: 1, titulo: 'Compatibilidade', [campoTipo]: 'Cuidado', data: '2026-12-07', hora: '08:30',
      }});
      assert.equal(resposta.statusCode, 201);
      const id = String(resposta.body.id_compromisso);
      assert.equal((await chamar('patch', `${rota}/:id`, {params: {id}, body: {status: 'concluido'}})).statusCode, 200);
      const item = (await chamar('get', '/compromissos')).body.compromissos.find(c => String(c.id_compromisso) === id);
      assert.equal(item.titulo, 'Compatibilidade');
      assert.equal(item.status, 'concluido');
      assert.equal((await chamar('delete', `${rota}/:id`, {params: {id}})).statusCode, 200);
      assert.ok(!(await chamar('get', '/compromissos')).body.compromissos.some(c => String(c.id_compromisso) === id));
    });
  }
});
