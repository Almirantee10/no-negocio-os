import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  // --- O.S. ---
  await page.goto(BASE + '/os/nova');
  await page.getByTestId('busca-cliente').fill('E2E João'); await page.getByText('E2E João Silva').first().click();
  await page.getByTestId('os-desc').fill('E2E para excluir'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  const url = page.url();
  await page.getByRole('button', { name: 'Excluir O.S.' }).click();
  check(await page.getByTestId('confirma-exclusao').isVisible(), 'pede confirmação antes de excluir a O.S.');
  await page.getByRole('button', { name: 'Cancelar' }).last().click();
  check(await page.getByRole('button', { name: 'Excluir O.S.' }).isVisible(), 'cancelar mantém a O.S.');
  await page.getByRole('button', { name: 'Excluir O.S.' }).click();
  await page.getByRole('button', { name: 'Confirmar exclusão' }).click();
  await page.waitForURL((u) => !u.href.includes('/os/') || u.pathname === '/os', { timeout: 15000 });
  await page.goto(url);
  await page.getByText('Não foi possível carregar a O.S.').waitFor({ timeout: 15000 }); check(true, 'O.S. excluída não existe mais');
  // --- Orçamento ---
  await page.goto(BASE + '/orcamentos');
  await page.getByRole('button', { name: '+ Novo orçamento' }).click();
  await page.getByLabel('Cliente *').fill('E2E João'); await page.getByText('E2E João Silva').first().click();
  await page.getByRole('button', { name: '+ Item avulso' }).click();
  await page.getByLabel('Descrição', { exact: true }).last().fill('Item p/ excluir'); await page.getByLabel('Valor unitário (R$)').fill('50');
  await page.getByRole('button', { name: 'Salvar orçamento' }).click();
  await page.getByText(/Orçamento #\d+/).first().waitFor({ timeout: 20000 });
  const url2 = page.url();
  await page.getByRole('button', { name: 'Excluir orçamento' }).click();
  await page.getByRole('button', { name: 'Confirmar exclusão' }).click();
  await page.waitForURL((u) => u.pathname === '/orcamentos', { timeout: 15000 });
  await page.goto(url2);
  await page.getByText('Não foi possível carregar o orçamento.').waitFor({ timeout: 15000 }); check(true, 'orçamento excluído não existe mais');
} finally { await browser.close(); }
