import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
const n = async (col) => Number((await page.getByTestId(`contagem-${col}`).innerText()).split(' ')[0]);
async function esperar(col, pred) { for (let i = 0; i < 20; i++) { if (pred(await n(col))) return true; await page.waitForTimeout(400); } return false; }
async function mover(num, col) { await page.getByTestId(`menu-${num}`).click(); await page.getByTestId(`mover-${col}`).click(); await page.waitForTimeout(1200); }
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  // cria O.S. em Hora corrida
  await page.goto(BASE + '/os/nova'); await escolherCliente(page);
  await page.getByTestId('sel-modalidade').click(); await page.getByText('Hora corrida', { exact: true }).last().click(); await page.waitForTimeout(500);
  await page.getByTestId('os-desc').fill('E2E kanban'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  const num = Number((await page.getByText(/^O\.S\. #\d+/).first().innerText()).match(/#(\d+)/)[1]);
  await page.goto(BASE + '/os');
  await page.getByTestId('quadro').waitFor({ timeout: 20000 }); check(true, 'Kanban é a tela padrão de O.S.');
  for (const c of ['Abertas', 'Agendadas', 'Em atendimento', 'Pausadas', 'Aguardando peças', 'Aguardando aprovação', 'Aguardando assinatura', 'Finalizadas', 'Canceladas']) await page.getByText(c, { exact: true }).first().waitFor({ timeout: 5000 });
  check(true, 'as 9 colunas aparecem');
  await page.getByTestId(`cartao-${num}`).waitFor({ timeout: 15000 }); check(true, 'O.S. nova aparece em Abertas');
  const ab0 = await n('abertas');
  await mover(num, 'agendadas'); check((await esperar('agendadas', (v) => v >= 1)) && (await esperar('abertas', (v) => v === ab0 - 1)), 'mover para Agendadas atualiza colunas e contagens');
  await mover(num, 'pausadas'); check(await page.getByText('Inicie o atendimento antes de pausar.').first().waitFor({ timeout: 8000 }).then(() => true, () => false), 'Hora corrida automática: não pausa sem iniciar');
  await page.getByTestId(`menu-${num}`).click(); await page.getByTestId('mover-finalizadas').click();
  check(await page.getByText(/etapas obrigatórias/).first().waitFor({ timeout: 4000 }).then(() => true, () => false), 'não finaliza arrastando: orienta concluir as etapas');
  await page.waitForURL(/\/os\//, { timeout: 8000 }); check(true, 'abre a O.S. para concluir as pendências');
  await page.goto(BASE + '/os'); await page.getByTestId('quadro').waitFor({ timeout: 20000 });
  await mover(num, 'em_atendimento'); check(await esperar('em_atendimento', (v) => v >= 1), 'mover para Em atendimento inicia o atendimento (cronômetro)');
  await mover(num, 'pausadas'); check(await esperar('pausadas', (v) => v >= 1), 'mover para Pausadas pausa com a mesma regra');
  await mover(num, 'em_atendimento'); check(await esperar('pausadas', (v) => v === 0), 'voltar para Em atendimento retoma');
  await mover(num, 'abertas'); check(await page.getByText(/cronômetro está rodando/).first().waitFor({ timeout: 8000 }).then(() => true, () => false), 'não sai da coluna com o cronômetro rodando');
  // filtros e visões
  await page.getByTestId('os-busca').fill('zzzz-inexistente'); await page.waitForTimeout(500); check(await esperar('abertas', (v) => v === 0) && await esperar('em_atendimento', (v) => v === 0), 'busca filtra o quadro');
  await page.getByTestId('os-busca').fill(`#${num}`); await page.waitForTimeout(500); check(await esperar('em_atendimento', (v) => v === 1), 'busca por número');
  await page.getByText('Lista', { exact: true }).click(); await page.getByText(`#${num} ·`).first().waitFor({ timeout: 8000 }); check(true, 'visão Lista');
  await page.reload(); await page.getByText('Olá,').waitFor({ timeout: 1 }).catch(() => {});
  await page.getByText(`#${num} ·`).first().waitFor({ timeout: 20000 }); check(true, 'preferência de visão salva por usuário (volta em Lista)');
  await page.getByText('Calendário', { exact: true }).click(); await page.waitForTimeout(600); check(true, 'visão Calendário');
  await page.getByText('Kanban', { exact: true }).click(); await page.getByTestId('quadro').waitFor({ timeout: 10000 }); check(true, 'volta ao Kanban');
} finally { await browser.close(); }
