// Central de atendimento da O.S.: navegação livre por tópicos, KM e horas independentes, pendências só na finalização.
import { abrir, entrar, check, BASE, escolherCliente, iniciarHoras } from './lib.mjs';
const { browser, page } = await abrir();
const criar = async (modal, tipoTxt) => {
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-tipo-negocio').waitFor(); await escolherCliente(page);
  if (tipoTxt) { await page.getByTestId('os-tipo-negocio').click(); await page.getByText(tipoTxt, { exact: true }).click(); }
  if (modal) { await page.getByTestId('sel-modalidade').click(); await page.getByText('Hora corrida', { exact: true }).last().click(); }
  await page.getByLabel('O que o cliente pediu? *').fill('E2E tópicos');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click(); await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('topicos').waitFor({ timeout: 15000 });
};
const tem = async (id) => (await page.getByTestId(`topico-${id}`).count()) > 0;
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/negocio'); await page.getByRole('button', { name: 'Segmento de atuação' }).click();
  for (const t of ['urbano', 'interna']) if (await page.getByTestId(`tipo-${t}`).getAttribute('aria-checked') !== 'true') await page.getByTestId(`tipo-${t}`).click();
  await page.getByTestId('segmento-salvar').click(); await page.getByText('Segmento de atuação salvo').waitFor({ timeout: 10000 });

  // Valor fechado (urbano): sem horas nem km
  await criar(false);
  check(!(await tem('horas')) && !(await tem('km')) && (await tem('servicos')) && (await tem('pecas')) && (await tem('assinaturas')), 'valor fechado: sem Horas/KM, com serviços/peças/assinaturas');
  check((await page.getByText('Continuar', { exact: true }).count()) === 0, 'sem botão Continuar/Voltar');

  // Hora corrida: KM e horas independentes
  await criar(true);
  check((await tem('horas')) && (await tem('km')), 'hora corrida: tópicos Horas e KM');
  await page.getByTestId('topico-km').click(); await page.getByTestId('apontar-km').click(); await page.getByTestId('opt-km-auto').click();
  await page.getByTestId('km-ini').fill('1000'); await page.getByTestId('iniciar-desl').click();
  await page.getByText(/Aguardando KM final/).waitFor({ timeout: 10000 }); check(true, 'KM inicial salvo sem KM final');
  await page.getByTestId('topico-horas').click(); await iniciarHoras(page); await page.getByTestId('cronometro').waitFor({ timeout: 15000 });
  check(true, 'cronômetro iniciado com KM pendente');
  await page.getByTestId('topico-pecas').click(); check(await page.getByTestId('cronometro').isVisible(), 'cronômetro visível em Peças');
  await page.getByRole('button', { name: '+ Adicionar peça' }).click(); await page.getByLabel('Descrição').last().fill('Capacitor E2E'); await page.getByLabel('Valor unitário (R$)').last().fill('30');
  await page.getByText(/Salvo (às )?\d/).waitFor({ timeout: 15000 }); check(true, 'peça adicionada com cronômetro ativo');
  await page.getByTestId('topico-fotos').click(); check(await page.getByTestId('cronometro').isVisible(), 'cronômetro visível em Fotos');
  await page.getByTestId('topico-diagnostico').click(); await page.getByTestId('f-diagnostico').fill('Diag E2E'); await page.waitForTimeout(2200);
  await page.reload(); await page.getByTestId('topicos').waitFor({ timeout: 20000 });
  check(await page.getByTestId('cronometro').isVisible(), 'após recarregar, cronômetro continua');
  check(await page.getByTestId('km-pendente').isVisible(), 'indicador de KM pendente');
  check(await page.getByTestId('pendente-km').isVisible(), 'ponto pulsante na aba KM');
  await page.getByTestId('topico-diagnostico').click(); check((await page.getByTestId('f-diagnostico').inputValue()) === 'Diag E2E', 'diagnóstico preservado');
  await page.getByTestId('topico-financeiro').click(); await page.getByText(/Total/).first().waitFor(); check(true, 'resumo financeiro acessível sem finalizar');
  await page.getByTestId('finalizar-os').click(); await page.getByTestId('pendencias').waitFor();
  const txt = await page.getByTestId('pendencias').innerText();
  check(/Cronômetro ainda em andamento/.test(txt) && /Quilometragem inicial/.test(txt) && /Assinatura do cliente/.test(txt), 'pendências listadas na finalização');
  await page.getByTestId('pend-km').click(); await page.getByTestId('apontar-km').waitFor({ timeout: 5000 }); check(true, 'pendência leva ao tópico'); check(await page.getByTestId('km-banner-pendente').isVisible(), 'banner de KM pendente');
  // completar o KM final (editar o deslocamento pendente)
  await page.getByTestId('finalizar-desl').click(); await page.getByTestId('km-fim').fill('1040'); await page.getByTestId('concluir-desl').click();
  await page.getByText(/40 km registrados/).waitFor({ timeout: 15000 }); check(await page.getByTestId('km-banner-pendente').count() === 0, 'banner de KM pendente some após o KM final');

  // Vários apontamentos: encerra o atual, inicia outro e mantém o histórico
  await page.getByTestId('topico-horas').click(); await page.getByTestId('encerrar-atendimento').click(); await page.getByTestId('resumo-horas').waitFor({ timeout: 15000 });
  await iniciarHoras(page); await page.getByTestId('cronometro').waitFor({ timeout: 15000 });
  await page.getByTestId('apont-0').waitFor({ timeout: 15000 }); check(await page.getByTestId('apont-1').count() === 0, 'novo apontamento guarda o anterior e reinicia o cronômetro');
  await page.getByTestId('encerrar-atendimento').click(); await page.getByTestId('resumo-horas').waitFor({ timeout: 15000 });
  await iniciarHoras(page); await page.getByTestId('cronometro').waitFor({ timeout: 15000 });
  await page.getByTestId('apont-1').waitFor({ timeout: 15000 }); check(true, 'múltiplos apontamentos preservados');

  // Assistência interna: sem horas/km, com recebimento e testes
  await criar(false, 'Assistência técnica interna');
  check(!(await tem('horas')) && !(await tem('km')) && (await tem('qualidade')) && (await page.getByTestId('topico-geral').innerText()).includes('Recebimento'), 'interna: sem horas/km; Recebimento e Testes');
  console.log('OK topicos');
} finally { await browser.close(); }
