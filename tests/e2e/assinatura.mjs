// Assinatura: node tests/e2e/assinatura.mjs <fase>. Entre as fases, o SQL do round muda o estado da empresa de teste (ver notas 0049).
import { readFileSync } from 'fs';
import { abrir, entrar, check, BASE, USER } from './lib.mjs';
const env = Object.fromEntries(readFileSync(new URL('../../.env.local', import.meta.url), 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const URL_ = env.EXPO_PUBLIC_SUPABASE_URL, KEY = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const fase = process.argv[2];
async function jwt() { const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: USER.email, password: USER.senha }) }); return (await r.json()).access_token; }
async function rest(tok, metodo, caminho, corpo) { const r = await fetch(`${URL_}/rest/v1/${caminho}`, { method: metodo, headers: { apikey: KEY, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: corpo ? JSON.stringify(corpo) : undefined }); return { status: r.status, texto: await r.text() }; }
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  if (fase === 'teste') {
    await page.goto(BASE + '/clientes'); await page.getByTestId('aviso-teste').waitFor({ timeout: 15000 });
    check(/7 dias restantes de acesso gratuito/.test(await page.getByTestId('aviso-teste').innerText()), 'aviso discreto mostra 7 dias restantes');
    check(await page.getByTestId('aviso-assinar').isVisible(), 'botão Assinar agora no aviso');
    check(await page.getByTestId('janela-expirada').count() === 0, 'sem janelas durante o teste');
    await page.goto(BASE + '/assinatura'); await page.getByTestId('assinatura-dias').waitFor({ timeout: 15000 });
    check((await page.getByTestId('assinatura-status').innerText()).includes('Em teste gratuito'), 'Minha assinatura: status em teste');
    check((await page.getByTestId('assinar-preco').innerText()).includes('99,99'), 'Minha assinatura: valor R$ 99,99');
    await page.getByTestId('assinar-agora').click(); await page.getByText(/ainda não está configurado|CPF ou CNPJ/).first().waitFor({ timeout: 15000 }); check(true, 'sem chave do Asaas, a cobrança informa que não está configurada (sem liberar acesso)');
    check((await page.getByTestId('assinatura-status').innerText()).includes('Em teste gratuito'), 'gerar cobrança não altera o acesso');
  }
  if (fase === 'expirado') {
    await page.reload(); await page.getByTestId('janela-expirada').waitFor({ timeout: 20000 });
    const txt = await page.getByTestId('janela-expirada').innerText();
    check(txt.includes('Seu período de teste gratuito terminou.') && txt.includes('99,99'), 'tela de acesso expirado com mensagem e valor');
    check(await page.getByTestId('janela-assinar').isVisible() && await page.getByTestId('janela-fechar').isVisible(), 'dois botões: Assinar agora e Continuar visualizando');
    await page.getByTestId('janela-fechar').click(); await page.getByTestId('aviso-leitura').waitFor({ timeout: 10000 }); check(true, 'após fechar, aviso discreto de somente leitura');
    await page.goto(BASE + '/clientes'); await page.getByText('E2E João Silva').first().waitFor({ timeout: 15000 }); check(true, 'dados existentes continuam visíveis');
    await page.goto(BASE + '/clientes/novo'); await page.getByLabel(/Nome/).first().fill('Bloqueado Cliente'); await page.getByRole('button', { name: /Salvar/ }).first().click();
    await page.getByTestId('janela-bloqueio').waitFor({ timeout: 15000 }); check((await page.getByTestId('janela-bloqueio').innerText()).includes('Sua assinatura não está ativa. Assine o plano para continuar utilizando esta funcionalidade.'), 'operação bloqueada mostra a mensagem padrão');
    const tok = await jwt();
    let r = await rest(tok, 'POST', 'clientes', { empresa_id: (await (await rest(tok, 'GET', 'membros?select=empresa_id&limit=1')).texto && JSON.parse((await rest(tok, 'GET', 'membros?select=empresa_id&limit=1')).texto)[0].empresa_id), nome: 'API direta' });
    check(r.status >= 400 && r.texto.includes('LOS80'), 'API direta: INSERT recusado pelo servidor');
    r = await rest(tok, 'PATCH', 'clientes?nome=eq.E2E%20Jo%C3%A3o%20Silva', { nome: 'Alterado' }); check(r.status >= 400 && r.texto.includes('LOS80'), 'API direta: UPDATE recusado');
    r = await rest(tok, 'DELETE', 'clientes?nome=eq.E2E%20Jo%C3%A3o%20Silva'); check(r.status >= 400 && r.texto.includes('LOS80'), 'API direta: DELETE recusado');
    r = await rest(tok, 'GET', 'clientes?select=nome'); check(r.status === 200 && r.texto.includes('E2E João Silva'), 'API direta: leitura continua permitida');
    r = await rest(tok, 'PATCH', 'assinaturas?status=eq.teste_expirado', { status: 'ativa' }); check(!r.texto.includes('"ativa"'), 'cliente não consegue reativar a própria assinatura');
    const up = await fetch(`${URL_}/storage/v1/object/midias/${JSON.parse((await rest(tok, 'GET', 'membros?select=empresa_id&limit=1')).texto)[0].empresa_id}/teste-bloqueio.txt`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${tok}`, 'Content-Type': 'text/plain' }, body: 'x' });
    check(up.status >= 400, 'envio de arquivos recusado sem assinatura');
    await page.setViewportSize({ width: 1366, height: 800 }); await page.goto(BASE + '/clientes'); await page.getByTestId('aviso-leitura').waitFor({ timeout: 10000 }); check(true, 'aviso de somente leitura também no computador');
  }
  if (fase === 'liberado') {
    await page.goto(BASE + '/clientes/novo'); await page.getByLabel(/Nome/).first().fill('Cliente Pos Liberacao'); await page.getByRole('button', { name: /Salvar/ }).first().click();
    await page.waitForURL(/\/clientes\/[0-9a-f-]{20,}/, { timeout: 20000 }); check(true, 'após liberação/pagamento a gravação volta a funcionar sem novo login');
  }
  if (fase === 'semrelogin') {
    // Entra com a conta expirada e espera a liberação (SQL do round cria /tmp/liberar.flag) SEM sair nem entrar de novo.
    const { existsSync } = await import('fs');
    await page.goto(BASE + '/clientes'); await page.getByTestId('aviso-leitura').waitFor({ timeout: 20000 }); console.log('PRONTO');
    for (let i = 0; i < 90 && !existsSync('/tmp/liberar.flag'); i++) await page.waitForTimeout(1000);
    await page.getByTestId('aviso-leitura').waitFor({ state: 'detached', timeout: 90000 }); check(true, 'aviso de somente leitura some sozinho após o pagamento confirmado (sem novo login)');
    await page.goto(BASE + '/assinatura'); await page.getByTestId('assinatura-status').waitFor({ timeout: 15000 });
    check((await page.getByTestId('assinatura-status').innerText()).includes('Ativa'), 'status Ativa em Minha assinatura');
    await page.getByTestId('pag-confirmado').waitFor({ timeout: 15000 }); check(true, 'histórico mostra o pagamento confirmado');
  }
  if (fase === 'historico') {
    await page.goto(BASE + '/assinatura'); await page.getByTestId('pag-confirmado').waitFor({ timeout: 15000 }); check(true, 'histórico mostra o pagamento confirmado');
    check(!(await page.getByTestId('assinar-card').count()), 'assinatura ativa não oferece nova contratação');
    await page.getByTestId('cancelar-assinatura').click(); await page.getByTestId('cancelar-confirmar').click(); await page.getByText(/Assinatura cancelada\. Você mantém/).waitFor({ timeout: 15000 }); check(true, 'cancelamento mantém o acesso até o fim do período pago');
    await page.goto(BASE + '/clientes'); await page.waitForTimeout(1500); check(await page.getByTestId('aviso-leitura').count() === 0, 'após cancelar, ainda sem restrições dentro do período pago');
  }
  if (fase === 'admin') {
    await page.setViewportSize({ width: 1366, height: 800 });
    await page.goto(BASE + '/admin'); await page.getByTestId('aba-empresas').waitFor({ timeout: 15000 }); check(await page.getByTestId('admin-kpis').isVisible(), 'painel admin mostra indicadores');
    check(await page.getByTestId('kpi-mrr').isVisible() && await page.getByTestId('kpi-recebido').isVisible(), 'MRR e valores recebidos separados');
    await page.getByTestId('aba-empresas').click(); await page.getByTestId('emp-E2E Frio Bom').click(); await page.getByTestId('admin-detalhe').waitFor({ timeout: 10000 });
    await page.getByTestId('acao-prorrogar').click(); await page.getByTestId('adm-dias').fill('3'); await page.getByTestId('adm-aplicar').click(); await page.getByText('O motivo', { exact: false }).first().waitFor({ timeout: 8000 }).catch(() => {});
    check(await page.getByText(/Informe o motivo/).first().isVisible(), 'liberação manual exige motivo');
    await page.getByTestId('adm-motivo').fill('Cliente pediu mais tempo para testar'); await page.getByTestId('adm-aplicar').click(); await page.getByText('Ação registrada.').waitFor({ timeout: 10000 }); check(true, 'prorrogar teste com motivo registrado');
    await page.getByTestId('aba-config').click(); await page.getByTestId('cfg-preco').waitFor({ timeout: 10000 }); check((await page.getByTestId('cfg-preco').inputValue()) === '99,99', 'valor mensal configurável (99,99)');
  }
  if (fase === 'naoadmin') {
    await page.goto(BASE + '/admin'); await page.getByText('Acesso restrito aos administradores da plataforma.').waitFor({ timeout: 15000 }); check(true, 'usuário comum não acessa o painel admin');
    const tok = await jwt(); const r = await rest(tok, 'POST', 'rpc/admin_resumo', {}); check(r.status >= 400, 'API admin recusada para usuário comum');
  }
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
