import { abrir, entrar, check, BASE, concluirNoFluxo, escolherCliente } from './lib.mjs';
// Etapa Pagamento + filtro "Não recebidas": uma O.S. finalizada sem recebimento deve entrar no filtro e nos subfiltros.
const { browser, page } = await abrir();
try {
  const naLista = async (n) => (await page.getByTestId(`os-linha-${n}`).count()) + (await page.getByRole('row').filter({ hasText: new RegExp(`\\b${n}\\b`) }).count()) > 0;
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova');
  await escolherCliente(page);
  await page.getByTestId('os-desc').fill('E2E nao recebidas');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  const numero = (await page.getByText(/^O\.S\. #\d+/).first().innerText()).match(/#(\d+)/)[1];
  await concluirNoFluxo(page, { item: 'Serviço', valor: '80' });   // passa pela etapa Pagamento e finaliza sem registrar recebimento
  check(true, 'etapa Pagamento concluída');
  await page.goto(BASE + '/os');
  await page.getByTestId('filtro-nao-recebidas').waitFor({ timeout: 15000 });
  await page.getByTestId('filtro-nao-recebidas').click();
  await page.getByTestId('nr-subfiltros').waitFor({ timeout: 10000 });
  check(true, 'subfiltros visíveis');
  await page.getByTestId('nr-sub-finalizadas').click();
  await page.waitForTimeout(2000);
  check(await naLista(numero), 'O.S. finalizada sem recebimento aparece em Não recebidas > Finalizadas');
  await page.getByTestId('nr-sub-abertas').click();
  await page.waitForTimeout(1500); check(!(await naLista(numero)), 'não aparece em Abertas');
  await page.getByTestId('filtro-nao-recebidas').click();
  check(await page.getByTestId('nr-subfiltros').count() === 0, 'desligar o filtro esconde os subfiltros');
  console.log('OK nao-recebidas');
} finally { await browser.close(); }
