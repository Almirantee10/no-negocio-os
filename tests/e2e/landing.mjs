// Página inicial do site: 4 soluções, "Em breve", direcionamento por segmento ao cadastro e ao onboarding.
import { chromium, BASE, check } from './lib.mjs';
const browser = await chromium.launch();
try {
  for (const [w, h, nome] of [[390, 844, 'celular'], [1366, 768, 'computador']]) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    await page.goto(BASE); await page.getByTestId('solucao-agro').waitFor({ timeout: 20000 });
    check(/\/bem-vindo$/.test(page.url()), `${nome}: visitante na raiz vai para a página inicial`);
    for (const id of ['agro', 'urbano', 'interna', 'transporte']) check(await page.getByTestId(`solucao-${id}`).isVisible(), `${nome}: card ${id} visível`);
    check((await page.getByTestId('em-breve').count()) === 1 && (await page.getByTestId('solucao-transporte').isDisabled()), `${nome}: transportadoras só "Em breve", não selecionável`);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); check(sw <= 1, `${nome}: sem rolagem horizontal`);
    if (w === 1366) await page.screenshot({ path: '/tmp/landing-1366.png' }); else await page.screenshot({ path: '/tmp/landing-390.png' });
    // planos lado a lado, mesma altura, e modalidade escolhida segue para a contratação
    const bm = await page.getByTestId('plano-master').boundingBox(); const bp = await page.getByTestId('plano-pro').boundingBox();
    check(!!bm && !!bp && Math.abs(bm.y - bp.y) < 2 && Math.abs(bm.height - bp.height) < 2, `${nome}: planos lado a lado com a mesma altura`);
    for (const id of ['agro', 'urbano', 'interna']) {
      await page.goto(BASE); await page.getByTestId(`solucao-${id}`).click();
      check(await page.getByTestId(`solucao-${id}`).getAttribute('aria-selected') === 'true' || await page.getByTestId(`marca-${id}`).isVisible(), `${nome}: "${id}" selecionada (borda/ícone de confirmação)`);
      await page.getByTestId('contratar-pro').click(); await page.waitForURL(new RegExp(`/contratar\\?plano=pro&segmento=${id}`));
      check(true, `${nome}: "${id}" segue para a contratação com o plano PRO`);
    }
    await page.goto(BASE + '/cadastro?segmento=transporte'); await page.getByRole('button', { name: 'Criar conta' }).waitFor();
    check((await page.getByTestId('segmento-escolhido').count()) === 0, `${nome}: segmento inválido na URL é ignorado`);
    await page.goto(BASE); await page.getByTestId('ir-entrar').click(); await page.getByLabel('Senha').waitFor(); check(/entrar/.test(page.url()), `${nome}: botão Entrar leva ao login`);
  }
  // Quem veio de um segmento do site (metadado gravado no cadastro) cai no onboarding já com ele marcado e alterável.
  // (O cadastro real não é automatizado: o Supabase recusa e-mails de teste e enviaria e-mail de confirmação.)
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto(BASE + '/entrar'); await page.getByLabel('E-mail ou login').fill('e2e.teste@example.com'); await page.getByLabel('Senha').fill('Senha12345'); await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByText('Vamos configurar sua empresa').waitFor({ timeout: 25000 }); await page.getByTestId('tipo-interna').waitFor();
  check(await page.getByTestId('tipo-interna').getAttribute('aria-checked') === 'true' && await page.getByTestId('tipo-agro').getAttribute('aria-checked') !== 'true', 'onboarding já vem com o segmento escolhido no site');
  await page.getByTestId('tipo-agro').click(); await page.getByTestId('tipo-interna').click();
  check(await page.getByTestId('tipo-agro').getAttribute('aria-checked') === 'true' && await page.getByTestId('tipo-interna').getAttribute('aria-checked') !== 'true', 'segmento pode ser trocado no cadastro');
} finally { await browser.close(); }
