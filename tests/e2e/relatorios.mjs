// Relatórios CSV, despesas parceladas/recorrentes e nome do técnico no Kanban.
import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
const vis = async (re, t = 12000) => { await page.getByText(re).first().waitFor({ timeout: t }); return true; };
const { readFileSync } = await import('node:fs');
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/relatorios'); await page.getByTestId('rel-os').waitFor({ timeout: 20000 });
  for (const [id, re, desc] of [['rel-os', /^\uFEFFO\.S\.;Cliente;Situação/, 'O.S.'], ['rel-rec', /^\uFEFFData;Cliente;Referente a;Forma;Valor/, 'recebimentos'], ['rel-cli', /^\uFEFFNome;CPF\/CNPJ/, 'clientes']]) {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.getByTestId(id).click()]);
    const csv = readFileSync(await dl.path(), 'utf8'); check(re.test(csv), `CSV de ${desc} baixado (${dl.suggestedFilename()})`);
    if (id === 'rel-os') check(/E2E João Silva/.test(csv) && /;200,?/.test(csv), 'CSV de O.S. traz cliente e total');
  }
  // despesas
  await page.goto(BASE + '/financeiro'); await page.getByRole('button', { name: 'Contas a pagar' }).click().catch(() => {});
  const temPagar = await page.getByRole('button', { name: 'Contas a pagar' }).count();
  if (temPagar) {
    await page.getByRole('button', { name: '+ Nova despesa' }).click();
    await page.getByLabel('Descrição *').fill('Compressor E2E'); await page.getByLabel('Valor (R$) *').fill('100'); await page.getByTestId('desp-categoria').fill('Peças');
    await page.getByRole('button', { name: /Parcelada/ }).click(); await page.getByTestId('desp-qtd').fill('3'); await page.getByRole('button', { name: 'Salvar despesa' }).click();
    check(await vis(/3 despesas criadas/), 'despesa parcelada gera 3 lançamentos');
    check(await vis(/Compressor E2E \(3\/3\)/) && (await page.getByText(/Compressor E2E \(\d\/3\)/).count()) >= 3, 'parcelas (1/3) (2/3) (3/3) listadas');
  } else console.log('(empresa sem contas a pagar ativas — despesas não testadas)');
  // kanban
  await page.goto(BASE + '/os'); await page.getByTestId('quadro').waitFor({ timeout: 20000 });
  check(await vis(/Técnico: (você|Carlos E2E)/), 'card do Kanban mostra o técnico');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
