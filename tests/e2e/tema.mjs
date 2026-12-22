// Tema claro/escuro/automático no celular (menu Mais e menu lateral), com persistência.
import { chromium, BASE, USER, check } from './lib.mjs';
const b = await chromium.launch();
try {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light' }); const p = await ctx.newPage();
  await p.goto(BASE + '/entrar'); await p.getByLabel('E-mail ou login').fill(USER.email); await p.getByLabel('Senha').fill(USER.senha); await p.getByRole('button', { name: 'Entrar' }).click(); await p.getByText('Olá,').waitFor({ timeout: 25000 });
  const bg = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await p.goto(BASE + '/mais'); await p.getByTestId('seletor-tema').waitFor({ timeout: 15000 });
  check(await bg() === 'rgb(255, 255, 255)', 'padrão: tema claro');
  await p.getByRole('button', { name: 'Tema escuro' }).click(); await p.waitForTimeout(300); check(await bg() === 'rgb(10, 10, 10)', 'Tema escuro no celular escurece o app');
  await p.reload(); await p.getByTestId('seletor-tema').waitFor({ timeout: 15000 }); await p.waitForTimeout(500); check(await bg() === 'rgb(10, 10, 10)', 'tema escolhido persiste ao recarregar');
  await p.getByRole('button', { name: 'Tema claro' }).click(); await p.waitForTimeout(300); check(await bg() === 'rgb(255, 255, 255)', 'Tema claro volta ao claro');
  await p.getByRole('button', { name: 'Seguir o aparelho' }).click(); await p.waitForTimeout(300); check(await bg() === 'rgb(255, 255, 255)', 'Seguir o aparelho com sistema claro fica claro');
  await ctx.close();
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' }); const p2 = await ctx2.newPage();
  await p2.goto(BASE + '/entrar'); await p2.getByLabel('E-mail ou login').fill(USER.email); await p2.getByLabel('Senha').fill(USER.senha); await p2.getByRole('button', { name: 'Entrar' }).click(); await p2.getByText('Olá,').waitFor({ timeout: 25000 });
  await p2.goto(BASE + '/mais'); await p2.getByTestId('seletor-tema').waitFor({ timeout: 15000 }); await p2.waitForTimeout(400);
  check(await p2.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(255, 255, 255)', 'mesmo com o aparelho em modo escuro, o padrão é o tema claro');
  await p2.getByRole('button', { name: 'Seguir o aparelho' }).click(); await p2.waitForTimeout(300); check(await p2.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(10, 10, 10)', 'Seguir o aparelho acompanha o modo escuro do sistema');
  await p2.getByRole('button', { name: 'Tema escuro' }).click(); await p2.waitForTimeout(300);
  await p2.getByRole('button', { name: 'Tema claro' }).click(); await p2.waitForTimeout(300); check(await p2.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(255, 255, 255)', 'Tema claro força claro mesmo com sistema escuro');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await b.close(); }
