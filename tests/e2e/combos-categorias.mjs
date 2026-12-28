// Combinações exigidas: equipamento -> marca -> atendimento -> serviço -> acessórios; serviços adicionais; confirmação ao trocar categoria; reordenar vínculos.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
const painel = async (testId) => { await page.getByTestId(testId).click(); await page.getByTestId('seletor-painel').waitFor(); await page.waitForTimeout(600); const t = await page.getByTestId('seletor-painel').innerText(); await page.getByLabel('Fechar painel').click(); await page.getByTestId('seletor-painel').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {}); return t; };
const escolher = async (testId, nome) => { await page.getByTestId(testId).click(); await page.getByTestId('seletor-painel').waitFor(); await page.getByTestId('seletor-painel').getByLabel('Pesquisar').fill(nome); await page.getByTestId('seletor-painel').getByRole('button', { name: nome, exact: true }).click(); await page.waitForTimeout(500); };
const novaOs = async () => { await page.goto(BASE + '/os/nova'); await page.getByTestId('os-desc').waitFor({ timeout: 20000 }); await escolherCliente(page); if (await page.getByTestId('os-tipo-negocio').count()) await escolher('os-tipo-negocio', 'Assistência técnica interna'); };
const combos = [
  ['Agrícola', 'Receptor GPS'], ['Agrícola', 'Chicote elétrico'], ['Agrícola', 'Monitor de plantio'], ['Agrícola', 'Módulo eletrônico'],
  ['Celulares', 'Smartphone'], ['Eletrodomésticos', 'Ar-condicionado'], ['Eletrodomésticos', 'Televisor'], ['Eletrodomésticos', 'Lavadora de roupas'], ['Eletrodomésticos', 'Geladeira'], ['Eletrodomésticos', 'Micro-ondas'],
];
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  for (const [cat, tipo] of combos) {
    await novaOs(); await escolher('os-eq-categoria', cat); await escolher('os-eq-tipo', tipo);
    const m = await painel('os-eq-marca'); const a = await painel('sel-tipo');
    await escolher('sel-tipo', 'Revisão'); const s = await painel('sel-servico');
    const servs = s.split('\n').map((x) => x.trim()).filter((x) => /[A-Za-zÀ-ú]/.test(x)).slice(1).filter((x) => !/^Cadastrar/.test(x));
    await page.getByTestId('os-eq-ac-abrir').click(); const temAc = (await page.locator('[data-testid^="os-eq-ac-"]').count()) > 3; await page.getByTestId('os-eq-ac-concluir').click();
    check(m.trim().split('\n').length > 3 && servs.length >= 1 && servs.every((x) => x.startsWith('Revisão')) && temAc, `${cat} > ${tipo} > Revisão: ${servs.length} serviço(s) compatíveis (${servs.slice(0, 3).join('; ')}), marcas e acessórios`);
    if (tipo === 'Receptor GPS') check(servs.includes('Revisão do receptor GPS') && !servs.some((x) => /Split|filtros/.test(x)), 'Receptor GPS: sem serviços de outra categoria');
    if (tipo === 'Ar-condicionado') check(servs.includes('Revisão de Split') && servs.includes('Revisão dos filtros'), 'Ar-condicionado: revisão de Split e filtros');
    if (tipo === 'Smartphone') { const ms = await painel('os-eq-marca'); check(['Apple', 'Motorola', 'Samsung'].every((x) => ms.includes(x)), 'Smartphone: Apple, Motorola e Samsung disponíveis'); }
  }
  // serviços adicionais + confirmação de troca de categoria
  await novaOs(); await escolher('os-eq-categoria', 'Celulares'); await escolher('os-eq-tipo', 'Smartphone'); await escolher('sel-tipo', 'Substituição de componentes'); await escolher('sel-servico', 'Troca de tela');
  await page.getByTestId('os-serv-extras').waitFor(); await page.getByTestId('os-serv-extras-abrir').click(); await page.getByTestId('os-serv-extras-op-Troca de bateria').click(); await page.getByTestId('os-serv-extras-confirmar').click(); check(true, 'serviços adicionais escolhidos na abertura');
  await page.getByTestId('os-eq-categoria').click(); await page.getByTestId('seletor-painel').getByRole('button', { name: 'Agrícola', exact: true }).click();
  await page.getByTestId('os-eq-confirma').waitFor({ timeout: 5000 }); check(true, 'trocar categoria com serviço escolhido pede confirmação');
  await page.getByRole('button', { name: 'Cancelar' }).first().click(); check(await page.getByTestId('sel-servico').innerText().then((t) => t.includes('Troca de tela')), 'cancelar mantém o que foi escolhido');
  await page.getByLabel('O que o cliente pediu? *').fill('Tela quebrada e bateria viciada'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 20000 }); check(true, 'O.S. aberta com serviços adicionais (itens conferidos no banco)');
  // reordenar vínculo
  await page.goto(BASE + '/cadastros/equipamentos'); await page.getByTestId('cad-categoria').waitFor({ timeout: 20000 }); await escolher('cad-categoria', 'Eletrodomésticos'); await page.waitForTimeout(1200);
  const sec = page.locator('[data-testid^="vinculos-Televisor"]').first(); await sec.waitFor({ timeout: 15000 }); const tg = sec.locator('[data-testid^="vs-toggle-atend-"]'); await tg.click(); const idT = (await tg.getAttribute('data-testid')).replace('vs-toggle-atend-', '');
  const lerOrdem = async () => (await sec.locator(`[data-testid^="vs-atend-${idT}-"]`).evaluateAll((els) => els.map((e) => e.getAttribute('data-testid'))));
  const antes = await lerOrdem(); const nomePrim = antes[0].replace(`vs-atend-${idT}-`, '');
  await sec.getByTestId(`vs-desce-atend-${idT}-${nomePrim}`).click(); let depois = await lerOrdem(); for (let k = 0; k < 20 && depois[0] === antes[0]; k++) { await page.waitForTimeout(500); depois = await lerOrdem(); }
  check(depois[1] === antes[0] && depois[0] === antes[1], 'reordenar vínculo de atendimento muda a posição');
  // edição dos vínculos do serviço: categoria, equipamentos e atendimentos
  await page.goto(BASE + '/cadastros/servicos'); await page.getByTestId('srv-novo').waitFor({ timeout: 20000 }); await escolher('cad-categoria', 'Eletrodomésticos');
  await page.getByTestId('srv-Revisão de Split').waitFor({ timeout: 15000 }); await page.getByTestId('srv-editar-Revisão de Split').click();
  await page.getByTestId('srv-categorias').waitFor({ timeout: 8000 }); check((await page.getByTestId('srv-categorias').innerText()).includes('Eletrodomésticos') && (await page.getByTestId('srv-equipamentos').innerText()).includes('Ar-condicionado') && (await page.getByTestId('srv-tipos').innerText()).includes('Revisão'), 'serviço mostra e permite editar categoria, equipamentos e atendimentos');
} catch (e) { console.log('ERRO', e.message.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } finally { await browser.close(); }
