import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/garantias'); await page.getByTestId('gar-1').waitFor({ timeout: 20000 }); check(true, 'O.S. concluída com garantia listada');
  check(await page.getByText(/90 dias · até/).first().isVisible() && await page.getByText(/Vigente · \d+ dia/).first().isVisible(), 'prazo e situação vigente');
  await page.getByRole('button', { name: 'Vencidas' }).click(); check(await page.getByText('Nenhuma garantia').isVisible(), 'filtro Vencidas vazio');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
