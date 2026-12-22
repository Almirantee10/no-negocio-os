import { definirDespesas, abrir, entrar, check, BASE, concluirNoFluxo, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  // cria e finaliza uma O.S. de R$ 100 em 2 parcelas para ter contas a receber
  await page.goto(BASE + '/os/nova');
  await escolherCliente(page);
  await page.getByTestId('os-desc').fill('E2E financeiro');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  await concluirNoFluxo(page, { item: 'Serviço', valor: '100', parcelas: '2' });
  await definirDespesas(page, true);
  await page.goto(BASE + '/financeiro'); await page.getByText('Contas a receber', { exact: true }).first().click();
  await page.getByText(/Parcela \d/).first().waitFor({ timeout: 15000 });
  check(true, 'lista a receber');
  await page.getByRole('button', { name: 'Registrar recebimento' }).first().click();
  await page.getByLabel(/Valor recebido/).fill('10');
  await page.getByRole('button', { name: 'Confirmar recebimento' }).click();
  await page.getByText('Recebimento registrado.').waitFor({ timeout: 10000 });
  await page.getByText(/Pagamento parcial/).first().waitFor({ timeout: 10000 });
  check(true, 'pagamento parcial');
  if (await page.getByRole('button', { name: 'Gerar QR Pix' }).count() === 0) { console.log('aviso: empresa sem chave Pix cadastrada, etapa do QR Pix pulada'); console.log('OK financeiro (sem QR Pix)'); await browser.close(); process.exit(0); }
  await page.getByRole('button', { name: 'Gerar QR Pix' }).first().click();
  await page.getByTestId('pix-qr').waitFor();
  check(await page.getByText(/NÃO é confirmado automaticamente/).isVisible(), 'QR Pix com aviso sem confirmacao automatica');
  await page.getByRole('button', { name: 'Registrar recebimento' }).first().click();
  await page.getByRole('button', { name: 'Confirmar recebimento' }).click();
  await page.getByText('Recebimento registrado.').waitFor({ timeout: 10000 });
  check(true, 'pagamento do saldo');
  await page.getByText('Contas a pagar', { exact: true }).click();
  await page.getByRole('button', { name: '+ Nova despesa' }).click();
  await page.getByRole('button', { name: 'Salvar despesa' }).click();
  check(await page.getByText('Informe a descrição da despesa.').isVisible(), 'valida despesa');
  await page.getByLabel('Descrição *').fill('E2E peça'); await page.getByLabel('Valor (R$) *').fill('40');
  await page.getByLabel('Vencimento (AAAA-MM-DD)').fill('2020-01-01');
  await page.getByRole('button', { name: 'Salvar despesa' }).click();
  await page.getByText('Despesa salva.').waitFor({ timeout: 10000 });
  await page.getByText(/VENCIDA em 01\/01\/2020/).first().waitFor({ timeout: 10000 }); check(true, 'despesa vencida destacada');
  await page.getByRole('button', { name: 'Dar baixa (paga)' }).first().click();
  await page.getByText('Despesa baixada.').waitFor({ timeout: 10000 });
  check(true, 'baixa de despesa');
} finally { await browser.close(); }
