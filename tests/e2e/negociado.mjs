// Modalidades separadas + valor final negociado (desconto/acréscimo automáticos, restaurar, histórico, troca de modalidade).
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
const criar = async (mod) => {
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-tipo-negocio').waitFor(); await escolherCliente(page);
  await page.getByTestId('sel-modalidade').click(); await page.getByText(mod, { exact: true }).last().click();
  await page.getByLabel('O que o cliente pediu? *').fill('E2E negociado');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click(); await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('topicos').waitFor({ timeout: 15000 });
};
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/negocio'); await page.getByRole('button', { name: 'Segmento de atuação' }).click();
  if (await page.getByTestId('tipo-urbano').getAttribute('aria-checked') !== 'true') await page.getByTestId('tipo-urbano').click();
  await page.getByTestId('segmento-salvar').click().catch(() => {}); await page.waitForTimeout(1500);
  // Valor fechado: só Serviços, sem KM/horas
  await criar('Valor fechado');
  check(await page.getByTestId('topico-servicos').count() === 1 && await page.getByTestId('topico-km_ini').count() === 0 && await page.getByTestId('topico-horas').count() === 0, 'valor fechado: Serviços, sem KM nem Mão de obra');
  await page.getByTestId('topico-servicos').click(); await page.getByRole('button', { name: '+ Adicionar serviço' }).click();
  await page.getByLabel('Descrição').last().fill('Revisão'); await page.getByLabel('Valor unitário (R$)').last().fill('1200');
  await page.getByTestId('topico-pecas').click(); await page.getByRole('button', { name: /Adicionar (peça|material)/ }).first().click().catch(() => {});
  await page.getByTestId('topico-financeiro').click();
  await page.getByTestId('valor-negociado').fill('1000'); await page.getByTestId('negociado-diferenca').waitFor();
  check((await page.getByTestId('negociado-diferenca').innerText()).includes('Desconto automático: R$ 200,00'), 'desconto automático de R$ 200');
  check((await page.getByTestId('resumo-total').innerText()).includes('1.000,00'), 'total = valor negociado');
  await page.getByTestId('valor-negociado').fill('1300');
  await page.getByText('Acréscimo automático: R$ 100,00').waitFor({ timeout: 5000 }); check(true, 'acréscimo automático de R$ 100');
  await page.waitForTimeout(2500); await page.reload(); await page.getByTestId('topicos').waitFor({ timeout: 15000 }); await page.getByTestId('topico-financeiro').click();
  check(await page.getByTestId('valor-negociado').inputValue() === '1300', 'valor negociado persiste após recarregar');
  await page.getByTestId('historico-ajustes').waitFor({ timeout: 8000 }); check(true, 'histórico de ajustes exibido');
  await page.getByTestId('negociado-restaurar').click(); await page.waitForTimeout(500);
  check((await page.getByTestId('resumo-total').innerText()).includes('1.200,00'), 'restaurar volta ao valor calculado');
  // Troca de modalidade (sem registros de horas/km): Hora e KM esconde Serviços? há serviço lançado, então permanece
  await page.getByTestId('topico-cadastro').click(); await page.getByTestId('modalidade-hora_corrida').click();
  await page.getByTestId('aviso-modalidade').waitFor({ timeout: 5000 }); check(true, 'aviso ao trocar modalidade com serviços lançados');
  await page.getByTestId('confirmar-modalidade').click(); await page.getByTestId('topico-km_ini').waitFor({ timeout: 8000 }); check(true, 'Hora e KM mostra KM e Mão de obra após a troca');
  // Hora e KM novo: sem aba Serviços
  await criar('Hora corrida');
  check(await page.getByTestId('topico-servicos').count() === 0 && await page.getByTestId('topico-km_ini').count() === 1 && await page.getByTestId('topico-horas').count() === 1, 'hora e KM: sem Serviços, com KM e Mão de obra');
  console.log('OK negociado');
} catch (e) { console.log('FALHOU', String(e).slice(0, 300)); process.exitCode = 1; } finally { await browser.close(); }
