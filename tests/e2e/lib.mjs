import { createRequire } from 'module';
const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
export const BASE = process.env.E2E_BASE ?? 'http://localhost:8081';
export const USER = { email: 'e2e.teste@example.com', senha: 'Senha12345' };
export async function abrir() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  return { browser, page };
}
export async function entrar(page) {
  await page.goto(BASE + '/entrar');
  await page.getByLabel('E-mail').fill(USER.email);
  await page.getByLabel('Senha').fill(USER.senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
}
export function check(cond, msg) { if (!cond) { console.log('FALHOU:', msg); process.exitCode = 1; throw new Error(msg); } console.log('ok  -', msg); }

// Percorre o passo a passo da O.S. aberta (a partir da etapa 1) até finalizar. Usado pelos testes que precisam de uma O.S. concluída.
export async function assinarEm(pg, titulo) {
  const bs = pg.getByRole('button', { name: /Abrir área de assinatura|Refazer assinatura/ });
  await (titulo.includes('técnico') ? bs.last() : bs.first()).click();
  const c = pg.getByTestId(`canvas-${titulo}`); await c.waitFor(); await pg.waitForTimeout(900); const b = await c.boundingBox();
  await pg.mouse.move(b.x + 20, b.y + 20); await pg.mouse.down();
  for (let i = 1; i <= 8; i++) await pg.mouse.move(b.x + 20 + i * 15, b.y + 20 + (i % 3) * 15);
  await pg.mouse.up(); await pg.getByRole('button', { name: 'Confirmar assinatura' }).click();
}
export async function concluirNoFluxo(page, { item, valor, parcelas = '1', ate }) {
  const cont = () => page.getByTestId('continuar').click();
  await page.getByTestId('stepper').waitFor({ timeout: 15000 });
  await cont(); await page.getByText('Etapa 2 de 9').waitFor();
  await page.getByTestId('iniciar-atendimento').click(); await page.getByText('Etapa 3 de 9').waitFor({ timeout: 15000 }); await page.getByText('Tempo trabalhado').waitFor({ timeout: 15000 });
  await cont(); await page.getByText('Etapa 4 de 9').waitFor();
  await page.getByTestId('f-diagnostico').fill('Diagnóstico E2E'); await page.getByTestId('f-servico').fill('Serviço E2E');
  await page.getByRole('button', { name: '+ Item avulso' }).click();
  await page.getByLabel('Descrição').last().fill(item); await page.getByLabel('Valor unitário (R$)').last().fill(valor);
  await page.getByText(/Salvo automaticamente/).waitFor({ timeout: 15000 });
  await cont(); await page.getByText('Etapa 5 de 9').waitFor(); await cont(); await page.getByText('Etapa 6 de 9').waitFor();
  await page.getByTestId('encerrar-atendimento').click(); await page.getByTestId('resumo-horas').waitFor({ timeout: 15000 });
  await cont(); await page.getByText('Etapa 7 de 9').waitFor(); await cont(); await page.getByText('Etapa 8 de 9').waitFor();
  if (ate === 8) return;
  await assinarEm(page, 'Assinatura do cliente'); await page.getByText(/Cliente assinou em/).waitFor({ timeout: 15000 });
  await assinarEm(page, 'Assinatura do técnico'); await page.getByText(/Técnico assinou em/).waitFor({ timeout: 15000 });
  await cont(); await page.getByText('Etapa 9 de 9').waitFor();
  await page.getByLabel('Número de parcelas').fill(parcelas);
  await page.getByRole('button', { name: 'Finalizar O.S.' }).click();
  await page.getByText('O.S. finalizada').waitFor({ timeout: 20000 });
}

export async function escolherCliente(page, nome = 'E2E João Silva') {
  await page.getByTestId('busca-cliente').click();
  await page.getByLabel('Pesquisar').fill(nome.split(' ')[0] + ' ' + nome.split(' ')[1]);
  await page.getByRole('button', { name: nome, exact: true }).click();
}

// Liga/desliga "Usar contas a pagar e despesas" pela própria tela de configuração.
export async function definirDespesas(page, ligado) {
  await page.goto(BASE + '/negocio/atendimento');
  const chip = page.getByText('Usar contas a pagar e despesas (opcional)').first(); await chip.waitFor({ timeout: 15000 });
  const atual = (await chip.innerText()).startsWith('✔');
  if (atual !== ligado) { await chip.click(); await page.getByTestId('cfg-salvar').click(); await page.getByText('Preferências salvas.').waitFor({ timeout: 15000 }); }
}
