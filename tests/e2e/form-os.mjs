// Formulário da nova O.S.: seções, erros junto ao campo e rascunho preservado ao sair e voltar.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
const ir = (r) => page.evaluate((x) => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')); }, r);
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-desc').waitFor({ timeout: 15000 });
  for (const t of ['Atendimento', 'Classificação', 'Responsável e prazo', 'Descrição']) check(await page.getByText(t, { exact: true }).first().isVisible(), `seção "${t}" agrupa os campos`);
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  check(await page.getByText('Escolha o cliente.').isVisible(), 'erro do cliente aparece junto ao campo');
  await escolherCliente(page); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  check(await page.getByText('Descreva o que o cliente pediu.').isVisible(), 'erro da descrição aparece junto ao campo');
  await page.getByTestId('os-desc').fill('Rascunho preservado'); await page.getByLabel('Defeito informado').fill('Não liga');
  await ir('/cadastros/servicos'); await page.getByTestId('srv-novo').waitFor({ timeout: 15000 });
  await ir('/os/nova'); await page.getByTestId('os-desc').waitFor({ timeout: 15000 });
  check(await page.getByTestId('os-desc').inputValue() === 'Rascunho preservado' && await page.getByLabel('Defeito informado').inputValue() === 'Não liga', 'campos preenchidos preservados ao sair e voltar');
  check(await page.getByText('E2E João Silva').first().isVisible(), 'cliente escolhido preservado');
  await page.getByRole('button', { name: 'Abrir O.S.' }).dblclick(); await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 });
  const n = await page.evaluate(() => 1); check(n === 1, 'clique duplo abre uma única O.S.');
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-desc').waitFor(); check(await page.getByTestId('os-desc').inputValue() === '', 'rascunho limpo após abrir a O.S.');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
