// Apontar KM / mão de obra: janelas de seleção, KM total, horas totais (3 h 30 = R$ 630), valor por apontamento, múltiplos e resumo.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/negocio'); await page.getByRole('button', { name: 'Segmento de atuação' }).click();
  for (const t of ['urbano']) if (await page.getByTestId(`tipo-${t}`).getAttribute('aria-checked') !== 'true') await page.getByTestId(`tipo-${t}`).click();
  await page.getByTestId('segmento-salvar').click().catch(() => {}); await page.waitForTimeout(1500);
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-tipo-negocio').waitFor(); await escolherCliente(page);
  await page.getByTestId('sel-modalidade').click(); await page.getByText('Hora corrida', { exact: true }).last().click();
  await page.getByLabel('O que o cliente pediu? *').fill('E2E apontamentos');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click(); await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('topicos').waitFor({ timeout: 15000 });

  // KM: tela inicial enxuta
  await page.getByTestId('topico-km_ini').click(); await page.getByTestId('usar-km-total').click(); await page.getByTestId('painel-km').waitFor({ timeout: 10000 });
  check(await page.getByTestId('km-ini').count() === 0 && await page.getByTestId('km-total').count() === 0, 'KM: campos só aparecem após Apontar KM');
  await page.getByTestId('apontar-km').click();
  check(await page.getByTestId('opt-km-auto').isVisible() && await page.getByTestId('opt-km-total').isVisible(), 'janela com KM automático e KM total');
  await page.getByTestId('opt-km-total').click();
  check(await page.getByTestId('km-ini').count() === 0, 'KM total não pede KM inicial/final');
  check((await page.getByTestId('ap-valor-km').inputValue()) === '2,5', 'valor por KM preenchido pelo cadastro da empresa');
  await page.getByTestId('km-total').fill('40'); check(/R\$\s*100,00/.test(await page.getByTestId('km-calculado').innerText()), 'KM total calcula 40 × 2,50 = 100');
  await page.getByTestId('ap-valor-km').fill('3'); check(/R\$\s*120,00/.test(await page.getByTestId('km-calculado').innerText()), 'valor negociado: 40 × 3,00 = 120');
  await page.getByTestId('salvar-km-total').click(); await page.getByText(/40 km registrados/).waitFor({ timeout: 10000 });
  // segundo deslocamento (automático, pendente) com valor padrão
  await page.getByTestId('apontar-km').click(); await page.getByTestId('opt-km-auto').click();
  check((await page.getByTestId('ap-valor-km').inputValue()) === '2,5', 'valor padrão não foi alterado pelo apontamento anterior');
  await page.getByTestId('km-ini').fill('500');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('foto-km-ini-galeria').click()]); await fc.setFiles({ name: 'painel.png', mimeType: 'image/png', buffer: png });
  await page.getByTestId('foto-km-ini').getByText('Remover foto').waitFor({ timeout: 5000 }); check(true, 'foto do painel anexada (KM inicial)');
  await page.getByTestId('iniciar-desl').click();
  await page.getByTestId('km-banner-pendente').waitFor({ timeout: 10000 }); check(/há \d\d:\d\d:\d\d/.test(await page.getByTestId('km-decorrido').innerText()), 'tempo decorrido do deslocamento'); check(await page.getByTestId('pendente-km').isVisible(), 'ponto pulsante na aba KM');
  await page.getByTestId('topico-diagnostico').click(); check(await page.getByTestId('pendente-km').isVisible(), 'indicador permanece em outros tópicos');
  await page.getByTestId('pendente-km').click(); await page.getByTestId('km-banner-pendente').waitFor();
  await page.getByTestId('finalizar-desl').click(); await page.getByTestId('km-fim').fill('510'); await page.getByTestId('concluir-desl').click();
  await page.getByText(/50 km registrados/).waitFor({ timeout: 10000 });
  check(await page.getByTestId('pendente-km').count() === 0, 'indicador some após o KM final');
  check(/R\$\s*145,00/.test(await page.getByTestId('km-resumo-valor').innerText()), 'total KM: 120 + 25 = 145');

  await page.getByTestId('topico-horas').click(); await page.getByTestId('painel-horas').waitFor();
  await page.getByTestId('apontar-horas').click();
  check(await page.getByTestId('opt-horas-auto').isVisible() && await page.getByTestId('opt-horas-total').isVisible(), 'janela com apontamento automático e horas totais');
  await page.getByTestId('opt-horas-total').click();
  check((await page.getByTestId('ap-valor-hora').inputValue()) === '180', 'valor da hora preenchido pelo cadastro da empresa');
  await page.getByTestId('ap-horas').fill('3'); await page.getByTestId('ap-minutos').fill('30');
  check(/3,5 h × R\$\s*180,00 = R\$\s*630,00/.test(await page.getByTestId('ap-calculado').innerText()), '3 h 30 min = 3,5 h × 180 = R$ 630,00');
  await page.getByTestId('ap-minutos').fill('75'); await page.getByTestId('salvar-horas-total').click(); await page.getByText(/minutos de 0 a 59/).waitFor({ timeout: 5000 }); check(true, 'rejeita 75 minutos');
  await page.getByTestId('ap-minutos').fill('30'); await page.getByTestId('salvar-horas-total').click(); await page.getByTestId('apont-0').waitFor({ timeout: 10000 });
  check(/R\$\s*630,00/.test(await page.getByTestId('horas-resumo-valor').innerText()), 'resumo da mão de obra R$ 630,00');
  // segundo apontamento negociado a R$ 200: 1 h = R$ 200 sem mexer no primeiro
  await page.getByTestId('apontar-horas').click(); await page.getByTestId('opt-horas-total').click();
  check((await page.getByTestId('ap-valor-hora').inputValue()) === '180', 'padrão continua R$ 180');
  await page.getByTestId('ap-horas').fill('1'); await page.getByTestId('ap-minutos').fill('0'); await page.getByTestId('ap-valor-hora').fill('200'); await page.getByTestId('salvar-horas-total').click(); await page.getByTestId('apont-1').waitFor({ timeout: 10000 });
  check(/R\$\s*830,00/.test(await page.getByTestId('horas-resumo-valor').innerText()), 'dois apontamentos: 630 + 200 = 830');
  // editar o segundo para 2 h
  await page.getByTestId('apont-editar-1').click(); await page.getByTestId('ap-horas').fill('2'); await page.getByTestId('salvar-apont-edicao').click();
  await page.getByTestId('horas-resumo-valor').getByText(/1\.030,00/).waitFor({ timeout: 10000 }).catch(() => {}); check(/R\$\s*1\.030,00/.test(await page.getByTestId('horas-resumo-valor').innerText()), 'edição: 630 + 400 = 1.030');

  // Resumo financeiro
  await page.getByTestId('topico-financeiro').click();
  await page.getByTestId('resumo-horas').waitFor({ timeout: 15000 });
  await page.getByTestId('resumo-horas').getByText(/1\.030,00/).waitFor({ timeout: 15000 }).catch(() => {}); console.log('RESUMO', JSON.stringify(await page.getByTestId('resumo-horas').innerText()));
  check(/R\$\s*1\.030,00/.test(await page.getByTestId('resumo-horas').innerText()), 'resumo financeiro: mão de obra R$ 1.030,00');
  check(/R\$\s*145,00/.test(await page.getByTestId('resumo-km').innerText()), 'resumo financeiro: KM R$ 145,00');
  await page.waitForTimeout(2500); await page.reload(); await page.getByTestId('topicos').waitFor({ timeout: 20000 });
  await page.getByTestId('topico-horas').click(); await page.getByTestId('apont-1').waitFor({ timeout: 10000 }); check(/R\$\s*1\.030,00/.test(await page.getByTestId('horas-resumo-valor').innerText()), 'após recarregar, apontamentos recuperados');
  // remover
  await page.getByTestId('apont-remover-1').click(); await page.getByTestId('apont-remover-1').click(); await page.getByTestId('horas-resumo-valor').getByText(/630,00/).waitFor({ timeout: 10000 }).catch(() => {});
  check(/R\$\s*630,00/.test(await page.getByTestId('horas-resumo-valor').innerText()), 'remoção recalcula: R$ 630,00');
  // Mão de obra: um Play já inicia e abre o relógio
  await page.getByTestId('topico-horas').click(); await page.getByTestId('apontar-horas').click(); await page.getByTestId('opt-horas-auto').click();
  await page.getByTestId('cron-minimizar').waitFor({ timeout: 15000 }); check(await page.getByTestId('cron-pausar').isVisible() && await page.getByTestId('cron-encerrar').isVisible(), 'Play inicia e abre o relógio com Pausar/Encerrar');
  await page.getByTestId('cron-pausar').click(); await page.getByTestId('cron-motivo').fill('Teste de pausa'); await page.getByTestId('cron-pausa-confirmar').click(); await page.getByTestId('cron-retomar').waitFor({ timeout: 8000 }); check(true, 'pausar mostra Retomar');
  await page.getByTestId('cron-retomar').click(); await page.getByTestId('cron-pausar').waitFor({ timeout: 8000 });
  await page.getByTestId('cron-minimizar').click(); await page.getByTestId('cron-expandir').waitFor({ timeout: 5000 }); check(await page.getByTestId('cronometro').isVisible(), 'minimizar mantém o cronômetro na O.S.');
  await page.getByTestId('apontar-horas').click(); check(await page.getByTestId('opt-horas-auto').count() === 0, 'sem segundo Play enquanto há apontamento ativo'); await page.getByTestId('folha-fechar').click();
  await page.getByTestId('encerrar-atendimento').click(); await page.getByTestId('resumo-horas').waitFor({ timeout: 15000 }); check(await page.getByTestId('horas-ativo').count() === 0, 'encerrar remove o indicador de apontamento ativo');
  await page.screenshot({ path: '/tmp/relogio-exp.png' }); await page.getByTestId('cron-minimizar').click().catch(() => {}); await page.waitForTimeout(500); await page.screenshot({ path: '/tmp/relogio-min.png' });
  console.log('OK apontamentos');
} finally { await browser.close(); }
