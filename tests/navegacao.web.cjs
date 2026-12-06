const assert = require('node:assert/strict');
const {Buffer} = require('node:buffer');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {test} = require('node:test');

// Uso: PETZEIRO_WEB_DIR deve apontar para uma exportação Expo Web.
// As respostas abaixo existem apenas no navegador de teste; a API não é acessada.
const simularAPI = `(() => {
  const original = window.fetch.bind(window);
  window.__pedidosPetzeiro = [];
  const pet = {id_pet: 1, nome: 'Pet de teste', especie: 'Cachorro', raca: null, sexo: 'desconhecido', data_nascimento: null};
  window.fetch = async (entrada, opcoes = {}) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada.url, location.href);
    if (url.origin === location.origin) return original(entrada, opcoes);
    const metodo = opcoes.method || 'GET';
    window.__pedidosPetzeiro.push({caminho: url.pathname, metodo});
    let dados;
    if (url.pathname === '/usuarios/login' && metodo === 'POST') {
      dados = {token: 'token-apenas-do-teste', usuario: {id_usuario: 1, nome: 'Tutor de teste', email: 'teste@example.com'}};
    } else if (metodo !== 'GET') {
      throw new Error('O teste não permite gravações na API.');
    } else if (url.pathname === '/pets') dados = {pets: [pet]};
    else if (url.pathname === '/pets/1/vacinas') dados = {vacinas: []};
    else if (url.pathname === '/recursos/medicamentos') dados = {medicamentos: []};
    else if (url.pathname === '/recursos/tratamentos') dados = {tratamentos: []};
    else if (url.pathname === '/recursos/compromissos') dados = {compromissos: []};
    else throw new Error('Requisição não prevista no teste: ' + url.pathname);
    return new Response(JSON.stringify(dados), {status: 200, headers: {'Content-Type': 'application/json'}});
  };
})();`;

