// Entrega e retirada da assistência interna (exige OS_ID de uma O.S. interna concluída).
import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/' + process.env.OS_ID); await page.getByTestId('retirada').waitFor({ timeout: 20000 });
  check(await page.getByTestId('retirada-bloqueada').isVisible() && await page.getByTestId('marcar-pronto').count() === 0, 'sem checklist de qualidade aprovado não libera o aparelho');
  await page.getByTestId('qualidade').waitFor(); const n = await page.locator('[data-testid^="q-item-"]').count(); check(n >= 3, `checklist de qualidade tem ${n} testes`);
  await page.getByTestId('q-aprovar').click(); check(await page.getByText(/Faltam \d+ teste/).isVisible(), 'não aprova com testes pendentes');
  for (let i = 0; i < n; i++) await page.getByTestId(`q-${i}-ok`).click();
  await page.getByTestId('q-0-falha').click(); await page.getByTestId('q-aprovar').click(); check(await page.getByText(/falharam/).isVisible(), 'não aprova com teste que falhou');
  await page.getByTestId('q-0-ok').click(); await page.getByTestId('q-aprovar').click(); await page.getByTestId('qualidade-aprovado').waitFor({ timeout: 10000 }); check(true, 'checklist aprovado');
  await page.reload(); await page.getByTestId('qualidade-aprovado').waitFor({ timeout: 15000 }); check(true, 'aprovação persiste após recarregar');
  check(await page.getByTestId('marcar-pronto').isVisible(), 'após aprovar, oferece "pronto para retirada"');
  check(await page.getByTestId('abrir-retirada').count() === 0, 'não permite retirar antes de marcar como pronto');
  await page.getByTestId('marcar-pronto').click(); await page.getByTestId('retirada-pronto').waitFor({ timeout: 10000 }); check(true, 'marcado como pronto'); await page.getByText('O aparelho já foi liberado para retirada').waitFor({ timeout: 8000 }); check(await page.getByTestId('q-aprovar').count() === 0, 'checklist trava depois de liberar');
  check(await page.getByTestId('retirada-whats').count() === 1, 'botão de WhatsApp para avisar o cliente');
  await page.reload(); await page.getByTestId('retirada-pronto').waitFor({ timeout: 15000 }); check(true, 'pronto persiste após recarregar');
  await page.getByTestId('abrir-retirada').click(); await page.getByTestId('confirmar-retirada').click(); check(await page.getByText('Informe quem está retirando').isVisible(), 'exige nome de quem retira');
  await page.getByTestId('ret-nome').fill('Maria Souza'); await page.getByTestId('confirmar-retirada').click(); check(await page.getByText('Confirme que o cliente conferiu').isVisible(), 'exige conferência do aparelho');
  await page.getByTestId('ret-conf').click(); await page.getByTestId('confirmar-retirada').click(); await page.getByTestId('retirada-feita').waitFor({ timeout: 10000 }); check(true, 'retirada registrada');
  await page.reload(); await page.getByTestId('retirada-feita').waitFor({ timeout: 15000 }); check((await page.getByTestId('retirada-feita').innerText()).includes('Maria Souza'), 'retirada persiste com o nome');
  check(await page.getByTestId('abrir-retirada').count() === 0 && await page.getByTestId('marcar-pronto').count() === 0, 'após retirar não há mais ações (registro imutável)');
  // Termo de retirada em PDF
  const resp = page.waitForResponse((r) => r.url().includes('/functions/v1/pdf') && r.request().method() === 'POST', { timeout: 40000 });
  await page.getByTestId('retirada').getByTestId('pdf-baixar').click(); const r = await resp; check(r.status() === 200, 'função de PDF respondeu 200 para o termo de retirada');
  const j = await r.json(); check(/termo-retirada-os-\d+\.pdf/.test(j.nome), 'nome do arquivo é termo-retirada-os-N.pdf');
  const f = await fetch(j.url); const buf = Buffer.from(await f.arrayBuffer()); check(buf.subarray(0, 4).toString() === '%PDF' && buf.length > 1500, `arquivo gerado é um PDF válido (${buf.length} bytes)`);
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); await page.screenshot({ path: '/tmp/ret.png' }); process.exitCode = 1; } finally { await browser.close(); }
