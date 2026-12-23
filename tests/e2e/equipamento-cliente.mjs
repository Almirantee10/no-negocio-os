import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-desc').waitFor();
  check(await page.getByTestId('sel-equip').count() === 0, 'sem cliente não mostra equipamento do cliente');
  await escolherCliente(page);
  await page.getByTestId('sel-equip').waitFor(); check(await page.getByTestId('eq-mais').isVisible(), 'cliente selecionado: campo Equipamento do cliente com botão +');
  check(await page.getByText('Categoria do serviço').count() === 0 && await page.getByTestId('sel-categoria').count() === 0, 'categoria de serviço não existe mais na O.S.');
  if (await page.getByTestId('os-tipo-negocio').count()) { await page.getByTestId('os-tipo-negocio').click(); await page.getByText('Assistência técnica interna').click(); }
  await page.getByTestId('os-eq-categoria').click(); await page.getByText('Eletrodomésticos', { exact: true }).last().click();
  // equipamento existente
  await page.getByTestId('sel-equip').click(); await page.getByText('Split 12000 BTU', { exact: true }).last().click();
  await page.getByTestId('equip-resumo').waitFor(); check(await page.getByText(/Ar-condicionado/).first().isVisible(), 'equipamento existente preenche tipo, marca e modelo');
  check(await page.getByTestId('os-eq-tipo').count() === 0, 'sem pedir de novo o tipo de equipamento');
  await page.getByTestId('equip-historico').click(); await page.getByText(/Nenhum atendimento anterior/).waitFor({ timeout: 10000 }); check(true, 'histórico de atendimentos do equipamento');
  // novo equipamento pelo +
  await page.getByTestId('os-desc').fill('Celular novo do cliente');
  await page.getByTestId('eq-mais').click(); await page.getByTestId('modal-equipamento').waitFor();
  check(await page.getByTestId('neq-categoria').innerText().then((t) => /Eletrodomésticos/.test(t)), 'categoria da O.S. já vem preenchida no cadastro do equipamento');
  await page.getByTestId('neq-tipo').click(); check(!(await page.getByText('Smartphone', { exact: true }).isVisible().catch(() => false)) && await page.getByText('Televisor', { exact: true }).last().isVisible(), 'só tipos da categoria no cadastro do equipamento'); await page.getByText('Televisor', { exact: true }).last().click();
  await page.getByTestId('neq-serie').fill('IMEI123456'); await page.getByTestId('neq-salvar').click();
  await page.getByTestId('modal-equipamento').waitFor({ state: 'hidden', timeout: 15000 });
  await page.getByText(/Série IMEI123456/).waitFor({ timeout: 15000 }); check(await page.getByTestId('os-desc').inputValue() === 'Celular novo do cliente', 'equipamento criado e vinculado sem perder o que já foi preenchido');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('recebimento-interno').waitFor({ timeout: 10000 });
  await page.getByTestId('rec-item-0').waitFor({ timeout: 15000 }); check(await page.getByText('Estado da tela', { exact: true }).first().isVisible(), 'recebimento abre com o checklist do equipamento escolhido');
} catch (e) { console.log('ERRO', e.message.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } finally { await browser.close(); }
