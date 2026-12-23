import { abrir, entrar, check, BASE, concluirNoFluxo, escolherCliente, assinarEm } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });

  // 1. Valor fechado: etapa de orçamento opcional na abertura
  await page.goto(BASE + '/os/nova'); await escolherCliente(page);
  await page.getByTestId('os-desc').fill('E2E fluxo simplificado');
  await page.getByTestId('orc-sem').waitFor(); check(await page.getByTestId('orc-criar').isVisible() && await page.getByTestId('orc-vincular').isVisible(), 'abertura mostra Continuar sem orçamento / Criar / Vincular');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 }); check(true, 'O.S. aberta sem orçamento');
  await page.getByTestId('orcamento-os').waitFor(); check(true, 'bloco Orçamento (opcional) dentro da O.S.');
  const urlOs = page.url();

  // 2. criar orçamento depois, aprovar sem nada obrigatório e reabrir
  await page.getByTestId('criar-orcamento-os').click(); await page.getByText(/Orçamento #\d+/).first().waitFor({ timeout: 20000 }); check(true, 'orçamento criado a partir da O.S.');
  await page.getByTestId('abrir-aprovacao').click(); await page.getByTestId('aprov-confirmar').click();
  await page.getByText('Aprovação registrada.').waitFor({ timeout: 20000 }); check(true, 'aprovação sem assinatura/nome/descrição');
  await page.getByTestId('reabrir-orcamento').waitFor({ timeout: 15000 }); await page.getByTestId('reabrir-orcamento').click();
  await page.getByText('Orçamento reaberto').waitFor({ timeout: 15000 }); check(true, 'orçamento reaberto');

  // 3. assinatura remota por link
  await page.goto(urlOs); await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  await concluirNoFluxo(page, { item: 'Serviço remoto', valor: '200', ate: 8 });
  await page.getByTestId('assin-gerar').click(); await page.getByTestId('assin-link').waitFor({ timeout: 15000 });
  const link = (await page.getByTestId('assin-link').innerText()).trim(); check(/\/s\/[0-9a-f]{64}$/.test(link), 'link de assinatura remota gerado');
  check(await page.getByTestId('assin-copiar').isVisible(), 'opção de copiar o link');
  const pub = await page.context().newPage(); await pub.goto(link.replace(/^https?:\/\/[^/]+/, BASE));
  await pub.getByText(/Total R\$/).waitFor({ timeout: 20000 }); check(await pub.getByText('Serviço remoto').isVisible(), 'cliente vê serviços e total sem login');
  await pub.getByTestId('assin-nome').fill('Cliente Remoto'); await assinarEm(pub, 'Assinar');
  await pub.getByTestId('os-assinada').waitFor({ timeout: 20000 }); check(true, 'cliente assinou pelo link');
  await pub.close();
  await page.reload(); await page.getByTestId('topico-assinaturas').click(); await page.getByText(/Cliente assinou em/).waitFor({ timeout: 15000 }); check(true, 'assinatura remota aparece na O.S.');
  await assinarEm(page, 'Assinatura do técnico'); await page.getByText(/Técnico assinou em/).waitFor({ timeout: 15000 });
  await page.getByTestId('finalizar-os').click(); await page.getByLabel('Número de parcelas').fill('1'); await page.getByTestId('confirmar-finalizar').click();
  await page.getByText('O.S. finalizada').waitFor({ timeout: 20000 }); check(true, 'O.S. finalizada após assinatura remota');

  // 4. hora corrida: sem etapa de orçamento
  await page.goto(BASE + '/os/nova'); await escolherCliente(page);
  if (await page.getByTestId('sel-modalidade').count()) {
    await page.getByTestId('sel-modalidade').click(); await page.getByText('Hora corrida', { exact: true }).last().click();
    check(await page.getByTestId('orc-sem').count() === 0, 'hora corrida não mostra etapa de orçamento');
    await page.getByTestId('os-desc').fill('E2E hora corrida'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
    await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
    check(await page.getByTestId('orcamento-os').count() === 0, 'O.S. por hora corrida não mostra orçamento');
  } else console.log('skip - modalidade hora corrida indisponível neste segmento');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
