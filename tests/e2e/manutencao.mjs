import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
const vis = async (re, t = 12000) => { await page.getByText(re).first().waitFor({ timeout: t }); return true; };
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/manutencao'); await page.getByTestId('prev-novo').click();
  await page.getByTestId('prev-salvar').click(); check(await vis(/Escolha o cliente/), 'valida cliente obrigatório');
  await page.getByTestId('prev-cliente').click(); await page.getByText('E2E João Silva').first().click();
  await page.getByTestId('prev-salvar').click(); check(await vis(/Descreva a manutenção/), 'valida descrição');
  await page.getByTestId('prev-desc').fill('Limpeza do ar E2E'); await page.getByTestId('prev-int').fill('6'); await page.getByTestId('prev-prox-cal').click(); await page.getByRole('button', { name: 'Mês anterior' }).click(); await page.getByRole('button', { name: 'Dia 10' }).click();
  check(/^\d{4}-\d{2}-10$/.test(await page.getByTestId('prev-prox').inputValue()), 'calendário preenche a data escolhida');
  await page.getByTestId('prev-prox').fill('2020-01-10');
  await page.getByTestId('prev-salvar').click(); check(await vis(/Plano salvo/), 'plano criado');
  check(await vis(/ATRASADA · 10\/01\/2020/), 'plano com data vencida aparece como atrasado');
  await page.getByRole('button', { name: 'Registrar visita realizada' }).click();
  check(await vis(/Em dia ·|Próxima/) && await vis(/Última visita:/), 'visita registrada recalcula próxima data');
  await page.getByRole('button', { name: 'Atrasadas' }).click(); check(await vis(/Nenhum plano/), 'filtro Atrasadas vazio após a visita');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
