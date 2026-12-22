// Painel da plataforma: interface testada com respostas interceptadas (formato idêntico ao das funções admin_* reais, validado por SQL).
// O usuário de teste NÃO é administrador de verdade; a segurança real é verificada por SQL (papéis) e pela fase "naoadmin" de assinatura.mjs.
import { abrir, entrar, BASE, check } from './lib.mjs';
const dia = (n) => new Date(Date.now() + n * 864e5).toISOString();
const L = (o) => { const r = L0(o); const n = String(r.codigo).padStart(2, '0'); r.telefone ??= `639990000${n}`; r.whatsapp ??= `639990000${n}`; return r; };
const L0 = (o) => ({ id: 'x', codigo: 1, nome: 'Empresa', proprietario: 'Dono', nome_fantasia: null, razao_social: null, doc: '000', email: 'a@b.com', telefone: null, whatsapp: null, cidade: 'Palmas', uf: 'TO', segmento: ['urbano'], criado_em: dia(-20), origem: 'site',
  plano: 'NO NEGÓCIO O.S. PRO', valor_mensal: 99.99, desconto_pct: 0, valor_efetivo: 99.99, status: 'em_teste', acesso: 'total', status_gravado: 'em_teste', trial_inicio: dia(-5), trial_fim: dia(2), dias_restantes: 2, contratada_em: null, proximo_vencimento: null, acesso_ate: null, periodo_fim: null, forma_pagamento: null,
  ultimo_pagamento: null, total_pago: 0, pendente: 0, dias_atraso: null, ultimo_acesso: dia(-1), primeiro_acesso: dia(-4), usuarios: 1, acoes_30d: 10, ativada: true, etapa: null, responsavel_comercial: null, proximo_contato: null, ultimo_contato: null, ...o });
