// Layout responsivo: 6 resoluções, sem rolagem horizontal da página, shell no computador e menu inferior no celular.
import { chromium, BASE, USER, check } from './lib.mjs';
const RES = [[390, 844], [768, 1024], [1280, 720], [1366, 768], [1920, 1080], [2560, 1440]];
const ROTAS = ['/', '/os', '/clientes', '/orcamentos', '/agenda', '/financeiro', '/equipe', '/negocio', '/relatorios'];
const browser = await chromium.launch(); let falhas = 0;
try {
  for (const [w, h] of RES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    await page.goto(BASE + '/entrar'); await page.getByLabel('E-mail').fill(USER.email); await page.getByLabel('Senha').fill(USER.senha); await page.getByRole('button', { name: 'Entrar' }).click();
    await page.getByText('Olá,').waitFor({ timeout: 25000 }); const desk = w >= 1024;
    if (desk) { await page.getByTestId('sidebar').waitFor(); check(await page.getByTestId('cabecalho-desktop').isVisible(), `${w}x${h}: menu lateral e cabeçalho`); check((await page.getByTestId('tab-mais').count()) === 0 || !(await page.getByTestId('tab-mais').isVisible()), `${w}x${h}: sem menu inferior`); }
    else check(await page.getByTestId('tab-mais').isVisible() && (await page.getByTestId('sidebar').count()) === 0, `${w}x${h}: menu inferior do celular/tablet`);
    for (const r of ROTAS) {
      await page.goto(BASE + r); await page.waitForTimeout(2500);
      const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      if (o.sw > o.cw + 1) { falhas++; console.log(`FALHOU: ${w}x${h} ${r}: rolagem horizontal (${o.sw} > ${o.cw})`); }
      if (w === 1366 || w === 390 || w === 2560) await page.screenshot({ path: `/tmp/resp-${w}-${r === '/' ? 'inicio' : r.slice(1)}.png` });
    }
    if (desk) { const lar = (await page.getByTestId('sidebar').boundingBox()).width; await page.goto(BASE + '/'); await page.getByTestId('recolher-menu').click(); await page.waitForTimeout(300); const rec = (await page.getByTestId('sidebar').boundingBox()).width; check(rec < lar && rec <= 80, `${w}x${h}: menu lateral recolhe só com ícones (${lar}px → ${rec}px)`); await page.getByTestId('alternar-tema').click(); await page.getByTestId('busca-global').fill('E2E'); await page.getByTestId('resultados-busca').waitFor({ timeout: 8000 }); check(true, `${w}x${h}: pesquisa global e tema`); }
    await ctx.close(); console.log(`ok  - ${w}x${h} percorrido`);
  }
  if (falhas) process.exitCode = 1;
} finally { await browser.close(); }
