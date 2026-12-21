import { abrir, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await page.goto(BASE + '/cadastro');
  await page.getByLabel('Confirmar senha', { exact: true }).waitFor();
  check(true, 'rotulo Confirmar senha visivel');
  const campo = page.getByTestId('senha');
  await campo.fill('Abc12345');
  check((await campo.evaluate((e) => e.type)) === 'password', 'senha oculta por padrao');
  await page.getByRole('button', { name: 'Ver caracteres' }).first().click(); await page.waitForTimeout(500);
  check((await campo.evaluate((e) => e.type)) === 'text', 'olho mostra a senha');
  await page.getByRole('button', { name: 'Ocultar caracteres' }).first().click();
  check((await campo.evaluate((e) => e.type)) === 'password', 'olho oculta de novo');
  check(await page.getByRole('button', { name: /caracteres/ }).count() === 2, 'olho nos dois campos');
} finally { await browser.close(); }
