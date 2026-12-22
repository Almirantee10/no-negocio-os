// Fornecedores, Formas de pagamento, Meu perfil, Minha assinatura, Suporte.
import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser: b, page: p } = await abrir();
try {
  await entrar(p); await p.getByText('Olá,').waitFor({ timeout: 25000 });
  // Fornecedores
  await p.goto(BASE + '/cadastros/fornecedores'); await p.getByTestId('forn-novo').click();
  await p.getByTestId('forn-salvar').click(); check(await p.getByText('Informe o nome').isVisible(), 'fornecedor sem nome é recusado');
  await p.getByTestId('forn-nome').fill('Peças Sul E2E'); await p.getByTestId('forn-salvar').click(); await p.getByTestId('forn-Peças Sul E2E').waitFor({ timeout: 10000 }); check(true, 'fornecedor salvo e listado');
  await p.getByTestId('forn-novo').click(); await p.getByTestId('forn-nome').fill('peças sul e2e'); await p.getByTestId('forn-salvar').click(); await p.getByText('Já existe um fornecedor').waitFor({ timeout: 8000 }); check(true, 'nome duplicado é recusado');
  await p.reload(); await p.getByTestId('forn-Peças Sul E2E').waitFor({ timeout: 15000 }); check(true, 'fornecedor persiste após recarregar');
  // Formas de pagamento
  await p.goto(BASE + '/cadastros/formas-pagamento'); await p.getByTestId('forma-boleto').waitFor({ timeout: 15000 });
  await p.getByTestId('forma-boleto').click(); await p.getByText('Formas de pagamento atualizadas').waitFor({ timeout: 10000 }); check(true, 'desmarcar Boleto salva');
  await p.reload(); await p.getByTestId('forma-boleto').waitFor({ timeout: 15000 }); check(true, 'formas persistem');
  await p.getByTestId('forma-boleto').click(); await p.getByText('Formas de pagamento atualizadas').waitFor({ timeout: 10000 });
  // Perfil
  await p.goto(BASE + '/perfil'); await p.getByTestId('perfil-nome').waitFor({ timeout: 15000 }); check((await p.getByTestId('perfil-email').innerText()).includes('e2e.teste@example.com'), 'perfil mostra o e-mail');
  await p.getByTestId('perfil-nome').fill(''); await p.getByTestId('perfil-salvar').click(); check(await p.getByText('Informe o seu nome').isVisible(), 'perfil sem nome é recusado');
  await p.getByTestId('perfil-nome').fill('Carlos E2E Perfil'); await p.getByTestId('perfil-salvar').click(); await p.getByText('Perfil atualizado').waitFor({ timeout: 10000 });
  await p.reload(); await p.getByTestId('perfil-nome').waitFor({ timeout: 15000 }); await p.waitForTimeout(500); check((await p.getByTestId('perfil-nome').inputValue()) === 'Carlos E2E Perfil', 'perfil persiste');
  // Assinatura
  await p.goto(BASE + '/assinatura'); await p.getByTestId('assinatura-atual').waitFor({ timeout: 15000 }); check(await p.getByText('Planos', { exact: true }).isVisible() && await p.getByText(/Restam \d+ dias? de teste|O teste termina hoje/).isVisible(), 'assinatura mostra plano e dias de teste');
  // Suporte
  await p.goto(BASE + '/suporte'); await p.getByTestId('sup-enviar').click(); check(await p.getByText('Informe o assunto').isVisible(), 'suporte exige assunto');
  await p.getByTestId('sup-assunto').fill('Dúvida E2E'); await p.getByTestId('sup-msg').fill('Como altero meus dados?'); await p.getByTestId('sup-enviar').click(); await p.getByText('Pedido enviado').waitFor({ timeout: 10000 });
  await p.getByTestId('sup-item').first().waitFor({ timeout: 10000 }); check(true, 'pedido de suporte registrado e listado');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await b.close(); }
