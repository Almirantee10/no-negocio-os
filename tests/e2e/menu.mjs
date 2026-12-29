// Menu "Mais" (celular/tablet) e menu lateral (computador): mesmos itens, sem depender de voltar/recarregar.
import { chromium, BASE } from './lib.mjs';
const ESPERADOS = ['dashboard', 'os', 'orcamentos', 'agenda', 'clientes', 'garantias', 'financeiro', 'produtos', 'equipe', 'relatorios', 'manutencao', 'tipos', 'fornecedores', 'checklists', 'negocio', 'segmento', 'visual', 'documentos', 'pagamento', 'formas', 'perfil', 'assinatura', 'suporte', 'notificacoes', 'seguranca', 'sair'];
const ROTAS = { dashboard: /\/$/, os: /\/os$/, orcamentos: /\/orcamentos$/, agenda: /\/agenda$/, clientes: /\/clientes$/, garantias: /\/garantias$/, financeiro: /\/financeiro$/, produtos: /\/produtos$/, equipe: /\/equipe$/, relatorios: /\/relatorios$/, manutencao: /\/manutencao$/, tipos: /\/cadastros\/tipos$/, checklists: /\/cadastros\/checklists$/, fornecedores: /\/cadastros\/fornecedores$/, formas: /\/cadastros\/formas-pagamento$/, perfil: /\/perfil$/, assinatura: /\/assinatura$/, suporte: /\/suporte$/, negocio: /\/negocio$/, segmento: /aba=segmento/, visual: /aba=visual/, documentos: /aba=documentos/, pagamento: /aba=pagamento/, notificacoes: /\/notificacoes$/, seguranca: /\/seguranca$/ };
const browser = await chromium.launch(); let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('FALHOU:', m); } else console.log('ok  -', m); };
async function ids(page, desk) {
  const sel = desk ? '[data-testid="sidebar"] [data-testid^="menu-"]' : '[data-testid="menu-lateral"] [data-testid^="menu-"]';
  return (await page.locator(sel).evaluateAll((els) => els.map((e) => e.getAttribute('data-testid').slice(5))));
}
async function abrirMenu(page, desk) { if (!desk) { await page.getByTestId('tab-mais').click(); await page.getByTestId('menu-lateral').waitFor(); await page.waitForTimeout(400); /* gaveta: só Operacional abre sozinha; abre as demais categorias */ for (const c of ['Gestão', 'Cadastros', 'Configurações']) { const b = page.getByTestId(`alternar-${c}`); if (await b.count() && (await b.getAttribute('aria-expanded')) !== 'true') await b.click(); } await page.waitForTimeout(250); } else await page.getByTestId('sidebar').waitFor(); }
async function fecharMenu(page, desk) { if (!desk) { await page.getByTestId('fechar-menu').click(); await page.waitForTimeout(300); } }
const sair = (l) => l.filter((x) => x !== 'sair');
try {
  for (const [w, h, nome] of [[390, 844, 'celular'], [768, 1024, 'tablet'], [1280, 720, 'computador'], [1920, 1080, 'computador largo']]) {
    const desk = w >= 1024; const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage();
    await page.goto(BASE + '/entrar'); await page.getByLabel('E-mail').fill('e2e.teste@example.com'); await page.getByLabel('Senha').fill('Senha12345'); await page.getByRole('button', { name: 'Entrar' }).click(); await page.getByText('Olá,').waitFor({ timeout: 25000 });
    // 1. primeiro acesso após login
    await abrirMenu(page, desk); let l = await ids(page, desk);
    const faltam = ESPERADOS.filter((x) => x !== 'sair' && !l.includes(x) && !(x === 'sair'));
    ok(faltam.length === 0, `${nome}: primeiro acesso mostra todos os itens do proprietário${faltam.length ? ' (faltam: ' + faltam + ')' : ''}`);
    ok(new Set(l).size === l.length, `${nome}: sem itens duplicados`);
    await fecharMenu(page, desk);
    // 2. alternar visão do painel NÃO muda o menu
    await page.getByRole('button', { name: 'Meu trabalho' }).click(); await page.waitForTimeout(700);
    await abrirMenu(page, desk); let l2 = await ids(page, desk); ok(l2.join() === l.join(), `${nome}: modo "Meu trabalho" não esconde itens do menu`); await fecharMenu(page, desk);
    // 3. atualizar a página
    await page.reload(); await page.getByText('Olá,').waitFor(); await abrirMenu(page, desk); let l3 = await ids(page, desk); ok(l3.join() === l.join(), `${nome}: após atualizar a página o menu é o mesmo`); await fecharMenu(page, desk);
    await page.getByRole('button', { name: 'Gestão do negócio' }).click();
    // 4. cada item leva à tela certa
    for (const id of Object.keys(ROTAS)) {
      await page.goto(BASE + '/'); await page.getByText('Olá,').waitFor(); await abrirMenu(page, desk);
      await page.getByTestId(`menu-${id}`).scrollIntoViewIfNeeded(); await page.getByTestId(`menu-${id}`).click(); await page.waitForTimeout(900);
      const url = page.url(); const corpo = (await page.locator('body').innerText()).trim();
      ok(ROTAS[id].test(url) && corpo.length > 30 && !/Unmatched Route|Página não encontrada/i.test(corpo), `${nome}: "${id}" abre ${url.replace(BASE, '')}`);
    }
    // 5. voltar (botão do app e do navegador) preserva o menu
    await page.goto(BASE + '/'); await page.getByText('Olá,').waitFor(); await abrirMenu(page, desk); await page.getByTestId('menu-equipe').click(); await page.waitForURL(/\/equipe/);
    await page.goBack(); await page.waitForTimeout(800); await abrirMenu(page, desk); let l4 = await ids(page, desk); ok(l4.join() === l.join(), `${nome}: botão voltar do navegador mantém o menu completo`); await fecharMenu(page, desk);
    await page.getByTestId(desk ? 'menu-financeiro' : 'tab-mais').click().catch(() => {});
    if (!desk) { await page.getByTestId('menu-financeiro').click(); }
    await page.waitForURL(/\/financeiro/); await page.getByLabel('Voltar').first().click(); await page.waitForTimeout(800);
    await abrirMenu(page, desk); let l5 = await ids(page, desk); ok(l5.join() === l.join(), `${nome}: botão Voltar do app mantém o menu completo`); await fecharMenu(page, desk);
    if (desk) {
      // 6. rolagem independente, recolher categoria, destaque e menu recolhido
      const alt = await page.getByTestId('sidebar').boundingBox(); ok(alt.height >= h - 2, `${nome}: menu lateral ocupa a altura da janela`);
      await page.goto(BASE + '/negocio'); await page.getByText('Meu negócio').first().waitFor(); await page.waitForTimeout(800);
      const bgAtivo = await page.getByTestId('menu-negocio').evaluate((e) => getComputedStyle(e).backgroundColor); const bgOutro = await page.getByTestId('menu-os').evaluate((e) => getComputedStyle(e).backgroundColor);
      ok(bgAtivo !== bgOutro, `${nome}: página atual destacada no menu lateral`);
      await page.getByTestId('alternar-Cadastros').click(); await page.waitForTimeout(300); ok((await page.getByTestId('menu-tipos').count()) === 0, `${nome}: categoria recolhe`);
      await page.getByTestId('alternar-Cadastros').click(); await page.waitForTimeout(300); ok((await page.getByTestId('menu-tipos').count()) === 1, `${nome}: categoria expande`);
      await page.getByTestId('menu-sair').scrollIntoViewIfNeeded(); ok(await page.getByTestId('menu-sair').isVisible(), `${nome}: "Sair" sempre visível`);
      const ultimo = sair(l).at(-1); await page.getByTestId(`menu-${ultimo}`).scrollIntoViewIfNeeded(); const bb = await page.getByTestId(`menu-${ultimo}`).boundingBox(); ok(bb.y + bb.height <= h, `${nome}: último item alcançável por rolagem do menu`);
      await page.getByTestId('recolher-menu').click(); await page.waitForTimeout(300); let lr = await ids(page, desk); ok(lr.join() === l.join(), `${nome}: menu recolhido mantém todos os itens (só ícones)`);
    }
    await ctx.close();
  }
  if (falhas) process.exitCode = 1; else console.log('MENU OK');
} finally { await browser.close(); }
