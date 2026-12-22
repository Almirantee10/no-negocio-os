// Financeiro > Análises (rentabilidade, fluxo, projeção, CSV) e Minha equipe (filtros, limite de desconto, custo/hora, histórico).
import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
const vis = async (re, t = 12000) => { await page.getByText(re).first().waitFor({ timeout: t }); return true; };
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/financeiro'); await page.getByRole('button', { name: 'Análises' }).waitFor({ timeout: 20000 }); await page.getByRole('button', { name: 'Análises' }).click();
  check(await vis(/O\.S\. concluídas/), 'rentabilidade mostra resumo');
  check(await page.getByTestId('rent-resumo').isVisible(), 'cartão de resumo de rentabilidade');
  check(await vis(/^O\.S\. #\d+ ·/) && (await page.getByText(/^O\.S\. #\d+ ·/).count()) >= 1, 'lista O.S. concluídas com margem');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.getByTestId('exportar-csv').click()]);
  const { readFileSync } = await import('node:fs'); const csv = readFileSync(await dl.path(), 'utf8');
  check(/^\uFEFFO\.S\.;Cliente;Técnico/.test(csv) && csv.split('\r\n').length >= 3, 'CSV de rentabilidade baixado (' + dl.suggestedFilename() + ')');
  await page.getByRole('button', { name: 'Fluxo de caixa' }).click();
  check(await vis(/Sem conta informada|Saldo atual/), 'fluxo de caixa por conta');
  check(await vis(/Projeção por vencimento/) && await vis(/Próximos 7 dias/), 'projeção por vencimento');

  await page.goto(BASE + '/equipe'); await page.getByTestId('limite-valor').waitFor({ timeout: 20000 });
  await page.getByTestId('limite-valor').fill('abc'); await page.getByTestId('limite-salvar').click(); check(await vis(/valor válido/), 'limite inválido recusado');
  await page.getByTestId('limite-valor').fill('50'); await page.getByTestId('limite-salvar').click(); check(await vis(/Limite salvo/), 'limite de desconto salvo');
  await page.getByTestId('filtro-tecnico').waitFor(); await page.getByTestId('filtro-cliente').waitFor(); await page.getByTestId('filtro-tipo').waitFor(); check(true, 'filtros de técnico, cliente e tipo na produtividade');
  check(await vis(/Histórico de atividades/), 'histórico de atividades'); check(await vis(/Carlos E2E: (Criou|Finalizou|Registrou)/), 'atividades listadas');
  await page.getByRole('button', { name: /Editar/ }).first().click(); await page.getByTestId('edit-custo-hora').waitFor();
  await page.getByTestId('edit-custo-hora').fill('40'); await page.getByTestId('edit-comissao').fill('10'); await page.getByTestId('edit-salvar').click(); check(await vis(/Dados salvos/), 'custo/hora e comissão salvos');
  await page.goto(BASE + '/financeiro'); await page.getByRole('button', { name: 'Análises' }).click(); await vis(/O\.S\. concluídas/);
  check(await vis(/Comissão R\$\s20,00/), 'comissão (10% de R$ 200) entra no custo da O.S.');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
