import { abrir, entrar, check, BASE, definirDespesas } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await definirDespesas(page, false);
  await page.goto(BASE + '/financeiro');
  await page.getByTestId('fin-liquido').waitFor({ timeout: 20000 }); check(true, 'painel financeiro carrega com dados reais');
  check(await page.getByText('Visão geral').isVisible() && await page.getByText('Contas a receber').first().isVisible() && await page.getByText('Metas', { exact: true }).isVisible(), 'abas Visão geral / Contas a receber / Metas');
  check((await page.getByText('Contas a pagar', { exact: true }).count()) === 0, 'contas a pagar fica oculto quando a empresa não usa despesas');
  check(await page.getByText('Despesas desativadas').first().isVisible(), 'aviso de despesas opcionais');
  await page.getByTestId('fin-grupo-finalizadas').click(); await page.getByTestId('fin-detalhe').waitFor({ timeout: 15000 }); check(true, 'indicador abre a relação detalhada de O.S.');
  await page.getByRole('button', { name: /^O\.S\. \d+/ }).first().click(); await page.waitForURL(/\/os\//, { timeout: 15000 }); check(true, 'item da relação abre a O.S.');
  await page.goto(BASE + '/financeiro'); await page.getByTestId('fin-liquido').waitFor({ timeout: 20000 });
  await page.getByText('Ano anterior', { exact: true }).click(); await page.waitForTimeout(1500); check(await page.getByTestId('fin-liquido').isVisible(), 'filtro de período responde');
  await page.getByText('Metas', { exact: true }).click(); await page.getByTestId('meta-faturamento').waitFor({ timeout: 15000 });
  await page.getByTestId('meta-in-faturamento').fill('5000'); await page.getByTestId('meta-salvar-faturamento').click();
  await page.getByText('Meta salva.').waitFor({ timeout: 15000 }); check(true, 'meta salva'); await page.getByText('% atingido').first().waitFor({ timeout: 15000 }); check(true, 'meta mostra percentual atingido');
} finally { await browser.close(); }
