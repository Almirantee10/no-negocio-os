// Gera o link de acompanhamento na O.S. interna (OS_ID) e abre a página pública sem login.
import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/' + process.env.OS_ID); await page.getByTestId('acompanhamento-cliente').waitFor({ timeout: 20000 });
  check(await page.getByTestId('acomp-link').count() === 0, 'link só aparece depois de gerar');
  await page.getByTestId('acomp-alternar').click(); await page.getByTestId('acomp-gerar').click(); const el = page.getByTestId('acomp-link'); await el.waitFor({ timeout: 15000 });
  const link = (await el.innerText()).trim(); check(/\/a\/[0-9a-f]{64}$/.test(link), 'link de acompanhamento gerado');
  check(await page.getByTestId('acomp-copiar').isVisible(), 'botão copiar disponível');
  // cliente: contexto anônimo
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p2 = await ctx.newPage();
  await p2.goto(link.replace(/^https?:\/\/[^/]+/, BASE)); await p2.getByTestId('acomp-etapa').waitFor({ timeout: 20000 });
  const etapa = (await p2.getByTestId('acomp-etapa').innerText()).split('\n')[0]; console.log('ETAPA', etapa); check(true, 'página pública abre sem login');
  const txt = await p2.locator('body').innerText(); check(!/R\$|senha|bloqueio/i.test(txt), 'página não mostra valores nem dados sensíveis');
  check(/Olá, \w+/.test(txt) && /O\.S\. #\d+/.test(txt), 'mostra o primeiro nome e o número da O.S.');
  const p3 = await ctx.newPage(); await p3.goto(BASE + '/a/' + 'b'.repeat(64)); await p3.getByText('Link indisponível').waitFor({ timeout: 20000 }); check(true, 'link inválido => indisponível');
  const p4 = await ctx.newPage(); await p4.goto(BASE + '/p/' + link.split('/a/')[1]); await p4.getByText('Link indisponível').waitFor({ timeout: 20000 }); check(true, 'link de acompanhamento não abre como orçamento');
  if (process.env.ESPERADA) check(etapa === process.env.ESPERADA, `etapa exibida: ${etapa}`);
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
