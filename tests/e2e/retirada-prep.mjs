// Prepara uma O.S. da assistência interna e imprime o id (a conclusão é feita por SQL no teste).
import { abrir, entrar, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova'); await page.getByLabel('O que o cliente pediu? *').waitFor({ timeout: 15000 }); await escolherCliente(page);
  await page.getByLabel('O que o cliente pediu? *').fill('Celular sem tela E2E retirada'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); console.log('OSID', page.url().match(/os\/([0-9a-f-]+)/)[1]);
} finally { await browser.close(); }
