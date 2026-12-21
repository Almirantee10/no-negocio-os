import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  // ordem da barra: Mais, Início, +, O.S., Agenda
  const xs = [];
  for (const n of ['Mais', 'Início']) xs.push((await page.getByText(n, { exact: true }).last().boundingBox()).x);
  xs.push((await page.getByTestId('botao-criar').boundingBox()).x);
  for (const n of ['O.S.', 'Agenda']) xs.push((await page.getByText(n, { exact: true }).last().boundingBox()).x);
  check(xs.every((x, i) => !i || x > xs[i - 1]), 'barra na ordem Mais, Início, +, O.S., Agenda');
  // menu +
  await page.getByTestId('botao-criar').click();
  for (const n of Object.values({a:'criar-orc',b:'criar-os',c:'criar-cli',d:'criar-tipo'})) await page.getByTestId(n).waitFor({ timeout: 5000 });
  check(true, 'menu + mostra as 4 ações');
  await page.waitForTimeout(500);
  const caixas = []; for (const n of ['criar-orc', 'criar-os', 'criar-cli', 'criar-tipo']) { const l = await page.getByTestId(n).boundingBox(); const tx = await page.getByTestId(n).locator('xpath=following-sibling::*[1]').boundingBox(); caixas.push({ x: Math.min(l.x, tx.x), y: l.y, width: Math.max(l.width, tx.width), height: tx.y + tx.height - l.y }); }
  const sobrepoe = caixas.some((a, i) => caixas.some((b, j) => i < j && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height));
  check(!sobrepoe, 'botões do semicírculo não se sobrepõem');
  await page.getByLabel('Fechar menu de criação').click(); await page.getByTestId('criar-cli').waitFor({ state: 'hidden', timeout: 5000 }); check(true, 'X fecha o menu');
  await page.getByTestId('botao-criar').click(); await page.getByTestId('criacao-fundo').click({ position: { x: 20, y: 60 } });
  await page.getByTestId('criar-cli').waitFor({ state: 'hidden', timeout: 5000 }); check(true, 'toque fora fecha o menu');
  await page.getByTestId('botao-criar').click(); await page.getByTestId('criar-tipo').click();
  await page.getByText('Cadastros').first().waitFor({ timeout: 10000 });
  const nome = 'Tipo E2E ' + Date.now() % 100000;
  await page.getByTestId('cad-nome').fill(nome); await page.getByTestId('cad-salvar').click(); await page.getByText('Cadastro salvo.').waitFor({ timeout: 10000 }); check(true, 'novo tipo de atendimento salvo no banco');
  await page.getByTestId('cad-nome').fill(nome); await page.getByTestId('cad-salvar').click(); await page.getByText(/Já existe/).waitFor({ timeout: 8000 }); check(true, 'duplicidade bloqueada');
  // menu Mais por categorias
  await page.goto(BASE); await page.getByText('Olá,').waitFor(); await page.getByText('Mais', { exact: true }).click();
  for (const g of ['Operacional', 'Cadastros', 'Gestão', 'Configurações']) await page.getByText(g, { exact: true }).waitFor({ timeout: 5000 });
  check(true, 'Mais organizado por categorias');
  // seletor no formulário de O.S.
  await page.goto(BASE + '/os/nova');
  await page.getByTestId('busca-cliente').click(); await page.getByTestId('seletor-painel').waitFor(); check(true, 'campo cliente abre painel deslizante');
  await page.getByLabel('Pesquisar').fill('zzzz-inexistente'); await page.getByText('Nenhum item encontrado.').waitFor({ timeout: 5000 }); check(true, 'pesquisa instantânea filtra');
  await page.getByLabel('Fechar painel').click(); await page.getByTestId('seletor-painel').waitFor({ state: 'hidden' });
  await escolherCliente(page); await page.getByTestId('seletor-painel').waitFor({ state: 'hidden' }); check(await page.getByText('E2E João Silva').first().isVisible(), 'seleção fecha o painel e mostra só o escolhido');
  await page.getByTestId('sel-tipo').click(); await page.getByRole('button', { name: nome, exact: true }).click();
  check(await page.getByTestId('sel-tipo').innerText().then((t) => t.includes(nome)), 'tipo recém-criado aparece no seletor');
  await page.getByTestId('sel-prio').click(); await page.getByRole('button', { name: 'Urgente', exact: true }).click(); check((await page.getByTestId('sel-prio').innerText()).includes('Urgente'), 'prioridade selecionada');
} finally { await browser.close(); }
