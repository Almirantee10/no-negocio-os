import { abrir, entrar, check, BASE, concluirNoFluxo, escolherCliente, expandirOs } from './lib.mjs';
const { browser, page } = await abrir();
const esperar = async (fn, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await page.waitForTimeout(250); } return false; };
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  // conta bancária
  await page.goto(BASE + '/financeiro'); await page.getByText('Contas bancárias', { exact: true }).first().click();
  await page.getByTestId('conta-salvar').click();
  await page.getByText('Informe o nome da conta.').first().waitFor({ timeout: 10000 }); check(true, 'valida conta sem nome');
  await page.getByTestId('conta-nome').fill('Conta Pix E2E'); await page.getByTestId('conta-saldo').fill('1000');
  await page.getByTestId('conta-salvar').click();
  await page.getByText('Conta salva.').waitFor({ timeout: 10000 });
  await page.getByTestId('conta-nome').fill('Conta Pix E2E'); await page.getByTestId('conta-salvar').click();
  await page.getByText('Já existe uma conta com este nome.').waitFor({ timeout: 10000 }); check(true, 'conta duplicada bloqueada');

  // O.S. de R$ 200 em 1 parcela
  await page.goto(BASE + '/os/nova'); await escolherCliente(page);
  await page.getByTestId('os-desc').fill('E2E recebimento completo');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  await concluirNoFluxo(page, { item: 'Serviço', valor: '200', parcelas: '1' });
  await expandirOs(page);
  await page.getByText(/Situação financeira: A receber/).waitFor({ timeout: 15000 }); check(true, 'status financeiro A receber na O.S. (operacional concluída)');

  await page.getByRole('button', { name: 'Registrar recebimento' }).nth(1).click(); // o 1º é o do cartão financeiro; o 2º é o da parcela
  // validações
  await page.getByLabel(/Valor recebido/).fill('500'); await page.getByTestId('pag-confirmar').click();
  await page.getByText(/passa do saldo/).first().waitFor({ timeout: 10000 }); check(true, 'bloqueia valor acima do saldo');
  await page.getByLabel(/Valor recebido/).fill('50'); await page.getByTestId('pag-juros').fill('80'); await page.getByTestId('pag-confirmar').click();
  await page.getByText(/juros não podem ser maiores/).first().waitFor({ timeout: 10000 }); check(true, 'bloqueia juros maiores que o valor');
  await page.getByTestId('pag-juros').fill(''); await page.getByTestId('pag-data').fill('2099-01-01'); await page.getByTestId('pag-confirmar').click();
  await page.getByText(/não pode ser no futuro/).waitFor({ timeout: 10000 }); check(true, 'bloqueia data futura');
  // recebimento parcial com desconto + juros + conta: 100 recebidos, 10 juros, 20 desconto -> abate 110
  const hoje = new Date(); const iso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  await page.getByTestId('pag-data').fill(iso); await page.getByLabel(/Valor recebido/).fill('100'); await page.getByTestId('pag-juros').fill('10'); await page.getByTestId('pag-desconto').fill('20');
  await page.getByTestId('pag-obs').fill('Pagou metade no Pix');
  await page.getByTestId('pag-conta').click(); await page.getByText('Conta Pix E2E').last().click();
  await page.getByTestId('pag-confirmar').click();
  await page.getByText('Recebimento registrado.').waitFor({ timeout: 10000 });
  await page.getByText(/desconto R\$\s?20,00/).first().waitFor({ timeout: 10000 }); check(true, 'histórico mostra desconto');
  check(await page.getByText(/juros\/multa R\$\s?10,00/).first().isVisible(), 'histórico mostra juros');
  await expandirOs(page);
  await page.getByText(/Situação financeira: Parcialmente recebido/).waitFor({ timeout: 10000 }); check(true, 'status Parcialmente recebido');
  check(await page.getByText(/A receber R\$\s?90,00/).first().isVisible(), 'saldo a receber = 200 - (100-10+20) = 90');

  // alterar vencimento exige motivo
  await page.getByRole('button', { name: 'Alterar vencimento' }).first().click();
  await page.getByTestId('venc-novo').fill('2099-12-31'); await page.getByTestId('venc-salvar').click();
  await page.getByText(/Informe o motivo/).first().waitFor({ timeout: 10000 }); check(true, 'vencimento exige motivo');
  await page.getByTestId('venc-motivo').fill('Cliente pediu mais prazo'); await page.getByTestId('venc-salvar').click();
  await page.getByText('Vencimento alterado.').waitFor({ timeout: 10000 }); await page.getByText(/vence 31\/12\/2099/).waitFor({ timeout: 10000 }); check(true, 'vencimento alterado');

  // parcelar saldo (90) em 3
  await page.getByRole('button', { name: 'Parcelar saldo' }).first().click();
  await page.getByTestId('parc-n').fill('1'); await page.getByTestId('parc-confirmar').click();
  await page.getByText('Informe de 2 a 24 parcelas.').first().waitFor({ timeout: 10000 }); check(true, 'valida nº de parcelas');
  await page.getByTestId('parc-n').fill('3'); await page.getByTestId('parc-confirmar').click();
  await page.getByText('Saldo parcelado.').waitFor({ timeout: 10000 });
  check(await esperar(async () => (await page.getByText(/^Parcela \d+ · R\$\s?30,00/).count()) === 3), 'saldo dividido em 3 parcelas de 30');
  check(await page.getByText(/A receber R\$\s?90,00/).first().isVisible(), 'total a receber preservado após parcelar');

  // estorno exige motivo e preserva histórico
  await page.getByRole('button', { name: 'Estornar recebimento' }).first().click();
  await page.getByTestId('estorno-confirmar').click();
  await page.getByText(/Informe o motivo do estorno/).first().waitFor({ timeout: 10000 }); check(true, 'estorno exige motivo');
  await page.getByTestId('estorno-motivo').fill('Lançado no valor errado'); await page.getByTestId('estorno-confirmar').click();
  await page.getByText('Estorno registrado.').waitFor({ timeout: 10000 });
  await page.getByText(/Estorno de R\$\s?100,00 — Lançado no valor errado/).waitFor({ timeout: 10000 }); check(true, 'estorno aparece no histórico');
  check(await esperar(async () => await page.getByText(/A receber R\$\s?200,00/).first().isVisible().catch(() => false)), 'após estorno, volta a receber 200 (parcela quitada reabre)');
  await expandirOs(page);
  check(await page.getByText(/Situação financeira: (A receber|Estornado)/).first().isVisible(), 'status financeiro após estorno');

  // conta bancária mostra recebimento líquido 0 após estorno
  await page.goto(BASE + '/financeiro'); await page.getByText('Contas bancárias', { exact: true }).first().click();
  await page.getByText(/Saldo registrado no app: R\$\s?1\.000,00/).waitFor({ timeout: 10000 }); check(true, 'saldo da conta volta ao inicial após estorno');
  console.log('RECEBIMENTO OK');
} catch (e) { console.log('ERRO', e.message); process.exitCode = 1; await page.screenshot({ path: '/tmp/recebimento-erro.png' }); } finally { await browser.close(); }
