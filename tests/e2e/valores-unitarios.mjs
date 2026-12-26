// Valor da hora e do km: persistem ao trocar de tópico/recarregar e alimentam o resumo (Total KM × valor do KM, Total horas × valor da hora).
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/negocio'); await page.getByRole('button', { name: 'Segmento de atuação' }).click();
  if (await page.getByTestId('tipo-urbano').getAttribute('aria-checked') !== 'true') await page.getByTestId('tipo-urbano').click();
  await page.getByTestId('segmento-salvar').click(); await page.getByText('Segmento de atuação salvo').waitFor({ timeout: 10000 });
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-tipo-negocio').waitFor(); await escolherCliente(page);
  await page.getByTestId('sel-modalidade').click(); await page.getByText('Hora corrida', { exact: true }).last().click();
  await page.getByLabel('O que o cliente pediu? *').fill('E2E valores');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click(); await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('topicos').waitFor({ timeout: 15000 });
  await page.getByTestId('topico-horas').click(); await page.getByTestId('valor-hora-topico').fill('150');
  await page.getByTestId('topico-pecas').click(); // sai SEM tirar o foco do campo
  await page.waitForTimeout(1500); await page.getByTestId('topico-horas').click();
  check((await page.getByTestId('valor-hora-topico').inputValue()) === '150', 'valor da hora continua após trocar de tópico');
  await page.getByTestId('topico-km_fim').click(); await page.getByTestId('valor-km').fill('2,5'); await page.waitForTimeout(1200);
  await page.getByTestId('topico-km_ini').click(); await page.getByTestId('km-ini').fill('1000'); await page.getByTestId('salvar-km-inicial').click();
  await page.getByTestId('topico-km_fim').click(); await page.getByTestId('km-fim').fill('1040'); await page.getByTestId('salvar-km-final').click();
  await page.getByTestId('topico-km_fim').click(); await page.getByText(/40 km registrados/).waitFor({ timeout: 10000 });
  await page.getByTestId('topico-financeiro').click();
  await page.getByText(/40 km × R\$ 2,50/).waitFor({ timeout: 15000 }); check(true, 'resumo: 40 km × R$ 2,50');
  check(/R\$\s*100,00/.test(await page.getByTestId('resumo-km').innerText()), 'resumo: deslocamento R$ 100,00');
  check(/0 h × R\$ 150,00/.test(await page.getByTestId('resumo-horas').innerText()), 'resumo: horas com valor da hora');
  await page.reload(); await page.getByTestId('topicos').waitFor({ timeout: 20000 });
  await page.getByTestId('topico-horas').click(); check((await page.getByTestId('valor-hora-topico').inputValue()) === '150', 'valor da hora persiste após recarregar');
  await page.getByTestId('topico-km_fim').click(); check((await page.getByTestId('valor-km').inputValue()) === '2,5', 'valor do km persiste após recarregar');
  console.log('OK valores');
} catch (e) { console.log('FALHOU', e.message.split('\n').slice(0, 2).join(' | '), (e.stack.match(/valores-unitarios.mjs:\d+/) || [])[0]); await page.screenshot({ path: '/tmp/valores-falha.png' }); }
await browser.close();
