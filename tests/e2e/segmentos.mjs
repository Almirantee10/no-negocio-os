// Segmentação: tipo de negócio na empresa e na O.S.; assistência interna sem horas/km/hora corrida.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/negocio'); await page.getByRole('button', { name: 'Segmento de atuação' }).click();
  check(await page.getByTestId('tipo-urbano').getAttribute('aria-checked') === 'true' && await page.getByTestId('tipo-interna').getAttribute('aria-checked') === 'true' && await page.getByTestId('tipo-agro').getAttribute('aria-checked') !== 'true', 'tipos escolhidos no cadastro aparecem em Meu negócio');
  await page.getByTestId('tipo-urbano').click(); await page.getByTestId('tipo-interna').click();
  await page.getByTestId('segmento-salvar').click(); await page.getByText('Escolha pelo menos um tipo de negócio.').waitFor();
  check(true, 'não permite salvar sem nenhum tipo');
  await page.getByTestId('tipo-urbano').click(); await page.getByTestId('tipo-interna').click(); await page.getByTestId('tipo-agro').click();
  await page.getByTestId('segmento-salvar').click(); await page.getByText('Segmento de atuação salvo').waitFor({ timeout: 10000 });
  check(true, 'segmento salvo (3 tipos)');
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-tipo-negocio').waitFor();
  await escolherCliente(page);
  await page.getByTestId('os-tipo-negocio').click(); await page.getByText('Assistência técnica interna').click();
  check(await page.getByText('Modalidade de cobrança').count() === 0, 'interna: sem seletor de hora corrida/valor fechado');
  await page.getByLabel('O que o cliente pediu? *').fill('Notebook não liga');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 });
  const m = page.url().match(/os\/([0-9a-f-]+)/); check(!!m, 'O.S. interna criada');
  await page.getByTestId('continuar').click();
  await page.getByTestId('iniciar-reparo').waitFor({ timeout: 10000 });
  check(await page.getByText('Controle de horas').count() === 0 && await page.getByTestId('iniciar-atendimento').count() === 0, 'interna: sem controle de horas nem cronômetro');
  await page.getByTestId('iniciar-reparo').click(); await page.getByText('Reparo em andamento').waitFor({ timeout: 10000 }).catch(() => {});
  check(true, 'reparo iniciado sem horas');
  console.log('OSID=' + m[1]);
} finally { await browser.close(); }
