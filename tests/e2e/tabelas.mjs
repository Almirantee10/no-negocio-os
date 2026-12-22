// Computador (1366 px): tabelas ordenáveis, painel lateral e navegação; celular continua em cartões.
import { chromium, BASE, USER, check, escolherCliente } from './lib.mjs';
const b = await chromium.launch();
try {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 800 } }); const p = await ctx.newPage();
  await p.goto(BASE + '/entrar'); await p.getByLabel('E-mail ou login').fill(USER.email); await p.getByLabel('Senha').fill(USER.senha); await p.getByRole('button', { name: 'Entrar' }).click(); await p.getByText('Olá,').waitFor({ timeout: 25000 });
  // duas O.S. para testar ordenação
  for (const d of ['Zebra E2E tabela', 'Alfa E2E tabela']) { await p.goto(BASE + '/os/nova'); await p.getByTestId('os-desc').waitFor({ timeout: 15000 }); await escolherCliente(p); await p.getByTestId('os-desc').fill(d); await p.getByRole('button', { name: 'Abrir O.S.' }).click(); await p.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); }
  await p.goto(BASE + '/os'); await p.getByRole('button', { name: 'Lista', exact: true }).click(); await p.getByTestId('tabela-os').waitFor({ timeout: 15000 });
  check(true, 'lista de O.S. no computador é uma tabela');
  const nums = async () => (await p.locator('[data-testid^="linha-"]').allInnerTexts()).map((x) => Number((x.match(/#(\d+)/) ?? [])[1]));
  let n = await nums(); check(n.length >= 2 && n[0] > n[1], 'ordenada por número, mais recente primeiro');
  await p.getByTestId('col-numero').click(); n = await nums(); check(n[0] < n[n.length - 1], 'clique no cabeçalho inverte a ordem');
  await p.getByTestId('col-descricao').count(); 
  await p.locator('[data-testid^="linha-"]').first().click(); await p.getByTestId('painel-lateral').waitFor({ timeout: 5000 }); check(true, 'clicar na linha abre o painel lateral');
  await p.getByTestId('painel-abrir').click(); await p.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); check(true, 'botão do painel abre a O.S.');
  await p.goto(BASE + '/clientes'); await p.getByTestId('tabela-clientes').waitFor({ timeout: 15000 }); check(await p.getByText('E2E João Silva').first().isVisible(), 'clientes em tabela');
  await p.locator('[data-testid^="linha-"]').first().click(); await p.getByTestId('painel-lateral').waitFor(); check(true, 'painel lateral do cliente');
  await p.goto(BASE + '/orcamentos'); await p.getByTestId('tabela-orcamentos').waitFor({ timeout: 15000 }); check(true, 'orçamentos em tabela');
  await p.locator('[data-testid^="linha-"]').first().click(); await p.waitForURL(/\/orcamentos\/[0-9a-f-]{20,}/, { timeout: 15000 }); check(true, 'linha do orçamento abre o orçamento');
  const m = await (await b.newContext({ viewport: { width: 390, height: 800 } })).newPage();
  await m.goto(BASE + '/entrar'); await m.getByLabel('E-mail ou login').fill(USER.email); await m.getByLabel('Senha').fill(USER.senha); await m.getByRole('button', { name: 'Entrar' }).click(); await m.getByText('Olá,').waitFor({ timeout: 25000 });
  await m.goto(BASE + '/clientes'); await m.getByText('E2E João Silva').first().waitFor({ timeout: 15000 }); check(await m.getByTestId('tabela-clientes').count() === 0, 'celular continua com cartões');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await b.close(); }
