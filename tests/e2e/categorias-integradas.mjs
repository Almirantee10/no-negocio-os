// Categorias principais: ativar/desativar, seleção automática, filtros em cascata e vínculos por equipamento.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
const painel = async (testId) => { await page.getByTestId(testId).click(); await page.getByTestId('seletor-painel').waitFor(); await page.waitForTimeout(700); const t = await page.getByTestId('seletor-painel').innerText(); await page.getByLabel('Fechar painel').click(); await page.getByTestId('seletor-painel').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {}); return t; };
const escolher = async (testId, nome) => { await page.getByTestId(testId).click(); await page.getByTestId('seletor-painel').waitFor(); await page.getByTestId('seletor-painel').getByLabel('Pesquisar').fill(nome); await page.getByTestId('seletor-painel').getByRole('button', { name: nome, exact: true }).click(); await page.waitForTimeout(500); };
const novaOs = async () => { await page.goto(BASE + '/os/nova'); await page.getByTestId('os-desc').waitFor({ timeout: 20000 }); await escolherCliente(page); if (await page.getByTestId('os-tipo-negocio').count()) await escolher('os-tipo-negocio', 'Assistência técnica interna'); };
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  // 1) ativar / desativar
  await page.goto(BASE + '/cadastros/categorias'); await page.getByTestId('cat-sw-Agrícola').waitFor({ timeout: 20000 });
  check(await page.getByText('Ativada').count() >= 3, 'três categorias principais ativadas, com status visível');
  await page.getByTestId('cat-sw-Celulares').click(); await page.getByTestId('cat-Celulares').getByText('Desativada').waitFor({ timeout: 10000 }); check(true, 'desativar Celulares mostra "Desativada"');
  await novaOs(); const op = await painel('os-eq-categoria'); check(op.includes('Agrícola') && op.includes('Eletrodomésticos') && !op.includes('Celulares'), 'categoria desativada some da abertura da O.S.');
  await page.goto(BASE + '/cadastros/categorias'); await page.getByTestId('cat-sw-Agrícola').waitFor(); await page.getByTestId('cat-sw-Agrícola').click(); await page.getByTestId('cat-Agrícola').getByText('Desativada').waitFor({ timeout: 10000 });
  check(await page.getByText(/Como aparecerá na nova O\.S\./).isVisible(), 'só uma ativa: mostra a prévia automática');
  await page.getByTestId('cat-sw-Eletrodomésticos').click(); await page.getByText(/pelo menos uma categoria principal ativa/).waitFor({ timeout: 10000 }); check(true, 'não permite desativar a última categoria');
  await novaOs(); check(await page.getByTestId('os-eq-categoria').count() === 0, 'uma só categoria ativa: sem campo de seleção'); await page.getByTestId('os-eq-tipo').waitFor();
  const tp = await painel('os-eq-tipo'); console.log('TP', JSON.stringify(tp).slice(0, 400)); check(tp.includes('Televisor') && tp.includes('Lavadora de roupas') && !tp.includes('Receptor GPS') && !tp.includes('Smartphone'), 'categoria selecionada automaticamente: só equipamentos de Eletrodomésticos');
  // reativar tudo
  await page.goto(BASE + '/cadastros/categorias'); await page.getByTestId('cat-sw-Agrícola').waitFor(); await page.getByTestId('cat-sw-Agrícola').click(); await page.waitForTimeout(800); await page.getByTestId('cat-sw-Celulares').click(); await page.waitForTimeout(1200);
  // 2) cascata: Eletrodomésticos > Televisor
  await novaOs(); await escolher('os-eq-categoria', 'Eletrodomésticos'); await escolher('os-eq-tipo', 'Televisor');
  const mc = await painel('os-eq-marca'); check(mc.includes('Samsung') && mc.includes('TCL') && !mc.includes('Electrolux') && !mc.includes('Brastemp'), 'marcas só do equipamento (Televisor)');
  const at = await painel('sel-tipo'); check(at.includes('Reparo eletrônico') && at.includes('Substituição de componentes') && !at.includes('Reparo mecânico'), 'atendimentos só do equipamento (Televisor)');
  await escolher('sel-tipo', 'Substituição de componentes'); const sv = await painel('sel-servico'); check(sv.includes('Troca de barras de LED') && !sv.includes('Troca de bomba') && !sv.includes('Troca de tela'), 'serviços: equipamento + atendimento ao mesmo tempo');
  await page.getByTestId('os-eq-ac-abrir').click(); const ac = await page.getByTestId('os-eq-ac-Controle remoto').isVisible(); check(ac && await page.getByTestId('os-eq-ac-Mangueira de entrada').count() === 0, 'acessórios só do equipamento (Televisor)'); await page.getByTestId('os-eq-ac-concluir').click();
  // trocar para lavadora
  await page.getByTestId('os-eq-tipo').click(); await page.getByLabel('Pesquisar').fill('Lavadora de roupas'); await page.getByTestId('seletor-painel').getByRole('button', { name: 'Lavadora de roupas', exact: true }).click();
  await page.getByTestId('os-eq-confirmar').click().catch(() => {}); await page.waitForTimeout(600);
  const at2 = await painel('sel-tipo'); check(at2.includes('Reparo mecânico'), 'lavadora: atendimentos próprios (inclui Reparo mecânico)');
  await escolher('sel-tipo', 'Reparo mecânico'); const sv2 = await painel('sel-servico'); check(sv2.includes('Troca de bomba') && !sv2.includes('Troca de barras de LED'), 'lavadora: serviços próprios, sem serviços de TV');
  // categoria Agrícola
  await novaOs(); await escolher('os-eq-categoria', 'Agrícola'); await escolher('os-eq-tipo', 'Receptor GPS'); await escolher('sel-tipo', 'Reparo eletrônico');
  const sv3 = await painel('sel-servico'); check(sv3.includes('Reparo de placa eletrônica') && !sv3.includes('Troca de bateria') && !sv3.includes('Troca de bomba'), 'agrícola > receptor GPS > reparo eletrônico: só serviços compatíveis');
  // 3) vínculos no cadastro refletem na O.S.
  await page.goto(BASE + '/cadastros/equipamentos'); await page.getByTestId('cad-categoria').waitFor({ timeout: 20000 }); await escolher('cad-categoria', 'Eletrodomésticos'); await page.waitForTimeout(1200);
  const tvId = await page.getByTestId(/^vs-toggle-marcas-/).first().getAttribute('data-testid').catch(() => null);
  await page.getByText('Televisor', { exact: true }).first().scrollIntoViewIfNeeded();
  const sec = page.locator('[data-testid^="vinculos-Televisor"]').first(); await sec.waitFor({ timeout: 15000 });
  await sec.locator('[data-testid^="vs-toggle-marcas-"]').click(); check(await sec.getByTestId('vs-remover-marcas-' + (await sec.locator('[data-testid^="vs-toggle-marcas-"]').getAttribute('data-testid')).replace('vs-toggle-marcas-', '') + '-TCL').isVisible(), 'cartão do equipamento mostra marcas vinculadas');
  const idT = (await sec.locator('[data-testid^="vs-toggle-marcas-"]').getAttribute('data-testid')).replace('vs-toggle-marcas-', '');
  await page.getByTestId(`vs-remover-marcas-${idT}-TCL`).click(); await page.waitForTimeout(1200);
  await novaOs(); await escolher('os-eq-categoria', 'Eletrodomésticos'); await escolher('os-eq-tipo', 'Televisor'); const mc2 = await painel('os-eq-marca'); check(!mc2.includes('TCL') && mc2.includes('Samsung'), 'remover vínculo no cadastro tira a marca da O.S.');
  await page.goto(BASE + '/cadastros/equipamentos'); await page.getByTestId('cad-categoria').waitFor({ timeout: 20000 }); await escolher('cad-categoria', 'Eletrodomésticos'); await page.waitForTimeout(1200);
  const sec2 = page.locator('[data-testid^="vinculos-Televisor"]').first(); await sec2.waitFor({ timeout: 15000 }); await sec2.locator('[data-testid^="vs-toggle-marcas-"]').click(); await sec2.locator('[data-testid^="vs-add-marcas-"]').click(); await page.getByTestId('vs-opt-TCL').click(); await page.getByTestId('vs-salvar').click(); await page.waitForTimeout(1200);
  await novaOs(); await escolher('os-eq-categoria', 'Eletrodomésticos'); await escolher('os-eq-tipo', 'Televisor'); const mc3 = await painel('os-eq-marca'); check(mc3.includes('TCL'), 'adicionar vínculo no cadastro devolve a marca na O.S.');
} catch (e) { console.log('ERRO', e.message.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } finally { await browser.close(); }
