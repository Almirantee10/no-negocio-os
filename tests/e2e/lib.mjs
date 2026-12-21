import { createRequire } from 'module';
const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
export const BASE = process.env.E2E_BASE ?? 'http://localhost:8081';
export const USER = { email: 'e2e.teste@example.com', senha: 'Senha12345' };
export async function abrir() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  return { browser, page };
}
export async function entrar(page) {
  await page.goto(BASE);
  await page.getByLabel('E-mail').fill(USER.email);
  await page.getByLabel('Senha').fill(USER.senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
}
export function check(cond, msg) { if (!cond) { console.log('FALHOU:', msg); process.exitCode = 1; throw new Error(msg); } console.log('ok  -', msg); }
