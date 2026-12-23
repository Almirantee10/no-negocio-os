import { abrir, entrar, check, BASE, concluirNoFluxo, escolherCliente, assinarEm } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });

  // 1. Abertura sem etapa de orçamento
  await page.goto(BASE + '/os/nova'); await escolherCliente(page);
  await page.getByTestId('os-desc').fill('E2E fluxo simplificado');
  check(await page.getByTestId('orc-sem').count() === 0 && await page.getByTestId('orc-criar').count() === 0, 'abertura não tem Criar orçamento nem Continuar sem orçamento');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 }); check(true, 'O.S. aberta normalmente');
  const urlOs = page.url();

  // 2. Gerar orçamento no resumo financeiro, atualizar, versões
  await page.getByTestId('topico-diagnostico').click(); await page.getByTestId('f-diagnostico').fill('Diag'); await page.getByTestId('f-servico').fill('Serv');
  await page.getByTestId('topico-servicos').click();
  await page.getByRole('button', { name: '+ Adicionar serviço' }).click();
  await page.getByLabel('Descrição').last().fill('Serviço do orçamento'); await page.getByLabel('Valor unitário (R$)').last().fill('300');
  await page.getByText(/Salvo (às )?\d/).waitFor({ timeout: 15000 });
  await page.getByTestId('topico-financeiro').click();
  await page.getByTestId('gerar-orcamento').click(); await page.getByTestId('orcamento-gerado').waitFor({ timeout: 20000 });
  check(await page.getByText(/R\$\s?300,00/).first().isVisible() && await page.getByText(/v1/).first().isVisible(), 'orçamento gerado com os itens da O.S. (v1)');
  check(await page.getByRole('button', { name: /Visualizar (PDF|O\.S\.)/ }).count() > 0 && await page.getByRole('button', { name: /Baixar PDF/ }).count() > 0, 'opções visualizar e baixar PDF');
  check(await page.getByTestId('orcamento-defasado').count() === 0, 'orçamento em dia não mostra aviso');
  await page.getByTestId('topico-servicos').click(); await page.getByLabel('Valor unitário (R$)').last().fill('350');
  await page.getByText(/Salvo (às )?\d/).waitFor({ timeout: 15000 });
  await page.getByTestId('topico-financeiro').click(); await page.getByTestId('orcamento-defasado').waitFor({ timeout: 15000 }); check(true, 'orçamento desatualizado identificado');
  await page.getByTestId('atualizar-orcamento').click(); await page.getByText(/v2/).first().waitFor({ timeout: 20000 });
  check(await page.getByTestId('atualizar-orcamento').count() === 0, 'nova versão gerada (v2), sem duplicar o orçamento');
  await page.goto(BASE + '/orcamentos'); await page.getByText(/E2E|#\d+/).first().waitFor({ timeout: 15000 }); check(true, 'orçamento aparece na área de Orçamentos');
  await page.goto(urlOs); await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });

  // 3. assinatura remota por link
  await page.getByTestId('topico-assinaturas').click();
  await page.getByTestId('assin-gerar').click(); await page.getByTestId('assin-link').waitFor({ timeout: 15000 });
  const link = (await page.getByTestId('assin-link').innerText()).trim(); check(/\/s\/[0-9a-f]{64}$/.test(link), 'link de assinatura remota gerado');
  check(await page.getByTestId('assin-copiar').isVisible(), 'opção de copiar o link');
  const pub = await page.context().newPage(); await pub.goto(link.replace(/^https?:\/\/[^/]+/, BASE));
  await pub.getByText(/Total R\$/).waitFor({ timeout: 20000 }); check(await pub.getByText('Serviço do orçamento').isVisible(), 'cliente vê serviços e total sem login');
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
