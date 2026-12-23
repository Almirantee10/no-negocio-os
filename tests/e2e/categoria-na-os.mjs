import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-tipo-negocio').waitFor(); await escolherCliente(page);
  await page.getByTestId('os-tipo-negocio').click(); await page.getByText('Assistência técnica interna').click();
  await page.getByTestId('os-eq-categoria').waitFor(); check(true, 'categoria do equipamento aparece na abertura da O.S.');
  await page.getByTestId('os-eq-categoria').click(); await page.getByText('Celulares', { exact: true }).last().click();
  await page.getByTestId('os-eq-tipo').click();
  check(!(await page.getByText('Receptor GPS', { exact: true }).isVisible().catch(() => false)), 'só tipos da categoria escolhida');
  await page.getByText('Smartphone', { exact: true }).last().click();
  check(await page.getByText('Capinha', { exact: true }).count() === 0, 'acessórios não ficam soltos na tela');
  await page.getByTestId('os-eq-ac-abrir').click(); await page.getByTestId('os-eq-ac-Capinha').click(); check(await page.getByText('Ativado').first().isVisible(), 'círculo verde e Ativado'); await page.getByTestId('os-eq-ac-concluir').click();
  // trocar categoria com dados preenchidos pede confirmação
  await page.getByTestId('os-eq-categoria').click(); await page.getByText('Notebooks', { exact: true }).last().click();
  await page.getByTestId('os-eq-confirma').waitFor(); check(true, 'troca com dados preenchidos pede confirmação');
  await page.getByRole('button', { name: 'Cancelar' }).first().click();
  await page.getByTestId('os-eq-adicionar').click();
  await page.getByTestId('os-eq-extra-cat-0').click(); await page.getByText('Notebooks', { exact: true }).last().click();
  await page.getByTestId('os-eq-extra-tipo-0').click(); await page.getByText('Notebook convencional', { exact: true }).last().click();
  check(true, 'segundo equipamento adicionado na abertura');
  await page.getByLabel('O que o cliente pediu? *').fill('Celular com tela quebrada'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('recebimento-interno').waitFor({ timeout: 10000 });
  await page.getByTestId('rec-item-0').waitFor({ timeout: 15000 }); check(await page.getByText('Estado da tela', { exact: true }).first().isVisible(), 'recebimento já abre com Smartphone e checklist carregado');
  await page.getByTestId('rec-acessorios-abrir').click(); check(await page.getByText('Ativado').first().isVisible(), 'acessório escolhido na abertura veio marcado');
  await page.getByTestId('rec-ac-concluir').click(); await page.getByTestId('rec-salvar').click(); await page.getByTestId('protocolo').waitFor({ timeout: 20000 });
  await page.getByTestId('equipamentos-adicionais').waitFor(); await page.getByText(/Equipamento 2 · Notebook convencional/).waitFor({ timeout: 15000 }); check(true, 'segundo equipamento aparece na mesma O.S.');
  await page.getByTestId('eq-extra-adicionar').click();
  await page.getByTestId('eq-extra-cat-2').click(); await page.getByText('Televisores', { exact: true }).last().click();
  await page.getByTestId('eq-extra-tipo-2').click(); await page.getByText('Smart TV', { exact: true }).last().click();
  await page.getByTestId('eq-extra-salvar-2').click();
  await page.getByTestId('eq-extra-adicionar').waitFor({ timeout: 15000 });
  await page.reload(); await page.getByTestId('equipamentos-adicionais').waitFor({ timeout: 20000 }); await page.getByText(/Equipamento 3 · Smart TV/).waitFor({ timeout: 15000 }); check(true, 'terceiro equipamento salvo e persistido');
} catch (e) { console.log('ERRO', e.message.split('\n').slice(0,3).join(' | ')); process.exitCode = 1; } finally { await browser.close(); }
