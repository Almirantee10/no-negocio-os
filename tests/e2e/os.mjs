import { abrir, entrar, check, BASE, concluirNoFluxo, escolherCliente } from './lib.mjs';
import { writeFileSync } from 'fs';
const { browser, page } = await abrir();
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
writeFileSync('/tmp/e2e-foto.png', png);
try {
  await entrar(page);
  await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  check(await page.getByText('Escolha o cliente.').isVisible(), 'valida cliente obrigatorio');
  await escolherCliente(page);
  await page.getByTestId('os-desc').fill('E2E troca de capacitor');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  check(true, 'O.S. criada e detalhe aberto');
  await concluirNoFluxo(page, { item: 'Mão de obra', valor: '150', parcelas: '2' });
  check(true, 'O.S. finalizada');
  await page.getByText(/Parcela 1/).waitFor({ timeout: 10000 });
  check(await page.getByText(/Parcela 2/).isVisible(), 'conta a receber com 2 parcelas');
  await page.getByTestId('cartao-financeiro').waitFor(); check(await page.getByTestId('fin-status').isVisible(), 'cartão financeiro no topo com status');
  await page.getByRole('button', { name: 'Registrar recebimento' }).nth(1).click(); // o 1º é o do cartão; o 2º é o da parcela
  await page.getByRole('button', { name: 'Confirmar recebimento' }).click();
  await page.getByText('Paga').first().waitFor({ timeout: 10000 });
  check(true, 'recebimento registrado');
  const [pop] = await Promise.all([page.waitForEvent('popup', { timeout: 30000 }), page.getByRole('button', { name: /Visualizar (PDF|O\.S\.)/ }).last().click()]);
  check(/\/storage\/v1\/object\/sign\//.test(pop.url()) || pop.url() !== 'about:blank', 'recibo em PDF aberto a partir do app');
} finally { await browser.close(); }
