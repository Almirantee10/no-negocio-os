// Uso: node kanban-assistencia.mjs <coluna> <numeroOS> [naoVisivel...]  — confere em qual coluna do quadro a O.S. está.
import { abrir, entrar, check, BASE } from './lib.mjs';
const [col, num, ...fora] = process.argv.slice(2);
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os'); await page.getByTestId('quadro').waitFor({ timeout: 20000 });
  const ok = await page.getByTestId(`coluna-${col}`).getByTestId(`cartao-${num}`).waitFor({ timeout: 8000 }).then(() => true, () => false);
  check(ok, `O.S. #${num} está na coluna ${col}`);
  for (const f of fora) check(await page.getByTestId(`coluna-${f}`).count() === 0, `coluna ${f} não aparece neste segmento`);
  if (process.env.ARRASTAR) { await page.getByTestId(`menu-${num}`).click(); check(await page.getByTestId('mover-em_testes').count() === 0, 'colunas automáticas não aparecem no menu de mover'); }
  if (process.env.COLUNAS) { const ids = await page.locator('[data-testid^="coluna-"]').evaluateAll((e) => e.map((x) => x.getAttribute('data-testid').replace('coluna-', ''))); console.log('COLUNAS', ids.join(',')); }
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
