import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await page.goto(BASE + '/entrar');
  await page.getByRole('button', { name: 'Criar minha conta' }).click();
  await page.getByRole('button', { name: 'Criar conta' }).click();
  check(await page.getByText('Informe um e-mail válido').isVisible(), 'cadastro valida e-mail');
  await page.goto(BASE + '/entrar'); await entrar(page);
  await page.getByText('Vamos configurar sua empresa').waitFor();
  check(true, 'usuario sem empresa cai no onboarding');
  await page.getByRole('button', { name: 'Concluir e começar' }).click();
  check(await page.getByText('Escolha pelo menos um tipo de negócio.').isVisible(), 'onboarding exige tipo de negócio');
  await page.getByTestId('tipo-urbano').click(); await page.getByTestId('tipo-interna').click();
  await page.getByRole('button', { name: 'Concluir e começar' }).click();
  check(await page.getByText('Informe o nome da empresa').isVisible(), 'onboarding valida nome');
  await page.getByLabel('Nome da empresa *').fill('E2E Frio Bom');
  await page.getByLabel('Nome do responsável *').fill('Carlos E2E');
  await page.getByTestId('principal-Celulares').click();
  await page.getByText('Elétrica', { exact: true }).click();
  await page.getByLabel('CPF ou CNPJ (opcional)').fill('123');
  await page.getByRole('button', { name: 'Concluir e começar' }).click();
  check(await page.getByText('CPF ou CNPJ inválido').isVisible(), 'onboarding valida documento');
  await page.getByLabel('CPF ou CNPJ (opcional)').fill('');
  await page.getByRole('button', { name: 'Concluir e começar' }).click();
  await page.getByText('Olá, Carlos E2E').waitFor({ timeout: 20000 });
  check(true, 'empresa criada e usuario no Inicio');
} finally { await browser.close(); }
