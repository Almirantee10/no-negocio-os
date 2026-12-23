import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor();
  await page.goto(BASE + '/cadastros/equipamentos'); await page.getByTestId('cad-nome').waitFor({ timeout: 20000 });
  await page.getByTestId('cad-nome').fill('Monitor de plantio'); await page.getByTestId('cad-add').click();
  check(await page.getByTestId('cad-item-Monitor de plantio').isVisible({ timeout: 8000 }).catch(() => false), 'tipo de equipamento cadastrado');
  await page.getByTestId('cad-nome').fill('monitor de plantio'); await page.getByTestId('cad-add').click();
  check(await page.getByText('Já existe um cadastro com esse nome.').isVisible({ timeout: 8000 }).catch(() => false), 'duplicado bloqueado');
  await page.getByTestId('cad-nome').fill('Sensor'); await page.getByTestId('cad-add').click(); await page.getByTestId('cad-item-Sensor').waitFor();
  await page.getByTestId('cad-descer-Monitor de plantio').click(); await page.waitForTimeout(1500);
  const ord = await page.locator('[data-testid^="cad-item-"]').evaluateAll((e) => e.map((x) => x.getAttribute('data-testid')));
  check(ord[0] === 'cad-item-Sensor', 'ordem alterada (' + ord.join(',') + ')');
  await page.getByTestId('cad-desativar-Sensor').click(); await page.waitForTimeout(1200);
  await page.getByTestId('cad-f-inativos').click();
  check(await page.getByTestId('cad-item-Sensor').isVisible().catch(() => false) && !(await page.getByTestId('cad-item-Monitor de plantio').isVisible().catch(() => false)), 'filtro de inativos');
  await page.getByTestId('cad-f-todos').click(); await page.getByTestId('cad-busca').fill('monit');
  check(!(await page.getByTestId('cad-item-Sensor').isVisible().catch(() => false)), 'pesquisa filtra');
  await page.getByTestId('cad-busca').fill(''); await page.getByTestId('cad-excluir-Sensor').click();
  await page.getByTestId('cad-item-Sensor').waitFor({ state: 'detached', timeout: 8000 }); check(true, 'exclusão de tipo nunca usado');
  await page.goto(BASE + '/cadastros/acessorios'); await page.getByTestId('cad-nome').waitFor({ timeout: 20000 });
  await page.getByTestId('cad-nome').fill('Antena GPS'); await page.getByRole('button', { name: 'Monitor de plantio' }).click(); await page.getByTestId('cad-add').click();
  check(await page.getByText('Tipos: Monitor de plantio').isVisible({ timeout: 8000 }).catch(() => false), 'acessório vinculado ao tipo');
  await page.getByTestId('cad-sugestoes').click(); await page.getByText('Sugestões adicionadas').waitFor({ timeout: 8000 }); check(true, 'sugestões adicionadas');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
