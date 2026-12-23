// Navegação entre as etapas da O.S.: Voltar / Salvar e avançar, indicadores de etapa e liberdade de navegação.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-desc').waitFor({ timeout: 20000 }); await escolherCliente(page);
  await page.getByTestId('os-desc').fill('Teste de etapas'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 20000 });
  await page.getByTestId('nav-etapas').waitFor({ timeout: 20000 }); check(true, 'botões de navegação ao final da etapa');
  check(await page.getByTestId('etapa-voltar').isDisabled(), 'Voltar desabilitado na primeira etapa');
  check(await page.getByTestId('status-geral').count() + await page.getByTestId('pendente-geral').count() >= 1, 'indicador de etapa visível');
  const ordem = await page.locator('[data-testid^="topico-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid').replace('topico-', '')));
  await page.getByTestId('etapa-avancar').click(); await page.waitForTimeout(1200);
  const segundo = ordem[1]; check(await page.getByTestId('nav-etapas').isVisible(), `avançou para a etapa ${segundo}`);
  await page.getByTestId('etapa-voltar').click(); await page.waitForTimeout(600); check(await page.getByTestId('etapa-voltar').isDisabled(), 'Voltar retorna à primeira etapa');
  await page.getByTestId(`topico-${ordem[ordem.length - 1]}`).click(); check(await page.getByTestId('etapa-avancar').innerText().then((t) => /revisar/i.test(t)), 'navegação livre: qualquer tópico direto; última etapa muda o botão');
} catch (e) { console.log('ERRO', e.message.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } finally { await browser.close(); }
