// Seletor da conta para pagamento por documento + registro de responsáveis na O.S.
import { abrir, entrar, check, BASE, expandirOs } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os'); await page.getByTestId('quadro').waitFor({ timeout: 20000 });
  await page.getByText('E2E aberta seletor').first().click(); await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  await page.getByTestId('sel-conta-doc').waitFor({ timeout: 10000 }); check(true, 'seletor de conta aparece com 2+ contas');
  await page.getByTestId('sel-conta-doc').click(); await page.getByText('Segunda conta').first().click();
  await page.waitForTimeout(1200); await page.reload(); await page.getByTestId('sel-conta-doc').waitFor({ timeout: 15000 });
  check((await page.getByTestId('sel-conta-doc').innerText()).includes('Segunda conta'), 'conta escolhida persiste');
  await expandirOs(page);
  await page.getByTestId('registro-autoria').waitFor({ timeout: 10000 });
  const t = await page.getByTestId('registro-autoria').innerText(); console.log(JSON.stringify(t)); check(/Criada por: Carlos E2E/.test(t) && /Técnico responsável: Carlos E2E/.test(t), 'registro de responsáveis mostra criador e técnico');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