const LINHAS = [
  L({ id: 'a', codigo: 1, nome: 'CS Mecânica', proprietario: 'Carlos Silva', whatsapp: '63999000001' }),
  L({ id: 'b', codigo: 2, nome: 'MS Refrigeração', proprietario: 'Marcos Souza', status: 'ativa', status_gravado: 'ativa', contratada_em: dia(-40), proximo_vencimento: dia(18), trial_fim: dia(-30), dias_restantes: 18, segmento: ['agro'], uf: 'GO', cidade: 'Goiânia', total_pago: 99.99, ultimo_pagamento: dia(-12) }),
  L({ id: 'c', codigo: 3, nome: 'RS Assistência', proprietario: 'Rafael Santos', status: 'teste_expirado', status_gravado: 'em_teste', acesso: 'leitura', trial_fim: dia(-3), dias_restantes: 0 }),
  L({ id: 'd', codigo: 4, nome: 'JO Serviços', proprietario: 'João Oliveira', trial_fim: new Date().toISOString(), dias_restantes: 0 }),
  L({ id: 'e', codigo: 5, nome: 'PL Mecânica', proprietario: 'Pedro Lima', status: 'vencida', status_gravado: 'vencida', contratada_em: dia(-90), proximo_vencimento: dia(-5), acesso: 'leitura', dias_atraso: 5, pendente: 99.99, segmento: ['agro'], uf: 'TO' }),
  L({ id: 'f', codigo: 6, nome: 'Parceiro Cortesia', proprietario: 'Ana', status: 'cortesia', status_gravado: 'cortesia', acesso_ate: dia(4) }),
];
const SERIE = Array.from({ length: 12 }, (_, i) => ({ mes: `2026-${String(i + 1).padStart(2, '0')}`, cadastros: i, assinaturas: Math.floor(i / 3), cancelamentos: 0, recebido: i * 99.99, acumulado: i * 4 }));
const FIN = { de: '2026-12-01', ate: '2026-12-22', recebido: 299.97, taxas: 12, liquida: 287.97, pendente: 99.99, vencido: 99.99, estornos: 0, faturamento: 499.95, despesas: 80, resultado: 207.97, margem_pct: 69.3, mrr: 999.9, arr: 11998.8, ativos: 10, ticket_medio: 99.99, descontos: 0, previsao_30d: 800, projecao_3m: 2999.7, recebido_mes: 299.97, recebido_mes_anterior: 199.98, crescimento_receita_pct: 50, inadimplencia_pct: 20, cac: null, novas_assinaturas: 3, series: SERIE, receita_segmento: { urbano: 200, agro: 99.97 }, despesas_categoria: { Hospedagem: 80 } };
const PERM = (papel, chaves) => ({ papel, nome: 'Teste', chaves });
const TODAS = ['empresas.ver', 'empresas.contato', 'empresas.editar', 'acesso.gerenciar', 'crm.gerenciar', 'comunicacao.enviar', 'relatorios.ver', 'historico.ver', 'financeiro.ver', 'financeiro.editar', 'planos.gerenciar', 'admins.gerenciar', 'cobranca', 'suporte'];
const chamadas = [];
function rotas(page, perm) {
  return page.route('**/rest/v1/rpc/admin_*', async (route) => {
    const nome = route.request().url().split('/rpc/')[1].split('?')[0]; let corpo = {}; try { corpo = JSON.parse(route.request().postData() || '{}'); } catch {}
    chamadas.push({ nome, corpo });
    const mapa = { admin_minhas_permissoes: perm, admin_empresas_v2: LINHAS, admin_financeiro: FIN, admin_pagamentos: [], admin_despesas: [{ id: 'd1', categoria: 'Hospedagem', descricao: 'Servidor', valor: 80, data: '2026-12-10' }], admin_ficha: { historico: [{ id: 1, tipo: 'liberacao', descricao: 'Cortesia concedida — parceiro', criado_em: dia(-1), admin: 'Teste' }], pagamentos: [] },
      admin_historico_geral: [{ id: 1, empresa_id: 'f', empresa: 'Parceiro Cortesia', tipo: 'liberacao', descricao: 'Cortesia concedida — parceiro', criado_em: dia(-1), admin: 'Teste' }], admin_falhas_integracao: [], admin_planos: { plano: { nome: 'NO NEGÓCIO O.S. PRO', preco_mensal: 99.99, max_usuarios: 4, recursos: ['a'] }, trial_dias: 7, tolerancia_dias: 3, cupons: [], contratos_com_valor_diferente: 0 },
      admin_comunicacao: { comunicados: [], modelos: [{ id: 'm1', nome: 'Boas-vindas', assunto: 'Oi', corpo: 'Olá! Seu teste está liberado.', canal: 'app' }] }, admin_admins: [{ user_id: 'u1', email: 'adm@x.com', nome: 'Teste', papel: 'super', ativo: true, criado_em: dia(-5), ultimo_acesso: dia(0) }] };
    const ok = nome in mapa ? mapa[nome] : null;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok) });
  });
}
const fase = process.argv[2] ?? 'super';
const { browser, page } = await abrir();
try {
  await page.setViewportSize({ width: 1366, height: 800 });
  await rotas(page, fase === 'comercial' ? PERM('comercial', TODAS.filter((c) => !c.startsWith('financeiro') && c !== 'planos.gerenciar' && c !== 'admins.gerenciar')) : PERM('super', TODAS));
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/admin'); await page.getByTestId('admin-shell').waitFor({ timeout: 20000 });
  if (process.env.SHOT) { await page.getByTestId('kpi-total').waitFor(); await page.waitForTimeout(800); await page.screenshot({ path: process.env.SHOT }); }
  if (fase === 'super') {
    check(await page.getByTestId('admin-menu-empresas').isVisible(), 'menu próprio do painel com Empresas cadastradas');
    check((await page.getByText('Acesso restrito').count()) === 0, 'administrador acessa o painel');
    check((await page.getByText('Estoque').count()) === 0 && (await page.getByText('Ordens de serviço').count()) === 0, 'painel sem menus operacionais dos clientes');
    await page.getByTestId('kpi-total').waitFor(); check((await page.getByTestId('kpi-total').innerText()).includes('6'), 'KPI total de empresas = 6');
    check((await page.getByTestId('kpi-ativos').innerText()).includes('1'), 'KPI assinantes ativos'); check(await page.getByTestId('kpi-mrr').isVisible(), 'KPI MRR visível para o financeiro');
    await page.getByTestId('kpi-inadimplentes').click(); await page.getByTestId('linha-e').waitFor({ timeout: 8000 }); check((await page.getByTestId('total-registros').innerText()).startsWith('1 '), 'KPI inadimplentes abre só os vencidos');
    await page.goto(BASE + '/admin/empresas'); await page.getByTestId('tabela-empresas').waitFor(); check((await page.getByTestId('total-registros').innerText()).startsWith('6 '), 'lista com as 6 empresas');
    await page.getByTestId('busca-empresas').fill('marcos'); await page.waitForTimeout(300); check((await page.getByTestId('total-registros').innerText()).startsWith('1 '), 'busca por proprietário');
    await page.getByTestId('busca-empresas').fill('63999000001'); await page.waitForTimeout(300); check((await page.getByTestId('total-registros').innerText()).startsWith('1 '), 'busca por telefone');
    await page.getByTestId('busca-empresas').fill(''); await page.getByTestId('preset-em_teste').click(); await page.waitForTimeout(300); check((await page.getByTestId('total-registros').innerText()).startsWith('2 '), 'filtro em teste');
    await page.getByTestId('btn-colunas').click(); await page.getByTestId('col-op-email').click(); await page.getByRole('button', { name: 'Concluir' }).click(); check(await page.getByTestId('th-email').isVisible(), 'seletor de colunas adiciona coluna');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.getByTestId('btn-exportar').click()]); check(/\.csv$/.test(dl.suggestedFilename()), 'exporta a lista filtrada em CSV');
    await page.goto(BASE + '/admin/testes'); await page.getByTestId('tabela-empresas').waitFor(); check((await page.getByTestId('total-registros').innerText()).startsWith('2 '), 'clientes em teste (2)');
    await page.goto(BASE + '/admin/assinaturas'); await page.getByTestId('tabela-empresas').waitFor(); check(await page.getByTestId('linha-b').isVisible(), 'assinaturas ativas listadas');
    await page.goto(BASE + '/admin/empresa/e'); await page.getByText('PL Mecânica').first().waitFor(); check(await page.getByText('Somente leitura').first().isVisible() && await page.getByText('Vencida').first().isVisible(), 'ficha separa acesso e situação da cobrança');
    check(await page.getByText('Resumo de uso (sem acesso aos dados da empresa)').isVisible() && await page.getByTestId('historico-item').count() === 1, 'ficha traz uso resumido e histórico');
    await page.getByTestId('a-cortesia').click(); const antes = chamadas.filter((c) => c.nome === 'admin_acao_acesso').length;
    await page.getByTestId('f-motivo').fill('Parceria comercial'); await page.getByTestId('f-confirmar').click(); await page.waitForTimeout(800);
    const c = chamadas.filter((x) => x.nome === 'admin_acao_acesso').pop(); check(c && c.corpo.p_tipo === 'cortesia' && c.corpo.p_motivo === 'Parceria comercial' && c.corpo.p_valido_ate, 'cortesia enviada com motivo e validade (' + antes + ' antes)');
    await page.goto(BASE + '/admin/comercial'); await page.getByTestId('etapa-teste_expirado').waitFor(); check(await page.getByTestId('cartao-c').isVisible(), 'Kanban comercial coloca teste expirado na etapa certa');
    await page.getByTestId('mover-c').click(); await page.getByTestId('para-recuperacao').click(); await page.waitForTimeout(600); check(chamadas.some((x) => x.nome === 'admin_crm_salvar' && x.corpo.p.etapa === 'recuperacao'), 'mover cartão grava só a etapa comercial');
    await page.goto(BASE + '/admin/financeiro'); await page.getByTestId('fin-recebido').waitFor(); check((await page.getByTestId('fin-resultado').innerText()).includes('207'), 'financeiro mostra resultado do período');
    await page.getByTestId('btn-nova-despesa').click(); await page.getByTestId('desp-salvar').click(); await page.getByText('Informe um valor maior que zero.').waitFor({ timeout: 5000 }); check(true, 'despesa exige valor');
    await page.getByTestId('desp-valor').fill('120'); await page.getByTestId('desp-salvar').click(); await page.waitForTimeout(600); check(chamadas.some((x) => x.nome === 'admin_despesa_salvar' && x.corpo.p.valor === 120), 'despesa da plataforma salva');
    await page.goto(BASE + '/admin/planos'); await page.getByTestId('plano-preco').waitFor(); check((await page.getByTestId('plano-preco').inputValue()) === '99,99', 'plano PRO com valor 99,99');
    await page.goto(BASE + '/admin/relatorios'); await page.getByTestId('rel-csv').waitFor(); const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.getByTestId('rel-csv').click()]); check(/\.csv$/.test(dl2.suggestedFilename()), 'relatório exporta para Excel (CSV)');
    await page.goto(BASE + '/admin/historico'); await page.getByTestId('tabela-historico').waitFor(); check(await page.getByText('Cortesia concedida — parceiro').first().isVisible(), 'histórico de atividades lista as ações');
    await page.goto(BASE + '/admin/alertas'); await page.getByTestId('alerta-vencidas').waitFor(); check((await page.getByTestId('alerta-vencidas').innerText()).includes('1'), 'alertas contam pagamentos atrasados');
    await page.getByTestId('admin-recolher').click(); await page.waitForTimeout(300); check(!(await page.getByText('Administração geral').isVisible().catch(() => false)), 'menu lateral recolhe');
    await page.setViewportSize({ width: 390, height: 844 }); await page.goto(BASE + '/admin'); await page.getByTestId('admin-abrir-menu').waitFor({ timeout: 10000 }); await page.getByTestId('admin-abrir-menu').click(); check(await page.getByTestId('admin-menu-empresas').isVisible(), 'no celular o menu abre como gaveta');
  }
  if (fase === 'comercial') {
    check(await page.getByTestId('admin-menu-financeiro').count() === 0 && await page.getByTestId('admin-menu-administradores').count() === 0, 'perfil comercial não vê Financeiro nem Administradores no menu');
    check(await page.getByTestId('kpi-mrr').count() === 0, 'perfil comercial não vê valores financeiros no painel');
    await page.goto(BASE + '/admin/empresas'); await page.getByTestId('tabela-empresas').waitFor(); check(await page.getByTestId('btn-colunas').isVisible(), 'perfil comercial usa a lista de empresas');
  }
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
