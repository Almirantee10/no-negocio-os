import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
const sufixo = Date.now().toString().slice(-8);
const zap = '119' + sufixo; // 11 digitos
try {
  await entrar(page);
  await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.getByText('Mais', { exact: true }).click();
  await page.getByText('Clientes e equipamentos', { exact: true }).click();
  await page.getByRole('button', { name: '+ Novo cliente' }).click();
  await page.getByRole('button', { name: 'Salvar cliente' }).click();
  check(await page.getByText('Informe o nome do cliente').isVisible(), 'valida nome obrigatorio');
  await page.getByLabel('Nome ou razão social *').fill('E2E João Silva');
  await page.getByLabel('WhatsApp').fill(zap);
  await page.getByRole('button', { name: 'Salvar cliente' }).click();
  await page.getByText('E2E João Silva').first().waitFor({ timeout: 15000 });
  check(true, 'cliente salvo e detalhe aberto');
  await page.getByRole('button', { name: '+ Equipamento' }).click();
  await page.getByTestId('neq-categoria').click(); await page.getByText('Eletrodomésticos', { exact: true }).last().click();
  await page.getByTestId('neq-tipo').click(); await page.getByText('Ar-condicionado', { exact: true }).last().click();
  await page.getByTestId('neq-ident').fill('Split 12000 BTU');
  await page.getByTestId('neq-salvar').click();
  await page.getByText('Split 12000 BTU').waitFor({ timeout: 15000 });
  check(true, 'equipamento salvo');
  // duplicado
  await page.goto(BASE); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.getByText('Mais', { exact: true }).click(); await page.getByText('Clientes e equipamentos', { exact: true }).click();
  await page.getByRole('button', { name: '+ Novo cliente' }).click();
  await page.getByLabel('Nome ou razão social *').fill('E2E Outro Nome');
  await page.getByLabel('WhatsApp').fill(zap);
  await page.getByRole('button', { name: 'Salvar cliente' }).click();
  await page.getByText('Já existe um cliente').waitFor({ timeout: 15000 });
  check(await page.getByRole('button', { name: /Abrir cliente existente/ }).isVisible(), 'duplicidade detectada com atalho');
} finally { await browser.close(); }
