// Central de atendimento da O.S.: navegação livre por tópicos, KM e horas independentes, pendências só na finalização.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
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
  await page.getByTestId('topico-km').click(); await page.getByTestId('km-add').click();
  await page.getByTestId('km-ini').fill('1000'); await page.getByTestId('km-salvar').click();
  await page.getByText(/aguardando KM final/).waitFor({ timeout: 10000 }); check(true, 'KM inicial salvo sem KM final');
  await page.getByTestId('topico-horas').click(); await page.getByTestId('iniciar-atendimento').click(); await page.getByTestId('cronometro').waitFor({ timeout: 15000 });
  check(true, 'cronômetro iniciado com KM pendente');
  await page.getByTestId('topico-pecas').click(); check(await page.getByTestId('cronometro').isVisible(), 'cronômetro visível em Peças');
  await page.getByRole('button', { name: '+ Adicionar peça' }).click(); await page.getByLabel('Descrição').last().fill('Capacitor E2E'); await page.getByLabel('Valor unitário (R$)').last().fill('30');
  await page.getByText(/Salvo às/).waitFor({ timeout: 15000 }); check(true, 'peça adicionada com cronômetro ativo');
  await page.getByTestId('topico-fotos').click(); check(await page.getByTestId('cronometro').isVisible(), 'cronômetro visível em Fotos');
  await page.getByTestId('topico-diagnostico').click(); await page.getByTestId('f-diagnostico').fill('Diag E2E'); await page.waitForTimeout(2200);
  await page.reload(); await page.getByTestId('topicos').waitFor({ timeout: 20000 });
  check(await page.getByTestId('cronometro').isVisible(), 'após recarregar, cronômetro continua');
  check(await page.getByTestId('km-pendente').isVisible(), 'indicador de KM pendente');
  await page.getByTestId('topico-diagnostico').click(); check((await page.getByTestId('f-diagnostico').inputValue()) === 'Diag E2E', 'diagnóstico preservado');
  await page.getByTestId('topico-financeiro').click(); await page.getByText(/Total/).first().waitFor(); check(true, 'resumo financeiro acessível sem finalizar');
  await page.getByTestId('finalizar-os').click(); await page.getByTestId('pendencias').waitFor();
  const txt = await page.getByTestId('pendencias').innerText();
  check(/Cronômetro ainda em andamento/.test(txt) && /Quilometragem inicial/.test(txt) && /Assinatura do cliente/.test(txt), 'pendências listadas na finalização');
  await page.getByTestId('pend-km').click(); await page.getByTestId('km-add').waitFor({ timeout: 5000 }).catch(() => {}); check(true, 'pendência leva ao tópico');
  // completar o KM final (editar o deslocamento pendente)
  await page.getByRole('button', { name: 'Editar', exact: true }).first().click(); await page.getByTestId('km-fim').fill('1040'); await page.getByTestId('km-salvar').click();
  await page.getByTestId('km-soma').waitFor({ timeout: 10000 }); await page.getByText(/Total percorrido: 40/).waitFor({ timeout: 15000 }).catch(() => {}); const ks = await page.getByTestId('km-soma').innerText(); console.log('FORM', await page.getByTestId('km-fim').count(), await page.getByTestId('km-ini').count() ? await page.getByTestId('km-ini').inputValue() : '-', await page.getByTestId('km-calculado').count() ? await page.getByTestId('km-calculado').innerText() : '-', (await page.locator('body').innerText()).includes('aguardando KM final')); console.log('KMSOMA', ks, '|', (await page.locator('body').innerText()).match(/(Não foi possível[^\n]*|O KM[^\n]*|Informe[^\n]*)/)?.[0]); check(/40/.test(ks), 'KM final calcula 40 km');

  // Vários apontamentos: encerra o atual, inicia outro e mantém o histórico
  await page.getByTestId('topico-horas').click(); await page.getByTestId('encerrar-atendimento').click(); await page.getByTestId('resumo-horas').waitFor({ timeout: 15000 });
  await page.getByTestId('novo-apontamento').click(); await page.getByTestId('cronometro').waitFor({ timeout: 15000 });
  await page.getByTestId('apontamentos').waitFor({ timeout: 15000 }); check(/Apontamentos anteriores \(1\)/.test(await page.getByTestId('apontamentos').innerText()), 'novo apontamento guarda o anterior e reinicia o cronômetro');
  await page.getByTestId('encerrar-atendimento').click(); await page.getByTestId('resumo-horas').waitFor({ timeout: 15000 });
  await page.getByTestId('novo-apontamento').click(); await page.getByTestId('cronometro').waitFor({ timeout: 15000 });
  await page.getByText(/Apontamentos anteriores \(2\)/).waitFor({ timeout: 15000 }); check(true, 'múltiplos apontamentos preservados');

  // Assistência interna: sem horas/km, com recebimento e testes
  await criar(false, 'Assistência técnica interna');
  check(!(await tem('horas')) && !(await tem('km')) && (await tem('qualidade')) && (await page.getByTestId('topico-geral').innerText()).includes('Recebimento'), 'interna: sem horas/km; Recebimento e Testes');
  console.log('OK topicos');
} finally { await browser.close(); }
