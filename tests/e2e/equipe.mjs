// Profissional autônomo (administrador sozinho): ele também é técnico, alterna visões e gerencia a equipe.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.getByTestId('alternar-modo').waitFor({ timeout: 10000 }); check(true, 'administrador vê alternância de visões');
  await page.getByRole('button', { name: 'Meu trabalho' }).click();
  await page.getByTestId('painel-meu-trabalho').waitFor({ timeout: 10000 });
  await page.getByText('Atendimentos de hoje').waitFor(); await page.getByText('Minhas pendências').waitFor(); await page.getByTestId('notificacoes').waitFor();
  check(true, 'painel Meu trabalho com atendimentos, pendências e notificações');
  const abertasAntes = Number((await page.getByTestId('mt-abertas').innerText()).trim());

  // nova O.S.: sozinho, sem seletor de técnico; ele mesmo é o responsável
  await page.goto(BASE + '/os/nova'); await escolherCliente(page);
  check((await page.getByTestId('sel-tecnico').count()) === 0, 'sozinho: responsável automático (sem seletor)');
  await page.getByTestId('os-desc').fill('E2E equipe responsável automático');
  await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  await page.goto(BASE + '/'); await page.getByRole('button', { name: 'Meu trabalho' }).click();
  let ok = false; for (let i = 0; i < 20 && !ok; i++) { ok = Number((await page.getByTestId('mt-abertas').innerText()).trim()) === abertasAntes + 1; if (!ok) await page.waitForTimeout(500); }
  check(ok, 'a O.S. criada aparece em "Minhas O.S. abertas" do administrador');

  // modo Meu trabalho: lista já filtrada em "Minhas O.S."
  await page.goto(BASE + '/os'); await page.getByText('Minhas O.S.', { exact: true }).first().waitFor({ timeout: 10000 });
  await page.getByText('E2E equipe responsável automático').first().waitFor({ timeout: 15000 }); check(true, 'minhas O.S. incluem a recém-criada');

  // Gestão do negócio: financeiro e equipe no menu
  await page.goto(BASE + '/'); await page.getByRole('button', { name: 'Gestão do negócio' }).click();
  await page.getByTestId('tab-mais').click(); await page.getByText('Minha equipe').first().waitFor({ timeout: 10000 }); check(true, 'menu Gestão mostra Minha equipe');
  await page.getByText('Minha equipe').first().click();
  await page.getByText(/usuários utilizados/).waitFor({ timeout: 15000 });
  const txt = await page.getByTestId('vagas-texto').innerText(); check(/1 de 4 usuários utilizados/.test(txt) && /3 vagas livres/.test(txt), 'PRO: 1 de 4 usuários (proprietário conta no total) (' + txt + ')');
  await page.getByText(/Carlos E2E \(você\)/).first().waitFor(); check(true, 'administrador listado como profissional');
  await page.getByText('Produtividade', { exact: true }).waitFor(); await page.getByTestId('prod-Carlos E2E').waitFor({ timeout: 10000 }); check(true, 'administrador na comparação de produtividade');

  // criar usuário: validações
  await page.getByTestId('criar-usuario').click(); await page.getByTestId('usr-criar').click();
  await page.getByText('Informe o nome completo.').waitFor({ timeout: 5000 });
  await page.getByTestId('usr-nome').fill('Fulano Técnico'); await page.getByTestId('usr-login').fill('fulano.e2e'); await page.getByTestId('usr-senha').fill('abc'); await page.getByTestId('usr-confirma').fill('abc'); await page.getByTestId('usr-criar').click();
  await page.getByText(/pelo menos 8 caracteres/).waitFor({ timeout: 5000 }); check(true, 'criar usuário valida nome, login e senha');

  // editar o próprio perfil
  await page.reload(); await page.getByTestId('editar-Carlos E2E').click();
  await page.getByTestId('edit-nome').fill('Carlos E2E'); await page.getByTestId('edit-salvar').click();
  await page.getByText('Dados salvos.').waitFor({ timeout: 10000 }); check(true, 'perfil salvo');
  console.log('EQUIPE OK');
} catch (e) { console.log('ERRO', e.message); process.exitCode = 1; await page.screenshot({ path: '/tmp/equipe-erro.png' }); } finally { await browser.close(); }
