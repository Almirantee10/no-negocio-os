import { chromium, BASE, USER, check, concluirNoFluxo } from './lib.mjs';
// Roda com contexto de toque (celular). Precisa de uma O.S. aberta do usuário e2e.
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
try {
  await page.goto(BASE);
  await page.getByLabel('E-mail').fill(USER.email); await page.getByLabel('Senha').fill(USER.senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova');
  await page.getByTestId('busca-cliente').fill('E2E João'); await page.getByText('E2E João Silva').first().click();
  await page.getByTestId('os-desc').fill('E2E assinatura'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  await concluirNoFluxo(page, { item: 'Item', valor: '10', ate: 8 });
  // o fluxo roda em desktop; a etapa 8 é aberta aqui e o desenho é testado em contexto de toque
  const btn = page.getByRole('button', { name: 'Abrir área de assinatura' }).first();
  await btn.scrollIntoViewIfNeeded(); await btn.click();
  const canvas = page.getByTestId('canvas-Assinatura do cliente');
  await canvas.waitFor();
  const ov = await page.evaluate(() => ({ html: getComputedStyle(document.documentElement).overflow, body: getComputedStyle(document.body).overflow }));
  check(ov.html === 'hidden' && ov.body === 'hidden', 'rolagem da página bloqueada com a área aberta');
  const ta = await canvas.evaluate((e) => getComputedStyle(e).touchAction);
  check(ta === 'none', 'touch-action: none no canvas');
  // confirmar vazio é bloqueado
  await page.getByRole('button', { name: 'Confirmar assinatura' }).click();
  check(await page.getByText('Desenhe a assinatura antes de confirmar.').isVisible(), 'não confirma assinatura vazia');
  // desenhar com ponteiro
  await page.waitForTimeout(900);
  const b = await canvas.boundingBox(); const sy0 = await page.evaluate(() => window.scrollY);
  await page.mouse.move(b.x + 20, b.y + 20); await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + 20 + i * 20, b.y + 20 + (i % 3) * 20);
  await page.mouse.up();
  await page.mouse.move(b.x + 30, b.y + b.height - 30); await page.mouse.down(); await page.mouse.move(b.x + 200, b.y + b.height - 50); await page.mouse.up();
  check(await canvas.locator('path').count() > 0, 'traço desenhado no canvas');
  check((await page.evaluate(() => window.scrollY)) === sy0, 'tela não rolou durante o desenho');
  // desfazer último traço remove só o último
  const d1 = await canvas.locator('path').getAttribute('d');
  await page.getByRole('button', { name: 'Desfazer último traço' }).click();
  const d2 = await canvas.locator('path').getAttribute('d');
  check(d2 && d1 !== d2 && d1.startsWith(d2), 'desfazer remove só o último traço');
  // girar para paisagem preserva
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500);
  check(await canvas.locator('path').count() > 0 && (await canvas.locator('path').getAttribute('d')).length > 10, 'assinatura preservada ao girar');
  const b2 = await canvas.boundingBox();
  check(Math.abs(b2.width / b2.height - 2) < 0.02, 'proporção 2:1 mantida (sem distorcer)');
  await page.getByRole('button', { name: 'Confirmar assinatura' }).click();
  await page.getByText('Assinatura do cliente salva.').waitFor({ timeout: 15000 });
  check(true, 'assinatura salva e vinculada à O.S.');
  const ov2 = await page.evaluate(() => getComputedStyle(document.documentElement).overflow);
  check(ov2 !== 'hidden', 'rolagem restaurada após fechar');
} finally { await browser.close(); }
