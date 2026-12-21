import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
const dia = new Date(Date.now() + (3 + Math.floor(Math.random() * 300)) * 86400000 + 5 * 3600000).toISOString().slice(0, 10);
async function novaOs(txt) {
  await page.goto(BASE + '/os/nova');
  await page.getByTestId('busca-cliente').fill('E2E João');
  await page.getByText('E2E João Silva').first().click();
  await page.getByTestId('os-desc').fill(txt);
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  return (await page.getByText(/^O\.S\. #\d+/).first().textContent()).match(/#(\d+)/)[1];
}
async function agendar(num, hora) {
  await page.goto(BASE + '/agenda'); await page.getByText('Agenda', { exact: true }).first().waitFor();
  await page.getByRole('button', { name: '+ Agendar atendimento' }).click();
  await page.getByText(new RegExp(`^#${num} `)).click();
  await page.getByLabel('Data (AAAA-MM-DD)').fill(dia);
  await page.getByLabel('Hora (HH:MM)').fill(hora);
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
}
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  const a = await novaOs('E2E agenda A'); const b = await novaOs('E2E agenda B');
  await agendar(a, '09:00');
  await page.getByText('Atendimento agendado.').waitFor({ timeout: 15000 });
  check(true, 'agendamento criado');
  await agendar(b, '09:30');
  await page.getByText('já tem um atendimento nesse horário').waitFor({ timeout: 15000 });
  check(true, 'conflito de horario com mensagem legivel');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: '+ Agendar atendimento' }).click();
  await page.getByText(new RegExp(`^#${b} `)).click();
  await page.getByLabel('Data (AAAA-MM-DD)').fill(dia); await page.getByLabel('Hora (HH:MM)').fill('11:00');
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await page.getByText('Atendimento agendado.').waitFor({ timeout: 15000 });
  check(true, 'horario livre aceito');
  await page.getByText('Semana', { exact: true }).click();
  await page.getByText(/2 atendimento\(s\)|1 atendimento\(s\)/).first().waitFor({ timeout: 10000 });
  check(true, 'visao semana lista atendimentos');
  await page.getByText('Mês', { exact: true }).click();
  await page.getByText(/atendimento\(s\)/).first().waitFor({ timeout: 10000 });
  check(true, 'visao mes lista atendimentos');
} finally { await browser.close(); }
