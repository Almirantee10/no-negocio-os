import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
const larg = async () => Math.round((await page.getByTestId('sidebar').boundingBox()).width);
const conteudo = async () => Math.round((await page.getByTestId('cabecalho-desktop').boundingBox()).width);
try {
  await page.setViewportSize({ width: 1366, height: 800 });
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  check(await larg() === 272, 'menu começa expandido (272 px)'); const c0 = await conteudo();
  await page.getByTestId('recolher-menu').click(); await page.waitForTimeout(300);
  check(await larg() === 72, 'botão recolhe o menu (72 px, só ícones)'); check(await conteudo() > c0 + 150, 'conteúdo ganha espaço');
  check(await page.getByTestId('menu-os').isVisible(), 'ícones continuam clicáveis'); await page.getByTestId('menu-os').click(); await page.waitForURL(/\/os/); check(true, 'navega pelo menu recolhido');
  await page.reload(); await page.getByTestId('sidebar').waitFor({ timeout: 20000 }); await page.waitForTimeout(500);
  check(await larg() === 72, 'preferência de menu recolhido persiste após recarregar');
  await page.keyboard.press('Control+b'); await page.waitForTimeout(300); check(await larg() === 272, 'Ctrl+B expande o menu');
  await page.keyboard.press('Control+b'); await page.waitForTimeout(300); check(await larg() === 72, 'Ctrl+B recolhe o menu');
  await page.getByTestId('recolher-menu').click(); await page.waitForTimeout(300); check(await larg() === 272, 'botão expande de novo');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(500); check(await page.getByTestId('sidebar').count() === 0, 'no celular não há menu fixo (usa o botão Mais)');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
