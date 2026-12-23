// Layout de computador da O.S.: menu de tópicos, conteúdo e resumo lateral.
import { chromium, BASE, check, entrar, escolherCliente } from './lib.mjs';
const browser = await chromium.launch(); const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-tipo-negocio').waitFor(); await escolherCliente(page);
  await page.getByLabel('O que o cliente pediu? *').fill('E2E desktop'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('os-desktop').waitFor({ timeout: 15000 });
  const a = await page.getByTestId('topicos').boundingBox(), c = await page.getByTestId('resumo-lateral').boundingBox();
  check(a && c && a.x < c.x && c.x - a.x > 600, 'três áreas: menu à esquerda e resumo à direita');
  check((await page.getByTestId('topico-geral').boundingBox()).y < (await page.getByTestId('topico-servicos').boundingBox()).y, 'menu de tópicos em coluna');
  await page.getByTestId('topico-servicos').click(); await page.getByRole('button', { name: '+ Adicionar serviço' }).click();
  await page.getByLabel('Descrição').last().fill('Visita E2E'); await page.getByLabel('Valor unitário (R$)').last().fill('120');
  await page.getByText(/Salvo (às )?\d/).waitFor({ timeout: 15000 });
  check(/120/.test(await page.getByTestId('resumo-lateral').innerText()), 'resumo lateral atualiza com o valor');
  await page.getByTestId('finalizar-os').click(); await page.getByTestId('pendencias').waitFor();
  check(await page.getByTestId('resumo-lateral').isVisible(), 'resumo continua visível ao finalizar');
  await page.screenshot({ path: process.env.SHOT ?? '/tmp/os-desktop.png' });
  console.log('OK desktop');
} finally { await browser.close(); }
