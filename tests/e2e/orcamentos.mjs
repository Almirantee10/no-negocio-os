import { abrir, entrar, check, BASE, chromium } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.getByText('Mais', { exact: true }).click(); await page.getByText('Orçamentos', { exact: true }).click();
  await page.getByRole('button', { name: '+ Novo orçamento' }).click();
  await page.getByRole('button', { name: 'Salvar orçamento' }).click();
  check(await page.getByText('Escolha o cliente.').isVisible(), 'valida cliente obrigatorio');
  await page.getByLabel('Cliente *').fill('E2E João');
  await page.getByText('E2E João Silva').first().click();
  await page.getByRole('button', { name: 'Salvar orçamento' }).click();
  check(await page.getByText('Adicione pelo menos um item com descrição.').isVisible(), 'valida itens');
  await page.getByRole('button', { name: '+ Item avulso' }).click();
  await page.getByLabel('Descrição', { exact: true }).last().fill('Limpeza de 2 aparelhos');
  await page.getByLabel('Valor unitário (R$)').fill('150');
  await page.getByLabel('Qtd').fill('2');
  await page.getByLabel('Desconto (R$)').fill('10');
  check(await page.getByText('Total: R$ 290,00').isVisible(), 'total calculado ao vivo (2x150-10)');
  await page.getByRole('button', { name: 'Salvar orçamento' }).click();
  await page.getByText(/Orçamento #\d+/).first().waitFor({ timeout: 20000 });
  check(true, 'orcamento salvo');
  await page.getByRole('button', { name: 'Enviar ao cliente' }).click();
  const linkEl = page.getByText(/\/p\/[0-9a-f]{64}/);
  await linkEl.waitFor({ timeout: 20000 });
  const link = (await linkEl.textContent()).trim();
  check(link.includes('/p/'), 'link do portal gerado');
  // cliente abre o link em contexto anonimo
  const ctx2 = await browser.newContext(); const p2 = await ctx2.newPage();
  await p2.goto(link);
  await p2.getByText('Total R$ 290,00').waitFor({ timeout: 20000 });
  check(true, 'portal mostra o orcamento sem login');
  await p2.getByRole('button', { name: 'Aprovar orçamento' }).click();
  check(await p2.getByText('Informe seu nome para confirmar.').isVisible(), 'portal exige nome');
  await p2.getByLabel('Seu nome').fill('João Silva');
  await p2.getByRole('button', { name: 'Aprovar orçamento' }).click();
  await p2.getByText('Orçamento aprovado. Obrigado!').waitFor({ timeout: 20000 });
  check(true, 'cliente aprovou pelo link');
  const p3 = await ctx2.newPage(); await p3.goto(BASE + '/p/' + 'a'.repeat(64));
  await p3.getByText('Link indisponível').waitFor({ timeout: 20000 });
  check(true, 'token invalido => link indisponivel');
  // dono ve aprovado e converte
  await page.reload(); await page.getByText(/Aprovado em/).waitFor({ timeout: 20000 });
  check(true, 'app mostra aprovado com data e versao');
} finally { await browser.close(); }
