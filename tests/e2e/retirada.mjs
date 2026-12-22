// Entrega e retirada da assistência interna (exige OS_ID de uma O.S. interna concluída).
import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/' + process.env.OS_ID); await page.getByTestId('retirada').waitFor({ timeout: 20000 });
  check(await page.getByTestId('marcar-pronto').isVisible(), 'O.S. concluída da assistência oferece "pronto para retirada"');
  check(await page.getByTestId('abrir-retirada').count() === 0, 'não permite retirar antes de marcar como pronto');
  await page.getByTestId('marcar-pronto').click(); await page.getByTestId('retirada-pronto').waitFor({ timeout: 10000 }); check(true, 'marcado como pronto');
  check(await page.getByTestId('retirada-whats').count() === 1, 'botão de WhatsApp para avisar o cliente');
  await page.reload(); await page.getByTestId('retirada-pronto').waitFor({ timeout: 15000 }); check(true, 'pronto persiste após recarregar');
  await page.getByTestId('abrir-retirada').click(); await page.getByTestId('confirmar-retirada').click(); check(await page.getByText('Informe quem está retirando').isVisible(), 'exige nome de quem retira');
  await page.getByTestId('ret-nome').fill('Maria Souza'); await page.getByTestId('confirmar-retirada').click(); check(await page.getByText('Confirme que o cliente conferiu').isVisible(), 'exige conferência do aparelho');
  await page.getByTestId('ret-conf').click(); await page.getByTestId('confirmar-retirada').click(); await page.getByTestId('retirada-feita').waitFor({ timeout: 10000 }); check(true, 'retirada registrada');
  await page.reload(); await page.getByTestId('retirada-feita').waitFor({ timeout: 15000 }); check((await page.getByTestId('retirada-feita').innerText()).includes('Maria Souza'), 'retirada persiste com o nome');
  check(await page.getByTestId('abrir-retirada').count() === 0 && await page.getByTestId('marcar-pronto').count() === 0, 'após retirar não há mais ações (registro imutável)');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); await page.screenshot({ path: '/tmp/ret.png' }); process.exitCode = 1; } finally { await browser.close(); }
