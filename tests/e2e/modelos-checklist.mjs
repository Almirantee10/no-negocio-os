// Modelos de checklist: entrada x qualidade são independentes. Com OS_ID (O.S. interna concluída, sem recebimento => tipo "Outro") confere o uso na O.S.
import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
const itens = async () => (await page.getByTestId('modelo-itens').inputValue()).split('\n').filter(Boolean);
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/cadastros/checklists'); await page.getByTestId('modelo-itens').waitFor({ timeout: 20000 });
  const ent = await itens(); check(ent.includes('Tela') && ent.includes('Bateria'), 'recebimento mostra o modelo padrão de entrada (Celular)');
  await page.getByTestId('fin-qualidade').click(); await page.waitForTimeout(500);
  const q0 = await itens(); check(q0.includes('Liga e inicia o sistema'), 'testes de qualidade mostram o padrão de saída'); check(!q0.includes('Tela'), 'padrões de entrada e de saída são separados');
  await page.getByText('Outro', { exact: true }).click(); await page.waitForTimeout(400);
  await page.getByTestId('modelo-itens').fill('Teste A da bancada\nTeste B da bancada'); await page.getByTestId('modelo-salvar').click(); await page.getByText(/Modelo salvo/).waitFor({ timeout: 10000 }); check(true, 'modelo de qualidade salvo');
  await page.reload(); await page.getByTestId('modelo-itens').waitFor({ timeout: 20000 }); await page.getByTestId('fin-qualidade').click(); await page.getByText('Outro', { exact: true }).click(); await page.waitForTimeout(500);
  check((await itens()).join() === 'Teste A da bancada,Teste B da bancada', 'modelo de qualidade persiste');
  await page.getByTestId('fin-entrada').click(); await page.getByText('Outro', { exact: true }).click(); await page.waitForTimeout(500);
  check(!(await itens()).includes('Teste A da bancada'), 'o modelo de entrada do mesmo tipo não foi alterado');
  if (process.env.OS_ID) {
    await page.goto(BASE + '/os/' + process.env.OS_ID); await page.getByTestId('qualidade').waitFor({ timeout: 20000 });
    check(await page.locator('[data-testid^="q-item-"]').count() === 2, 'a O.S. nova usa o modelo de qualidade da empresa (2 testes)');
    check(await page.getByText('Teste A da bancada').isVisible(), 'nomes dos testes vêm do modelo');
    // restaurar o padrão
    await page.goto(BASE + '/cadastros/checklists'); await page.getByTestId('fin-qualidade').click(); await page.getByText('Outro', { exact: true }).click(); await page.getByText('Restaurar modelo padrão').click(); await page.getByText('Modelo padrão restaurado.').waitFor({ timeout: 10000 }); check(true, 'restaurar volta ao padrão');
  }
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
