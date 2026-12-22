// Administrador + 1 técnico (criado por SQL): seletor com o administrador, "Atribuir a mim", notificação e isolamento do técnico.
import { abrir, entrar, check, BASE, escolherCliente, chromium } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova'); await escolherCliente(page);
  await page.getByTestId('sel-tecnico').waitFor({ timeout: 10000 }); check(true, 'com equipe aparece o seletor de técnico responsável');
  await page.getByTestId('sel-tecnico').click();
  await page.getByText('Carlos E2E (você)').first().waitFor({ timeout: 5000 }); check(true, 'administrador aparece automaticamente na lista (você)');
  await page.getByText('Téo Técnico').first().click();
  await page.getByTestId('atribuir-a-mim').waitFor({ timeout: 5000 }); check(true, 'botão Atribuir a mim aparece quando o responsável é outro');
  await page.getByTestId('os-desc').fill('E2E atribuída ao técnico');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 }); check(true, 'O.S. criada para outro técnico');

  await page.goto(BASE + '/os/nova'); await escolherCliente(page);
  await page.getByTestId('sel-tecnico').click(); await page.getByText('Téo Técnico').first().click();
  await page.getByTestId('atribuir-a-mim').click(); await page.getByTestId('atribuir-a-mim').waitFor({ state: 'detached', timeout: 5000 }); check(true, 'Atribuir a mim volta o responsável para o administrador');

  // equipe: 1 de 3 usados; desativar libera vaga
  await page.goto(BASE + '/equipe'); await page.getByText(/Técnicos adicionais: 1 de 3 · 2 vagas livres/).waitFor({ timeout: 15000 }); check(true, 'vagas: 1 de 3 usadas (administrador não conta)');
  await page.getByRole('button', { name: 'Desativar' }).click(); await page.getByText(/Téo Técnico desativado/).waitFor({ timeout: 10000 });
  await page.getByText(/Técnicos adicionais: 0 de 3/).waitFor({ timeout: 10000 }); check(true, 'desativar preserva histórico e libera vaga');
  await page.getByRole('button', { name: 'Reativar' }).click(); await page.getByText(/Téo Técnico reativado/).waitFor({ timeout: 10000 }); check(true, 'reativar');
  await page.getByTestId('editar-Téo Técnico').click(); await page.getByRole('button', { name: 'Criar O.S.' }).click(); await page.getByTestId('edit-salvar').click();
  await page.getByText('Dados salvos.').waitFor({ timeout: 10000 }); check(true, 'permissão extra salva');

  // técnico entra: vê só a própria O.S., sem financeiro nem equipe
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p2 = await ctx2.newPage();
  await p2.goto(BASE + '/entrar'); await p2.getByLabel('E-mail').fill('tecnico.e2e@example.com'); await p2.getByLabel('Senha').fill('Senha12345'); await p2.getByRole('button', { name: 'Entrar' }).click();
  await p2.getByText('Olá,').waitFor({ timeout: 20000 });
  check((await p2.getByTestId('alternar-modo').count()) === 0, 'técnico não vê a alternância de gestão');
  await p2.getByTestId('painel-meu-trabalho').waitFor({ timeout: 10000 });
  await p2.getByText(/Nova O\.S\. #\d+/).first().waitFor({ timeout: 20000 }); check(true, 'técnico recebeu notificação da nova O.S.');
  await p2.goto(BASE + '/os'); await p2.getByText('E2E atribuída ao técnico').first().waitFor({ timeout: 15000 }); check(true, 'técnico vê a O.S. atribuída a ele');
  check((await p2.getByText('E2E equipe responsável automático').count()) === 0, 'técnico NÃO vê O.S. de outro profissional');
  await p2.goto(BASE + '/equipe'); await p2.getByText('Você não tem permissão para gerenciar a equipe.').waitFor({ timeout: 10000 }); check(true, 'técnico sem acesso a Minha equipe');
  await p2.goto(BASE + '/financeiro'); await p2.waitForTimeout(1500);
  check((await p2.getByText('Contas a receber', { exact: true }).count()) === 0, 'técnico sem financeiro');
  console.log('EQUIPE-TIME OK');
} catch (e) { console.log('ERRO', e.message); process.exitCode = 1; await page.screenshot({ path: '/tmp/equipe-time-erro.png' }); } finally { await browser.close(); }
