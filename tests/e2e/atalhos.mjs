import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await page.setViewportSize({ width: 1366, height: 800 });
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.locator('body').click({ position: { x: 700, y: 400 } });
  await page.keyboard.press('/'); check(await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'busca-global'), '"/" foca a pesquisa');
  await page.keyboard.type('nnn'); check((await page.getByTestId('busca-global').inputValue()) === 'nnn', 'teclas simples não disparam atalhos enquanto digita');
  await page.keyboard.press('Escape'); await page.locator('body').click({ position: { x: 700, y: 500 } });
  await page.keyboard.press('Control+k'); check(await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'busca-global'), 'Ctrl+K foca a pesquisa');
  await page.locator('body').click({ position: { x: 700, y: 500 } }); await page.keyboard.press('n'); check(await page.getByRole('button', { name: 'Novo orçamento' }).isVisible(), '"N" abre o menu Nova');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.keyboard.press('?'); await page.getByTestId('ajuda-atalhos').waitFor({ timeout: 5000 }); check(true, '"?" mostra a lista de atalhos');
  check(await page.getByText('G depois O').isVisible(), 'lista traz os atalhos de navegação'); await page.keyboard.press('Escape'); await page.waitForTimeout(300); check(await page.getByTestId('ajuda-atalhos').count() === 0, 'Esc fecha a lista');
  await page.getByTestId('abrir-atalhos').click(); await page.getByTestId('ajuda-atalhos').waitFor(); check(true, 'botão do cabeçalho abre a lista'); await page.getByTestId('fechar-atalhos').click();
  await page.keyboard.press('g'); await page.keyboard.press('o'); await page.waitForURL(/\/os$/, { timeout: 8000 }); check(true, 'G depois O abre as O.S.');
  await page.keyboard.press('g'); await page.keyboard.press('c'); await page.waitForURL(/\/clientes/, { timeout: 8000 }); check(true, 'G depois C abre os clientes');
  await page.keyboard.press('g'); await page.keyboard.press('i'); await page.waitForTimeout(1200); check(!/\/clientes|\/os/.test(page.url()), 'G depois I volta ao início');
  const l0 = Math.round((await page.getByTestId('sidebar').boundingBox()).width); await page.keyboard.press('Control+b'); await page.waitForTimeout(300); check(Math.round((await page.getByTestId('sidebar').boundingBox()).width) !== l0, 'Ctrl+B continua recolhendo o menu');
  await page.keyboard.press('Control+b');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(500); await page.keyboard.press('?'); check(await page.getByTestId('ajuda-atalhos').count() === 0, 'no celular não há atalhos de teclado');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
