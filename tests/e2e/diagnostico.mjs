// Assistência interna: diagnóstico, taxa, orçamento ligado à O.S., devolução sem reparo.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
async function novaOs(desc) {
  await page.goto(BASE + '/os/nova'); await page.getByLabel('O que o cliente pediu? *').waitFor({ timeout: 15000 }); await escolherCliente(page);
  await page.getByLabel('O que o cliente pediu? *').fill(desc); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('recebimento-interno').waitFor({ timeout: 10000 });
  return page.url().match(/os\/([0-9a-f-]+)/)[1];
}
async function irEtapa4() { for (let i = 0; i < 6 && !(await page.getByTestId('diagnostico').count()); i++) { if (await page.getByTestId('iniciar-reparo').count()) { await page.getByTestId('iniciar-reparo').click(); await page.waitForTimeout(1500); } const c = page.getByTestId('continuar'); if (!(await c.count())) break; await c.click().catch(() => {}); await page.waitForTimeout(700); } await page.getByTestId('diagnostico').waitFor({ timeout: 10000 }); }
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/negocio'); await page.getByRole('button', { name: 'Segmento de atuação' }).click();
  for (const id of ['agro', 'urbano', 'interna']) { const el = page.getByTestId(`tipo-${id}`); await el.waitFor(); if (((await el.getAttribute('aria-checked')) === 'true') !== (id === 'interna')) await el.click(); }
  await page.getByTestId('segmento-salvar').click(); await page.getByText('Segmento de atuação salvo').waitFor({ timeout: 25000 });
  await novaOs('Notebook não liga'); await irEtapa4();
  check(await page.getByTestId('diag-defeito').isVisible(), 'etapa 4 da assistência mostra o diagnóstico');
  await page.getByTestId('diag-defeito').fill('Fonte queimada'); await page.getByTestId('diag-causa').fill('Surto de energia'); await page.getByTestId('diag-solucao').fill('Trocar a fonte'); await page.getByTestId('diag-prazo').fill('3');
  await page.getByTestId('diag-cobra').click(); await page.getByTestId('diag-valor').fill('80,00'); await page.getByTestId('diag-res-reparavel').click();
  await page.getByTestId('diag-salvar').click(); await page.getByText('Diagnóstico salvo.').waitFor({ timeout: 10000 }); check(true, 'diagnóstico salvo');
  await page.reload(); await irEtapa4(); check(await page.getByTestId('diag-defeito').inputValue() === 'Fonte queimada' && await page.getByTestId('diag-valor').inputValue() === '80,00', 'diagnóstico persiste após recarregar (com taxa)');
  await page.getByTestId('gerar-orcamento').click(); await page.waitForURL(/\/orcamentos\/[0-9a-f-]{20,}/, { timeout: 15000 }); check(true, 'orçamento gerado e aberto (ligado à O.S.)');
  if (process.env.OS_APROVADA) {
    await page.goto(BASE + '/os/' + process.env.OS_APROVADA); await irEtapa4();
    check(await page.getByTestId('orc-complementar').isVisible() && await page.getByText(/Aprovado/).first().isVisible(), 'orçamento aprovado: complementar disponível e status refletido');
    await page.getByTestId('orc-complementar').click(); await page.waitForURL(/\/orcamentos\/[0-9a-f-]{20,}/, { timeout: 15000 }); check(true, 'orçamento complementar criado na mesma O.S.');
    await novaOs('Tablet quebrado'); await irEtapa4(); await page.getByTestId('diag-defeito').fill('Placa danificada'); await page.getByTestId('diag-cobra').click(); await page.getByTestId('diag-valor').fill('50,00'); await page.getByTestId('diag-salvar').click(); await page.getByText('Diagnóstico salvo.').waitFor();
    await page.getByTestId('sem-reparo').click(); await page.getByTestId('confirmar-sem-reparo').click(); await page.getByText(/Devolução sem reparo registrada/).waitFor({ timeout: 10000 }); check(true, 'devolução sem reparo registrada');
    check(await page.getByTestId('gerar-orcamento').count() === 0, 'sem reparo: não oferece gerar orçamento');
  }
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); await page.screenshot({ path: '/tmp/diag.png' }); process.exitCode = 1; } finally { await browser.close(); }
