import { abrir, entrar, BASE } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page);
  await page.getByText('Vamos configurar sua empresa').waitFor();
  for (const t of ['urbano', 'interna', 'agro']) { const l = page.getByTestId('tipo-' + t); if (await l.count()) await l.click(); }
  await page.getByLabel('Nome da empresa ou do seu trabalho *').fill('Alfa Assistência Técnica');
  await page.getByLabel('Nome do responsável *').fill('Eduardo Martins');
  await page.getByRole('button', { name: 'Concluir e começar' }).click();
  await page.getByText(/Olá, Eduardo/).waitFor({ timeout: 25000 }); console.log('empresa criada');
} finally { await browser.close(); }
