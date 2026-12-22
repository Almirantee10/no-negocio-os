// Catálogo por segmento: provisionamento no cadastro, serviços específicos, e a ordem tipo -> categoria -> serviço na O.S.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const SUF = String(Date.now()).slice(-6);
const { browser, page } = await abrir();
const opcoes = async (testId) => { await page.getByTestId(testId).click(); await page.getByTestId('seletor-painel').waitFor(); await page.waitForTimeout(900); const t = await page.getByTestId('seletor-painel').innerText(); return t; };
const escolher = async (testId, nome) => { await page.getByTestId(testId).click(); await page.getByTestId('seletor-painel').waitFor(); await page.getByLabel('Pesquisar').fill(nome); await page.getByTestId('seletor-painel').getByRole('button', { name: nome, exact: true }).first().click(); await page.getByTestId('seletor-painel').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {}); };
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  // 1) serviços provisionados no cadastro (urbano + interna)
  await page.goto(BASE + '/cadastros/servicos'); await page.getByTestId('srv-novo').waitFor({ timeout: 20000 }); await page.getByText('Instalação de ar-condicionado', { exact: true }).waitFor({ timeout: 20000 });
  check(await page.getByTestId('srv-Troca de tela').isVisible() && await page.getByTestId('srv-Troca de disjuntor').isVisible(), 'serviços sugeridos de assistência e urbano criados no cadastro');
  check(await page.getByTestId('srv-Calibração de pulverizador').count() === 0, 'serviços de agro não aparecem para quem não escolheu agro');
  // 2) duplicado recusado
  await page.getByTestId('srv-novo').click(); await page.getByTestId('srv-nome').fill('Troca de tela');
  await page.getByTestId('srv-categoria').click(); await page.getByLabel('Pesquisar').fill('Celulares'); await page.getByTestId('seletor-painel').getByRole('button', { name: 'Celulares', exact: true }).click();
  await page.getByTestId('srv-salvar').click(); check(await page.getByText('Já existe um serviço com esse nome nessa categoria').isVisible(), 'serviço duplicado na categoria é recusado');
  // 3) novo serviço + valor/garantia
  await page.getByTestId('srv-nome').fill('E2E Alto-falante ' + SUF + ''); await page.getByTestId('srv-valor').fill('120,50'); await page.getByTestId('srv-garantia').fill('45');
  await page.getByTestId('srv-salvar').click(); await page.getByText('Serviço salvo.').waitFor({ timeout: 15000 }); check(true, 'novo serviço salvo');
  await page.reload(); await page.getByTestId('srv-busca').waitFor({ timeout: 20000 }); await page.getByTestId('srv-busca').fill('alto-falante'); await page.getByText(/R\$ 120,50/).first().waitFor({ timeout: 15000 }); check(await page.getByText(/R\$ 120,50.*garantia 45 dias/).first().isVisible(), 'valor e garantia persistem após recarregar');
  // 4) desativar não apaga
  await page.getByTestId('srv-E2E Alto-falante ' + SUF + '').getByRole('button', { name: 'Desativar' }).click(); await page.getByText('Mostrar inativos').click();
  await page.getByText('E2E Alto-falante ' + SUF + ' (inativo)').waitFor({ timeout: 15000 }).catch(() => {}); check(await page.getByText('E2E Alto-falante ' + SUF + ' (inativo)').isVisible(), 'serviço desativado fica no histórico como inativo');
  await page.getByTestId('srv-E2E Alto-falante ' + SUF + '').getByRole('button', { name: 'Ativar' }).click();
  // 5) O.S.: ordem tipo -> categoria -> serviço, filtros e preenchimento
  await page.goto(BASE + '/os/nova'); await page.getByTestId('sel-tipo').waitFor({ timeout: 20000 });
  const lt = await opcoes('sel-tipo'); check(lt.includes('Instalação') && lt.includes('Visita técnica') && !lt.includes('Reparo'), 'O.S. urbana vê só os tipos do urbano'); await page.getByLabel('Fechar painel').click(); await page.getByTestId('seletor-painel').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  const lu = await opcoes('sel-categoria'); check(lu.includes('Ar-condicionado') && !lu.includes('Celulares') && !lu.includes('Plantio'), 'O.S. urbana não mistura categorias de outros segmentos'); await page.getByLabel('Fechar painel').click(); await page.getByTestId('seletor-painel').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await escolher('os-tipo-negocio', 'Assistência técnica interna');
  const li = await opcoes('sel-tipo'); check(li.includes('Reparo') && !li.includes('Vistoria') && !li.includes('Retorno técnico'), 'trocar para assistência mostra os tipos da assistência'); await page.getByLabel('Fechar painel').click(); await page.getByTestId('seletor-painel').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  const lc = await opcoes('sel-categoria'); check(lc.includes('Celulares') && !lc.includes('Plantio') && !lc.includes('Ar-condicionado'), 'categorias só do segmento da O.S.'); await page.getByLabel('Fechar painel').click(); await page.getByTestId('seletor-painel').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await escolher('sel-categoria', 'Celulares');
  const ls = await opcoes('sel-servico'); check(ls.includes('Troca de tela') && !ls.includes('Troca de disjuntor'), 'serviços filtrados pela categoria escolhida'); await page.getByLabel('Fechar painel').click(); await page.getByTestId('seletor-painel').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await escolher('sel-servico', 'Troca de tela');
  check((await page.getByTestId('os-desc').inputValue()) === 'Troca de tela', 'serviço preenche a descrição');
  // 6) cadastro rápido de tipo sem perder o formulário
  await page.getByTestId('os-desc').fill('Tela quebrada do cliente');
  await page.getByTestId('sel-tipo').click(); await page.getByRole('button', { name: 'Cadastrar novo tipo' }).click();
  await page.getByTestId('novo-nome').fill('E2E Tipo rápido'); await page.getByTestId('novo-salvar').click();
  await page.getByText('E2E Tipo rápido').first().waitFor({ timeout: 15000 }); await page.getByTestId('seletor-painel').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  check((await page.getByTestId('os-desc').inputValue()) === 'Tela quebrada do cliente', 'cadastro rápido de tipo não perde o que foi digitado');
  await page.waitForTimeout(500); await escolherCliente(page); await page.getByRole('button', { name: 'Abrir O.S.' }).click(); await page.waitForURL(/\/os\/[0-9a-f-]{36}/, { timeout: 20000 });
  check(true, 'O.S. criada com serviço do catálogo');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
