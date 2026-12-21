import { abrir, entrar, check } from './lib.mjs';
const { browser, page } = await abrir();
const cod = 'E2E' + Date.now().toString().slice(-6);
try {
  await entrar(page);
  await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.getByText('Mais', { exact: true }).click();
  await page.getByText('Produtos, peças e serviços', { exact: true }).click();
  await page.getByRole('button', { name: '+ Novo item' }).click();
  await page.getByRole('button', { name: 'Salvar item' }).click();
  check(await page.getByText('Informe a descrição.').isVisible(), 'valida descricao');
  await page.getByLabel('Descrição *', { exact: true }).fill('E2E Capacitor 35uF');
  await page.getByLabel('Código', { exact: true }).fill(cod);
  await page.getByLabel('Preço de custo').fill('20');
  await page.getByLabel('Preço de venda').fill('50');
  check(await page.getByText('Margem: 60%').isVisible(), 'margem calculada ao vivo');
  await page.getByRole('button', { name: 'Salvar item' }).click();
  await page.getByText('E2E Capacitor 35uF').first().waitFor({ timeout: 15000 });
  check(true, 'item aparece no catalogo');
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: '+ Novo item' }).click();
  await page.getByLabel('Descrição *', { exact: true }).fill('Outro');
  await page.getByLabel('Código', { exact: true }).fill(cod);
  await page.waitForTimeout(900); await page.getByRole('button', { name: 'Salvar item' }).click();
  await page.getByText('Já existe um item com este código.').waitFor({ timeout: 15000 });
  check(true, 'codigo duplicado bloqueado com mensagem');
} finally { await browser.close(); }
