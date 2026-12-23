import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
const vis = async (loc, ms = 15000) => loc.first().waitFor({ timeout: ms }).then(() => true).catch(() => false);
try {
  await entrar(page); await page.getByText('Olá,').waitFor();
  await page.goto(BASE + '/cadastros/equipamentos');
  check(await vis(page.getByTestId('cad-categoria'), 30000), 'cadastros semeados e seletor de categoria visível');
  check(await vis(page.getByTestId('cad-item-Receptor GPS'), 30000), 'categoria Agrícola traz Receptor GPS');
  check(await vis(page.getByTestId('cad-item-Chicote elétrico')), 'Agrícola traz Chicote elétrico');
  await page.getByTestId('cad-categoria').click(); await page.getByText('Celulares', { exact: true }).click();
  check(await vis(page.getByTestId('cad-item-Smartphone')) && !(await page.getByTestId('cad-item-Receptor GPS').isVisible().catch(() => false)), 'trocar categoria não mistura registros');
  await page.getByTestId('cad-nome').fill('Celular rústico'); await page.getByTestId('cad-add').click();
  check(await vis(page.getByTestId('cad-item-Celular rústico')), 'novo tipo cadastrado na categoria');
  await page.getByTestId('cad-nome').fill('celular rústico'); await page.getByTestId('cad-add').click();
  check(await vis(page.getByText('Já existe um cadastro com esse nome.')), 'duplicado bloqueado');
  await page.getByTestId('cad-descer-Smartphone').click();
  const ord1 = () => page.locator('[data-testid^="cad-item-"]').evaluateAll((e) => e.map((x) => x.getAttribute('data-testid')));
  await page.waitForFunction(() => document.querySelector('[data-testid^="cad-item-"]')?.getAttribute('data-testid') === 'cad-item-Celular convencional', null, { timeout: 8000 }).catch(() => {});
  const ord = await ord1(); check(ord[0] === 'cad-item-Celular convencional', 'ordem alterada (' + ord.slice(0, 3).join(',') + ')');
  await page.getByTestId('cad-desativar-Celular rústico').click(); await page.waitForTimeout(1200); await page.getByTestId('cad-f-inativos').click();
  check(await vis(page.getByTestId('cad-item-Celular rústico')) && !(await page.getByTestId('cad-item-Smartphone').isVisible().catch(() => false)), 'filtro de inativos');
  await page.getByTestId('cad-f-todos').click(); await page.getByTestId('cad-excluir-Celular rústico').click();
  await page.getByTestId('cad-item-Celular rústico').waitFor({ state: 'detached', timeout: 8000 }); check(true, 'exclusão de tipo nunca usado');
  await page.getByTestId('aba-acessorios').click(); check(await vis(page.getByTestId('cad-item-Capinha')), 'acessórios de Celulares');
  await page.getByTestId('aba-marcas').click(); check(await vis(page.getByTestId('cad-item-Apple')), 'marcas de Celulares');
  await page.getByTestId('aba-checklists').click(); check(await vis(page.getByTestId('cad-tipo-ck')), 'aba checklist com seletores');
  await page.getByTestId('cad-tipo-ck').click(); await page.getByText('Smartphone', { exact: true }).last().click();
  check(await vis(page.getByText('Identificação do IMEI')) || await vis(page.locator('input[value="Identificação do IMEI"]')), 'checklist de recebimento do Smartphone carregado');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
