import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
const n = async (col) => Number((await page.getByTestId(`contagem-${col}`).innerText()).split(' ')[0]);
async function esperar(col, pred) { for (let i = 0; i < 20; i++) { if (pred(await n(col))) return true; await page.waitForTimeout(400); } return false; }
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova'); await escolherCliente(page); await page.getByTestId('os-desc').fill('E2E arrastar'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  const num = Number((await page.getByText(/^O\.S\. #\d+/).first().innerText()).match(/#(\d+)/)[1]);
  await page.goto(BASE + '/os'); await page.getByTestId(`cartao-${num}`).waitFor({ timeout: 20000 });
  const antes = await n('agendadas');
  await page.setViewportSize({ width: 1700, height: 900 }); await page.waitForTimeout(800);
  await page.getByTestId(`cartao-${num}`).dragTo(page.getByTestId('coluna-agendadas'));
  check(await esperar('agendadas', (v) => v === antes + 1), 'arrastar com o mouse move a O.S. de coluna e salva no banco');
  await page.reload(); await page.getByTestId('quadro').waitFor({ timeout: 20000 });
  check(await esperar('agendadas', (v) => v >= 1), 'posição persiste após recarregar');
} finally { await browser.close(); }
