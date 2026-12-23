// Cronômetro: relógio circular, estimativa no resumo, cobrança automática de horas, relógio flutuante global e regra de um cronômetro por técnico.
import { abrir, entrar, check, BASE, escolherCliente, iniciarHoras } from './lib.mjs';
const { browser, page } = await abrir();
const criar = async () => {
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-tipo-negocio').waitFor(); await escolherCliente(page);
  await page.getByTestId('sel-modalidade').click(); await page.getByText('Hora corrida', { exact: true }).last().click();
  await page.getByLabel('O que o cliente pediu? *').fill('E2E cronômetro');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click(); await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('topicos').waitFor({ timeout: 15000 });
  return page.url();
};
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/negocio'); await page.getByRole('button', { name: 'Segmento de atuação' }).click();
  for (const t of ['urbano']) if (await page.getByTestId(`tipo-${t}`).getAttribute('aria-checked') !== 'true') await page.getByTestId(`tipo-${t}`).click();
  await page.getByTestId('segmento-salvar').click(); await page.getByText('Segmento de atuação salvo').waitFor({ timeout: 10000 });
  const url1 = await criar();
  await page.getByTestId('topico-horas').click();
  await iniciarHoras(page); await page.getByTestId('relogio-circular').waitFor({ timeout: 15000 }); check(true, 'relógio circular exibido');
  check(await page.getByTestId('valor-acumulado').isVisible(), 'valor acumulado abaixo do relógio');
  await page.getByTestId('topico-financeiro').click(); await page.waitForTimeout(1500);
  check(await page.getByTestId('resumo-estimativa').count() > 0, 'resumo marca as horas como estimativa em andamento');
  // global: outras páginas
  for (const rota of ['/clientes', '/agenda']) {
    await page.goto(BASE + rota); await page.getByTestId('cronometro-flutuante').waitFor({ timeout: 20000 }); check(true, 'relógio flutuante em ' + rota);
  }
  await page.getByTestId('cron-expandir').click(); await page.getByTestId('cron-pausar').waitFor(); check(true, 'expande ao tocar');
  await page.getByTestId('cron-pausar').click(); await page.getByTestId('cron-retomar').waitFor({ timeout: 10000 }); check(true, 'pausa pelo flutuante');
  await page.getByTestId('cron-retomar').click(); await page.getByTestId('cron-pausar').waitFor({ timeout: 10000 }); check(true, 'retoma pelo flutuante');
  await page.getByTestId('cron-minimizar').click(); await page.getByTestId('cron-tempo').waitFor(); check(true, 'minimizar mantém a contagem visível');
  await page.reload(); await page.getByTestId('cronometro-flutuante').waitFor({ timeout: 20000 }); check(true, 'após recarregar o relógio continua');
  await page.goto(BASE + '/'); await page.getByTestId('cronometro-flutuante').waitFor({ timeout: 20000 }); check((await page.getByTestId('cronometro-flutuante').count()) === 1, 'relógio flutuante também no Início (instância única)');
  await page.getByTestId('cron-expandir').click(); await page.getByTestId('cron-pausar').click(); await page.getByTestId('cron-retomar').waitFor({ timeout: 10000 }); await page.getByTestId('cron-retomar').click(); await page.getByTestId('cron-pausar').waitFor({ timeout: 10000 }); await page.getByTestId('cron-fundo').click({ position: { x: 5, y: 5 } }); await page.getByTestId('cron-expandir').waitFor({ timeout: 5000 }); check(true, 'pausa, retoma e clicar fora minimiza');
  // Uma segunda O.S. não inicia com a primeira ativa
  await criar(); await page.getByTestId('topico-horas').click(); await page.getByTestId('apontar-horas').click(); await page.getByTestId('opt-horas-auto').click(); await page.getByTestId('outro-ativo').waitFor({ timeout: 10000 }); check(true, 'bloqueia segundo cronômetro do mesmo técnico');
  await page.getByTestId('outro-ativo-voltar').click(); await page.waitForURL(url1, { timeout: 10000 }); check(true, 'volta à O.S. anterior');
  await page.getByTestId('topico-horas').click(); await page.getByTestId('encerrar-atendimento').click(); await page.waitForTimeout(2500);
  await page.getByTestId('topico-financeiro').click(); await page.waitForTimeout(1500);
  check(await page.getByTestId('resumo-horas').count() > 0, 'horas entram no resumo financeiro sem lançar serviço manual');
  console.log('OK cronometro');
} catch (e) { console.log('FALHOU', e.message.split('\n').slice(0,3).join(' | '), (e.stack.match(/cronometro.mjs:\d+/)||[])[0]); await page.screenshot({ path: '/tmp/cron-falha.png' }); }
await browser.close();
