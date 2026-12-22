// Tabelas no computador em Produtos, Fornecedores, Garantias e Manutenção (celular continua com cartões). Exige dados de teste (ver SQL do round).
import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await page.setViewportSize({ width: 1366, height: 800 });
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/produtos'); await page.getByTestId('tabela-produtos').waitFor({ timeout: 20000 }); check(true, 'produtos em tabela no computador');
  check(await page.getByText('Capacitor 35uF').isVisible() && await page.getByText('R$ 25,00').first().isVisible(), 'mostra descrição e preço de venda');
  await page.getByTestId('col-venda').click(); const primeira = await page.locator('[data-testid^="linha-"]').first().innerText(); check(primeira.includes('Capacitor'), 'ordenar por venda (crescente) põe o mais barato primeiro');
  await page.getByTestId('col-venda').click(); check((await page.locator('[data-testid^="linha-"]').first().innerText()).includes('Limpeza de split'), 'clicar de novo inverte a ordem');
  await page.locator('[data-testid^="linha-"]').first().click(); await page.getByText('Salvar item').waitFor({ timeout: 8000 }); check(true, 'clicar na linha abre a edição do item');
  await page.goto(BASE + '/cadastros/fornecedores'); await page.getByTestId('tabela-fornecedores').waitFor({ timeout: 20000 }); check(true, 'fornecedores em tabela');
  await page.locator('[data-testid^="linha-"]').first().click(); await page.getByRole('button', { name: 'Desativar' }).waitFor({ timeout: 8000 }); check(true, 'painel lateral do fornecedor com ações');
  await page.goto(BASE + '/garantias'); await page.getByTestId('tabela-garantias').waitFor({ timeout: 20000 }); check(await page.getByText('#900').isVisible(), 'garantias em tabela com a O.S.');
  await page.locator('[data-testid^="linha-"]').first().click(); await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 10000 }); check(true, 'linha da garantia abre a O.S.');
  await page.goto(BASE + '/manutencao'); await page.getByTestId('tabela-manutencao').waitFor({ timeout: 20000 }); check(true, 'manutenção preventiva em tabela');
  await page.locator('[data-testid^="linha-"]').first().click(); await page.getByRole('button', { name: 'Registrar visita realizada' }).waitFor({ timeout: 8000 }); check(true, 'painel lateral do plano com ações');
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto(BASE + '/produtos'); await page.getByText('Capacitor 35uF').waitFor({ timeout: 20000 }); check(await page.getByTestId('tabela-produtos').count() === 0, 'celular continua com cartões');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
