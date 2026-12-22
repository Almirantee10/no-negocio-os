// Criação direta de usuário (login + senha), troca obrigatória da senha, permissões e bloqueio ao desativar.
import { abrir, entrar, check, BASE, chromium } from './lib.mjs';
const { browser, page } = await abrir();
const vis = async (pg, re, t = 15000) => { await pg.getByText(re).first().waitFor({ timeout: t }); return true; };
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/equipe'); await page.getByTestId('criar-usuario').click();
  check(await page.getByTestId('perfil-administrador').isVisible() && await page.getByTestId('perfil-tecnico').isVisible() && await page.getByTestId('perfil-admin_tecnico').isVisible(), 'três perfis de acesso');
  await page.getByTestId('usr-nome').fill('Téc Direto E2E'); await page.getByTestId('usr-login').fill('tec.direto.e2e'); await page.getByTestId('usr-senha').fill('Provisoria1'); await page.getByTestId('usr-confirma').fill('Outra12345'); await page.getByTestId('usr-criar').click();
  check(await vis(page, /confirmação não confere/), 'confirmação de senha diferente é recusada');
  await page.getByTestId('usr-confirma').fill('Provisoria1');
  await page.getByTestId('perfil-tecnico').click(); await page.getByTestId('perm-os.criar').click();
  await page.getByTestId('usr-criar').click(); check(await vis(page, /criado\. Ele entra com o login "tec\.direto\.e2e"/), 'usuário criado sem convite por e-mail');
  check(await vis(page, /Usuários adicionais: 1 de 3/), 'ocupou uma vaga adicional');
  check(await vis(page, /Login: tec\.direto\.e2e/) && await vis(page, /Último acesso: ainda não entrou/), 'login e último acesso aparecem');

  // primeiro acesso do novo usuário (outro contexto)
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p2 = await ctx2.newPage();
  await p2.goto(BASE + '/entrar'); await p2.getByLabel('E-mail').fill('tec.direto.e2e'); await p2.getByLabel('Senha').fill('Provisoria1'); await p2.getByRole('button', { name: 'Entrar' }).click();
  await p2.getByTestId('nova-senha').waitFor({ timeout: 20000 }); check(true, 'login com usuário e senha inicial exige trocar a senha');
  await p2.getByTestId('nova-senha').fill('SenhaNova123'); await p2.getByTestId('confirmar-senha').fill('SenhaNova123'); await p2.getByTestId('salvar-senha').click();
  await p2.getByText(/Olá,|Meu trabalho/).first().waitFor({ timeout: 25000 }); check(true, 'após trocar a senha entra no aplicativo');
  await p2.goto(BASE + '/equipe'); check(await vis(p2, /não tem permissão para gerenciar a equipe/), 'técnico não acessa a gestão da equipe');

  // redefinir senha e desativar pelo gestor
  await page.reload(); await page.getByTestId('editar-Téc Direto E2E').click();
  check(await page.getByTestId('perm-os.criar').isVisible(), 'permissões por categoria no cadastro');
  await page.getByTestId('edit-nova-senha').fill('Outra12345'); await page.getByTestId('edit-redefinir').click(); check(await vis(page, /Senha redefinida/), 'gestor redefine a senha');
  await page.getByRole('button', { name: 'Cancelar' }).last().click();
  await page.getByTestId('ativo-Téc Direto E2E').click(); check(await vis(page, /desativado: o acesso foi bloqueado agora/), 'usuário desativado');
  const ctx3 = await browser.newContext(); const p3 = await ctx3.newPage();
  await p3.goto(BASE + '/entrar'); await p3.getByLabel('E-mail').fill('tec.direto.e2e'); await p3.getByLabel('Senha').fill('Outra12345'); await p3.getByRole('button', { name: 'Entrar' }).click();
  check(await vis(p3, /incorretos|banned|bloqueado|inválid/i, 15000), 'usuário desativado não consegue entrar');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; await page.screenshot({ path: '/tmp/usuarios-erro.png' }); } finally { await browser.close(); }