async function aguardar(condicao, descricao, timeout = 12000) {
  const fim = Date.now() + timeout;
  while (Date.now() < fim) {
    const valor = await condicao();
    if (valor) return valor;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Tempo esgotado: ${descricao}`);
}

test('navegação inferior e atalhos de Saúde no Expo Web', {timeout: 90000}, async t => {
  assert.ok(process.env.PETZEIRO_WEB_DIR, 'Defina PETZEIRO_WEB_DIR com a pasta exportada pelo Expo.');
  const raiz = path.resolve(process.env.PETZEIRO_WEB_DIR);
  assert.ok(fs.existsSync(path.join(raiz, 'index.html')), 'Exporte a plataforma web antes de executar o teste.');
  const navegador = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const perfil = await fsp.mkdtemp(path.join(os.tmpdir(), 'petzeiro-navegacao-browser-'));
  const mime = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon'};
  const servidor = http.createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const arquivo = path.resolve(raiz, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!arquivo.startsWith(raiz + path.sep)) {res.writeHead(403).end(); return;}
    try {
      const conteudo = await fsp.readFile(arquivo);
      res.writeHead(200, {'Content-Type': mime[path.extname(arquivo)] || 'application/octet-stream'}).end(conteudo);
    } catch {res.writeHead(404).end();}
  });
  await new Promise(resolve => servidor.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => {servidor.closeAllConnections(); servidor.close(resolve);}));

  const chrome = spawn(navegador, ['--headless=new', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-sync', '--disable-component-update',
    '--remote-debugging-port=0', `--user-data-dir=${perfil}`, 'about:blank'], {windowsHide: true, stdio: 'ignore'});
  let erroInicial;
  chrome.on('error', erro => {erroInicial = erro;});
  let fecharNavegador = async () => {if (chrome.exitCode === null) chrome.kill();};
  t.after(() => fecharNavegador());
  await aguardar(() => {
    if (erroInicial) throw erroInicial;
    if (chrome.exitCode !== null) throw new Error(`Chrome encerrou com código ${chrome.exitCode}.`);
    return fs.existsSync(path.join(perfil, 'DevToolsActivePort'));
  }, 'inicialização do navegador');
  const porta = (await fsp.readFile(path.join(perfil, 'DevToolsActivePort'), 'utf8')).split('\n')[0];
  const versao = await (await fetch(`http://127.0.0.1:${porta}/json/version`)).json();
  const socket = new WebSocket(versao.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {socket.addEventListener('open', resolve, {once: true}); socket.addEventListener('error', reject, {once: true});});
  const pendentes = new Map();
  let sequencia = 0;
  socket.addEventListener('message', evento => {
    const resposta = JSON.parse(evento.data);
    const pedido = pendentes.get(resposta.id);
    if (!pedido) return;
    pendentes.delete(resposta.id);
    clearTimeout(pedido.timer);
    if (resposta.error) pedido.reject(new Error(resposta.error.message));
    else pedido.resolve(resposta.result);
  });
  function enviar(method, params = {}, sessionId) {
    const id = ++sequencia;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {pendentes.delete(id); reject(new Error(`CDP sem resposta: ${method}`));}, 15000);
      pendentes.set(id, {resolve, reject, timer});
      socket.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}));
    });
  }
  fecharNavegador = async () => {
    await enviar('Browser.close').catch(() => {});
    socket.close();
    if (chrome.exitCode === null) chrome.kill();
  };
  const {targetId} = await enviar('Target.createTarget', {url: 'about:blank'});
  const {sessionId} = await enviar('Target.attachToTarget', {targetId, flatten: true});
  const comando = (method, params) => enviar(method, params, sessionId);
  async function avaliar(expression) {
    const resposta = await comando('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
    if (resposta.exceptionDetails) throw new Error(resposta.exceptionDetails.exception?.description || resposta.exceptionDetails.text);
    return resposta.result.value;
  }
  const esperarTexto = texto => aguardar(() => avaliar(`document.body.innerText.includes(${JSON.stringify(texto)})`), texto);
  const clicarNav = rotulo => avaliar(`document.querySelector('[data-testid="navegacao-inferior"] [aria-label=${JSON.stringify(rotulo)}]').click()`);
  const voltar = () => avaliar(`document.querySelector('[aria-label="Voltar"]').click()`);
  const clicarTexto = texto => avaliar(`(() => {
    const elemento = [...document.querySelectorAll('div,span,button')].find(el => el.textContent === ${JSON.stringify(texto)} && el.getClientRects().length);
    if (!elemento) throw new Error('Texto não encontrado: ' + ${JSON.stringify(texto)});
    elemento.click();
  })()`);

  await comando('Page.enable');
  await comando('Page.addScriptToEvaluateOnNewDocument', {source: simularAPI});
  await comando('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 1, mobile: false});
  await comando('Page.navigate', {url: `http://127.0.0.1:${servidor.address().port}`});
  await aguardar(() => avaliar(`!!document.querySelector('input[placeholder="E-mail"]')`), 'tela de entrada');
  for (const [placeholder, valor] of [['E-mail', 'teste@example.com'], ['Senha', 'senha-apenas-do-teste']]) {
    await avaliar(`document.querySelector('input[placeholder=${JSON.stringify(placeholder)}]').focus()`);
    await comando('Input.insertText', {text: valor});
  }
  await clicarTexto('Entrar');
  await esperarTexto('Meus pets');

  await t.test('cinco posições iguais e botão + central em quatro larguras', async () => {
    for (const largura of [320, 375, 768, 1280]) {
      await comando('Emulation.setDeviceMetricsOverride', {width: largura, height: 900, deviceScaleFactor: 1, mobile: false});
      const medidas = await avaliar(`(() => {
        const nav = document.querySelector('[data-testid="navegacao-inferior"]');
        const caixa = nav.getBoundingClientRect();
        const filhos = [...nav.children];
        const botoes = filhos.map(el => el.matches('[role="button"]') ? el : el.querySelector('[role="button"]'));
        const centro = botoes[2].getBoundingClientRect();
        return {largura: caixa.width, centroBarra: caixa.x + caixa.width / 2, centroMais: centro.x + centro.width / 2,
          larguras: filhos.map(el => el.getBoundingClientRect().width), rotulos: botoes.map(el => el.getAttribute('aria-label'))};
      })()`);
      assert.deepEqual(medidas.rotulos, ['Início', 'Agenda', 'Adicionar pet', 'Saúde', 'Mais']);
      assert.equal(medidas.larguras.length, 5);
      assert.ok(medidas.larguras.every(valor => Math.abs(valor - medidas.largura / 5) < 1), JSON.stringify(medidas));
      assert.ok(Math.abs(medidas.centroMais - medidas.centroBarra) < 1, JSON.stringify(medidas));
    }
    await comando('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 1, mobile: false});
  });

  await t.test('Início sem pet e bloqueio de Vacinas sem seleção', async () => {
    await clicarNav('Início');
    await esperarTexto('Meus pets');
    await clicarNav('Saúde');
    await esperarTexto('Cuidados com seus pets');
    await clicarTexto('Vacinas');
    await esperarTexto('Selecione um animal em Meus pets para acessar as vacinas.');
    assert.equal(await avaliar(`window.__pedidosPetzeiro.some(p => p.caminho.endsWith('/vacinas'))`), false);
  });

  await t.test('seleção de pet e Início abrem o Dashboard', async () => {
    await clicarTexto('Pet de teste');
    await esperarTexto('Próximos eventos');
    await clicarNav('Saúde');
    await esperarTexto('Cuidados de Pet de teste');
    await clicarNav('Início');
    await esperarTexto('Próximos eventos');
  });

  for (const [titulo, caminho] of [['Vacinas', '/pets/1/vacinas'], ['Medicamentos', '/recursos/medicamentos'], ['Tratamentos', '/recursos/tratamentos']]) {
    await t.test(`Saúde abre ${titulo} e o retorno mantém a seção`, async () => {
      await clicarNav('Saúde');
      await esperarTexto('Cuidados de Pet de teste');
      const antes = await avaliar(`window.__pedidosPetzeiro.length`);
      await clicarTexto(titulo);
      await aguardar(() => avaliar(`window.__pedidosPetzeiro.slice(${antes}).some(p => p.caminho === ${JSON.stringify(caminho)})`), `requisição de ${titulo}`);
      assert.equal(await avaliar(`!!document.querySelector('[data-testid="navegacao-inferior"] [aria-label="Saúde"][aria-selected="true"]')`), true);
      await voltar();
      await esperarTexto('Cuidados de Pet de teste');
    });
  }

  await t.test('Vacinas mantém a barra no histórico e oculta durante o cadastro', async () => {
    await clicarTexto('Vacinas');
    await aguardar(() => avaliar(`!!document.querySelector('[aria-label="Registrar nova vacina"]')`), 'histórico de vacinas');
    await avaliar(`document.querySelector('[aria-label="Registrar nova vacina"]').click()`);
    await esperarTexto('Nova vacina');
    assert.equal(await avaliar(`!!document.querySelector('[data-testid="navegacao-inferior"]')`), false);
    await voltar();
    await aguardar(() => avaliar(`!!document.querySelector('[data-testid="navegacao-inferior"]')`), 'barra no histórico');
    await voltar();
    await esperarTexto('Cuidados de Pet de teste');
  });

  await t.test('Agenda e botão + preservam a criação de compromisso', async () => {
    await clicarNav('Agenda');
    await esperarTexto('Novo compromisso');
    await clicarNav('Adicionar à agenda');
    await esperarTexto('Salvar compromisso');
    await clicarNav('Início');
    await esperarTexto('Próximos eventos');
  });

  await t.test('Medicamentos preserva o + e o retorno para Saúde', async () => {
    await clicarNav('Saúde');
    await clicarTexto('Medicamentos');
    await esperarTexto('Adicionar medicamento');
    await clicarNav('Adicionar medicamento');
    await esperarTexto('Salvar medicamento');
    await voltar();
    await esperarTexto('Adicionar medicamento');
    await voltar();
    await esperarTexto('Cuidados de Pet de teste');
  });

  await t.test('retornos antigos do Dashboard e Mais são preservados', async () => {
    await clicarNav('Início');
    await clicarTexto('Vacinas');
    await aguardar(() => avaliar(`!!document.querySelector('[aria-label="Voltar"]') && document.body.innerText.includes('Vacinas') && !document.body.innerText.includes('Próximos eventos')`), 'histórico de vacinas pelo Dashboard');
    await voltar();
    await esperarTexto('Próximos eventos');
    await clicarNav('Mais');
    await esperarTexto('Mais opções');
    await clicarTexto('Tratamentos');
    await esperarTexto('Adicionar tratamento');
    await voltar();
    await esperarTexto('Mais opções');
  });

  await t.test('botão + fora da Agenda e Medicamentos mantém cadastro de pet', async () => {
    await clicarNav('Início');
    await clicarNav('Adicionar pet');
    await esperarTexto('Cadastrar Pet');
    await clicarNav('Saúde');
    await esperarTexto('Cuidados de Pet de teste');
  });
  const captura = await comando('Page.captureScreenshot', {format: 'png'});
  const imagem = path.join(perfil, 'saude-390.png');
  await fsp.writeFile(imagem, Buffer.from(captura.data, 'base64'));
  console.log(`Captura da seção Saúde: ${imagem}`);
});
