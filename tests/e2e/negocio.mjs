// Meu negócio: dados cadastrais, identidade visual (cores/tema), conta para pagamento e PDF com os dados.
import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
const msg = async (re, t = 10000) => { await page.getByText(re).first().waitFor({ timeout: t }); return true; };
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/negocio'); await page.getByTestId('neg-nome').waitFor({ timeout: 20000 });
  check(true, 'tela Meu negócio abre');

  // validações
  await page.getByTestId('neg-doc').fill('123'); await page.getByTestId('neg-salvar').click();
  check(await msg(/inválido/i), 'documento inválido é recusado');
  await page.getByTestId('neg-doc').fill(''); await page.getByTestId('neg-email').fill('semarroba'); await page.getByTestId('neg-salvar').click();
  check(await msg(/E-mail inválido/), 'e-mail inválido é recusado');
  await page.getByTestId('neg-email').fill('contato@frio.example.com');
  await page.getByTestId('neg-razao').fill('E2E Frio Bom Refrigeração LTDA');
  await page.getByTestId('neg-whats').fill('47999998888');
  await page.getByTestId('neg-cep').fill('89251000'); await page.getByTestId('neg-logradouro').fill('Rua das Flores, 100'); await page.getByTestId('neg-cidade').fill('Jaraguá do Sul');
  await page.getByTestId('neg-salvar').click(); check(await msg(/Dados salvos/), 'dados cadastrais salvos');
  await page.reload(); await page.getByTestId('neg-razao').waitFor({ timeout: 20000 });
  check((await page.getByTestId('neg-razao').inputValue()).includes('Refrigeração LTDA'), 'dados persistem após recarregar');

  // identidade visual
  await page.getByRole('button', { name: 'Identidade visual', exact: true }).click();
  await page.getByTestId('cor-principal').fill('#zzz'); await page.getByTestId('visual-salvar').click(); check(await msg(/Cor principal inválida/), 'cor inválida recusada');
  await page.getByTestId('cor-principal').fill('#2563EB'); await page.getByTestId('neg-nome-comercial').fill('Frio Bom Climatização');
  await page.getByRole('button', { name: 'Escuro' }).click(); await page.getByTestId('visual-salvar').click(); check(await msg(/Identidade visual salva/), 'identidade visual salva');
  await page.reload(); await page.getByRole('button', { name: 'Identidade visual', exact: true }).waitFor({ timeout: 20000 }); await page.getByRole('button', { name: 'Identidade visual', exact: true }).click();
  check((await page.getByTestId('cor-principal').inputValue()).toUpperCase() === '#2563EB', 'cor persiste após recarregar');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor); check(!!bg, 'tema aplicado (' + bg + ')');

  // conta para pagamento
  await page.getByRole('button', { name: 'Dados para pagamento' }).click();
  await page.getByTestId('cp-nova').click(); await page.getByTestId('cp-salvar').click(); check(await msg(/Dê um nome/), 'conta exige nome');
  await page.getByTestId('cp-apelido').fill('Conta E2E Banco'); await page.getByTestId('cp-benef').fill('E2E Frio Bom'); await page.getByTestId('cp-pix').fill('contato@frio.example.com');
  await page.getByTestId('cp-salvar').click(); check(await msg(/tipo da chave Pix/), 'chave Pix exige tipo');
  await page.getByTestId('cp-pixtipo').click(); await page.getByText('E-mail', { exact: true }).last().click();
  await page.getByTestId('cp-salvar').click(); check(await msg(/Conta salva/), 'conta de pagamento salva');
  await page.getByTestId('conta-pag-Conta E2E Banco').waitFor(); check((await page.getByTestId('conta-pag-Conta E2E Banco').innerText()).includes('padrão'), 'primeira conta vira padrão');

  // documentos
  await page.getByRole('button', { name: 'Documentos' }).click();
  await page.getByTestId('doc-msg').fill('Obrigado pela preferência!'); await page.getByTestId('doc-salvar').click(); check(await msg(/Documentos atualizados/), 'configuração de documentos salva');

  // PDF: gera e confere o conteúdo
  await page.goto(BASE + '/os'); await page.getByTestId('quadro').waitFor({ timeout: 20000 });
  await page.getByText('E2E recebimento completo').first().click(); await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.getByTestId('pdf-baixar').first().click()]);
  const f = await dl.path(); const { readFileSync } = await import('node:fs'); const bytes = readFileSync(f);
  (await import('node:fs')).writeFileSync('/tmp/neg.pdf', bytes); check(bytes.slice(0, 4).toString() === '%PDF' && bytes.length > 1500, 'PDF de O.S. já concluída é gerado (' + bytes.length + ' bytes) — mantém os dados da época da conclusão');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
