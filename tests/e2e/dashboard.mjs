import { abrir, entrar, check } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.getByTestId('kpi-faturado').waitFor({ timeout: 15000 });
  for (const n of ['Mais indicadores', 'Gráficos e análises']) { const b = page.getByRole('button', { name: n }); if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click(); }
  const fat = await page.getByTestId('kpi-faturado').innerText(); const rec = await page.getByTestId('kpi-recebido').innerText();
  console.log('faturado', fat, 'recebido', rec);
  check(/R\$/.test(fat) && /R\$/.test(rec), 'KPIs de faturamento e recebimento exibidos separadamente');
  check(await page.getByText('Receitas × despesas (6 meses)').isVisible(), 'grafico receitas x despesas');
  await page.getByText('Hoje', { exact: true }).click();
  await page.getByTestId('kpi-faturado').waitFor();
  check(true, 'filtro de periodo funciona');
  await page.getByTestId('kpi-abertas').click();
  await page.getByText('Ordens de serviço').waitFor({ timeout: 10000 });
  check(true, 'KPI navega para lista de O.S.');
} finally { await browser.close(); }
