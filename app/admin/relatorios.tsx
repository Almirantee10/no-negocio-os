import React, { useMemo, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { pode, useAdminLinhas, useAdminPerm, useAdminRpc } from '../../src/lib/queries/admin';
import { RELATORIOS, htmlRelatorio, type Dados } from '../../src/lib/relatorios';
import { paraCsv } from '../../src/lib/csv';
import { salvarTexto } from '../../src/lib/arquivo';
import { formatBRL } from '../../src/lib/money';
import { FUNCIONALIDADE, classificarSaude, etapaAtual, eventoRotulo, pctImplantacao } from '../../src/lib/adminCentral';
const fd = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');
import { BotaoMini, Caixa, Estado, Opcoes, Pagina, Painel, Retorno, TabelaAdmin } from '../../src/components/admin/ui';

export default function Relatorios() {
  const t = useTheme(); const q = useAdminLinhas(); const perm = useAdminPerm(); const fin = pode(perm.data, 'financeiro.ver');
  const lista = RELATORIOS.filter((r) => fin || !r.financeiro); const extras = [...(fin ? [{ id: 'receita', titulo: 'Receita mensal' }, { id: 'despesas', titulo: 'Despesas da plataforma' }, { id: 'resultado', titulo: 'Resultado financeiro' }] : []), ...(pode(perm.data, 'historico.ver') ? [{ id: 'historico', titulo: 'Histórico de atividades administrativas' }, { id: 'atividades', titulo: 'Atividades recentes na plataforma' }] : []), ...(pode(perm.data, 'empresas.ver') ? [{ id: 'usuarios', titulo: 'Usuários da plataforma' }, { id: 'implantacao', titulo: 'Implantação dos clientes' }, { id: 'saude', titulo: 'Saúde dos clientes (inativos e em risco)' }, { id: 'uso_os', titulo: 'Uso das ordens de serviço por empresa' }, { id: 'funcionalidades', titulo: 'Utilização das funcionalidades' }, { id: 'chamados', titulo: 'Chamados de suporte' }] : [])];
  const [id, setId] = useState('base'); const [de, setDe] = useState(''); const [ate, setAte] = useState(''); const [msg, setMsg] = useState<any>(null);
  const ehExtra = extras.some((e) => e.id === id); const rel = lista.find((r) => r.id === id);
  const f = useAdminRpc<any>('rel-fin', 'admin_financeiro', { p_de: de || `${new Date().getFullYear()}-01-01`, p_ate: ate || new Date().toISOString().slice(0, 10) }, ['receita', 'resultado'].includes(id));
  const ds = useAdminRpc<any[]>('rel-desp', 'admin_despesas', { p_de: de || null, p_ate: ate || null }, id === 'despesas');
  const hi = useAdminRpc<any[]>('rel-hist', 'admin_historico_geral', { p_limite: 1000 }, id === 'historico');
  const on = (k: string) => id === k;
  const usu = useAdminRpc<any[]>('rel-usu', 'admin_usuarios', {}, on('usuarios')); const imp = useAdminRpc<any[]>('implantacao', 'admin_implantacao', {}, on('implantacao') || on('saude'));
  const uso = useAdminRpc<any>('uso-os', 'admin_uso_os', {}, on('uso_os')); const fun = useAdminRpc<any>('funcionalidades', 'admin_funcionalidades', {}, on('funcionalidades'));
  const cha = useAdminRpc<any[]>('chamados', 'admin_chamados', {}, on('chamados')); const atv = useAdminRpc<any[]>('atividades', 'admin_atividades', { p_limite: 500 }, on('atividades'));
  const nomeEmp = useMemo(() => new Map((q.data ?? []).map((l) => [l.id, l.nome_fantasia || l.nome])), [q.data]);
  const dados: Dados | null = useMemo(() => {
    if (id === 'usuarios' && usu.data) return { cabecalho: ['Nome', 'Empresa', 'E-mail', 'Função', 'Status', 'Cadastro', 'Último acesso', 'O.S. criadas'], linhas: usu.data.map((u) => [u.nome ?? '', nomeEmp.get(u.empresa_id) ?? '', u.email ?? '', u.papel, u.ativo ? 'Ativo' : 'Inativo', fd(u.criado_em), fd(u.ultimo_acesso), u.os_criadas]) };
    if (id === 'implantacao' && imp.data) return { cabecalho: ['Empresa', 'Conclusão (%)', 'Etapa atual', 'Cadastro'], linhas: imp.data.filter((x) => nomeEmp.has(x.id)).map((x) => [nomeEmp.get(x.id)!, pctImplantacao(x.etapas), etapaAtual(x.etapas), fd((q.data ?? []).find((l) => l.id === x.id)?.criado_em)]) };
    if (id === 'saude' && imp.data && q.data) { const m = new Map(imp.data.map((x) => [x.id, x.etapas])); return { cabecalho: ['Empresa', 'Saúde', 'Motivo', 'Último acesso', 'Ações em 30 dias'], linhas: q.data.filter((l) => !['cancelada', 'teste_expirado'].includes(l.status)).map((l) => ({ l, ...classificarSaude(l, m.get(l.id)) })).filter((r) => ['Inativo', 'Em risco', 'Baixa utilização'].includes(r.saude)).map((r) => [r.l.nome_fantasia || r.l.nome, r.saude, r.motivos.join('; '), fd(r.l.ultimo_acesso), r.l.acoes_30d ?? 0]) }; }
    if (id === 'uso_os' && uso.data) return { cabecalho: ['Empresa', 'O.S. criadas', 'No mês', 'Finalizadas', 'Canceladas', 'Última O.S.'], linhas: (uso.data.empresas as any[]).map((e) => [nomeEmp.get(e.id) ?? '', e.total, e.mes, e.finalizadas, e.canceladas, fd(e.ultima)]) };
    if (id === 'funcionalidades' && fun.data) return { cabecalho: ['Funcionalidade', 'Empresas', 'Adesão (%)', 'Registros', '7 dias', '30 dias', 'Última utilização'], linhas: (fun.data.itens as any[]).map((i) => [FUNCIONALIDADE[i.chave] ?? i.chave, i.empresas, fun.data.empresas_total ? Math.round((i.empresas / fun.data.empresas_total) * 100) : 0, i.registros, i.registros_7d, i.registros_30d, fd(i.ultimo)]) };
    if (id === 'chamados' && cha.data) return { cabecalho: ['Data', 'Empresa', 'Solicitante', 'Assunto', 'Situação'], linhas: cha.data.map((c) => [fd(c.criado_em), c.empresa, c.solicitante ?? '', c.assunto, c.status]) };
    if (id === 'atividades' && atv.data) return { cabecalho: ['Data', 'Empresa', 'Usuário', 'Evento'], linhas: atv.data.map((a) => [new Date(a.em).toLocaleString('pt-BR'), nomeEmp.get(a.empresa_id) ?? '', a.nome ?? '', eventoRotulo(a.tabela, a.acao)]) };
    if (rel) return q.data ? rel.montar(q.data, { de, ate }) : null;
    if (id === 'receita' && f.data) return { cabecalho: ['Mês', 'Recebido', 'Cadastros', 'Novas assinaturas', 'Cancelamentos'], linhas: f.data.series.map((s: any) => [s.mes, s.recebido, s.cadastros, s.assinaturas, s.cancelamentos]) };
    if (id === 'resultado' && f.data) { const d = f.data; return { cabecalho: ['Indicador', 'Valor'], linhas: [['Período', `${d.de} a ${d.ate}`], ['Recebido', d.recebido], ['Taxas', d.taxas], ['Receita líquida', d.liquida], ['Despesas', d.despesas], ['Resultado', d.resultado], ['Margem (%)', d.margem_pct ?? ''], ['MRR', d.mrr], ['Ticket médio', d.ticket_medio]] }; }
    if (id === 'despesas' && ds.data) return { cabecalho: ['Data', 'Categoria', 'Descrição', 'Valor'], linhas: ds.data.map((r) => [r.data, r.categoria, r.descricao ?? '', r.valor]) };
    if (id === 'historico' && hi.data) return { cabecalho: ['Data', 'Empresa', 'Tipo', 'Descrição', 'Administrador'], linhas: hi.data.map((r) => [new Date(r.criado_em).toLocaleString('pt-BR'), r.empresa ?? '(plataforma)', r.tipo, r.descricao, r.admin ?? '']) };
    return null;
  }, [id, rel, q.data, de, ate, f.data, ds.data, hi.data, usu.data, imp.data, uso.data, fun.data, cha.data, atv.data, nomeEmp]);
  const titulo = rel?.titulo ?? extras.find((e) => e.id === id)?.titulo ?? ''; const filtro = `Filtro: ${de || 'início'} a ${ate || 'hoje'}`;
  const csv = async () => { if (!dados) return; setMsg(null); try { await salvarTexto(`${id}-${new Date().toISOString().slice(0, 10)}.csv`, paraCsv(dados.cabecalho, dados.linhas)); setMsg({ ok: 'Arquivo gerado (abre no Excel).' }); } catch (e: any) { setMsg({ erro: e.message }); } };
  const pdf = () => { if (!dados) return; if (Platform.OS !== 'web') return setMsg({ erro: 'No celular, use a exportação para Excel (CSV). O PDF está disponível no computador.' }); const w = window.open('', '_blank'); if (!w) return setMsg({ erro: 'Permita pop-ups para gerar o PDF.' }); w.document.write(htmlRelatorio(titulo, dados, filtro)); w.document.close(); w.focus(); setTimeout(() => w.print(), 300); };
  return (
    <Pagina titulo="Relatórios" sub="Escolha o relatório, filtre o período e exporte. Excel = arquivo CSV com separador ponto e vírgula; PDF = janela de impressão (salvar como PDF).">
      <Painel titulo="Relatório"><Opcoes opcoes={[...lista, ...extras].map((r) => ({ id: r.id, rotulo: r.titulo }))} valor={id} onChange={(v) => { setId(v); setMsg(null); }} /></Painel>
      <Painel titulo={titulo} direita={<View style={{ flexDirection: 'row', gap: 6 }}><BotaoMini titulo="Excel (CSV)" icone="download-outline" onPress={csv} testID="rel-csv" /><BotaoMini titulo="PDF" icone="print-outline" onPress={pdf} testID="rel-pdf" /></View>}>
        {rel?.usaPeriodo || ['receita', 'resultado', 'despesas'].includes(id) ? <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}><Caixa rotulo="De (AAAA-MM-DD)" valor={de} onChange={setDe} testID="rel-de" /><Caixa rotulo="Até (AAAA-MM-DD)" valor={ate} onChange={setAte} testID="rel-ate" /></View> : null}
        <Retorno msg={msg} />
        <Estado carregando={!dados && !(ehExtra && (f.error || ds.error || hi.error || usu.error || imp.error || uso.error || fun.error || cha.error || atv.error))} erro={f.error || ds.error || hi.error || usu.error || imp.error || uso.error || fun.error || cha.error || atv.error}>{dados ? <>
          <Text style={{ color: t.muted, fontSize: 13 }}>{dados.linhas.length} registro(s)</Text>
          <TabelaAdmin tamanho={15} linhas={dados.linhas.map((l, i) => ({ id: String(i), l }))} vazio="Nada encontrado para este filtro." colunas={dados.cabecalho.map((c, i) => ({ id: String(i), titulo: c, largura: 150, valor: (r: any) => (typeof r.l[i] === 'number' ? r.l[i] : String(r.l[i] ?? '')), render: (r: any) => (typeof r.l[i] === 'number' && /valor|receb|taxa|despesa|resultado|mrr|ticket|mensal/i.test(c) ? formatBRL(r.l[i]) : String(r.l[i] ?? '')) }))} /></> : null}</Estado>
      </Painel>
    </Pagina>
  );
}
