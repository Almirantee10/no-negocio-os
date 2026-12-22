import React, { useMemo, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { pode, useAdminLinhas, useAdminPerm, useAdminRpc } from '../../src/lib/queries/admin';
import { RELATORIOS, htmlRelatorio, type Dados } from '../../src/lib/relatorios';
import { paraCsv } from '../../src/lib/csv';
import { salvarTexto } from '../../src/lib/arquivo';
import { formatBRL } from '../../src/lib/money';
import { BotaoMini, Caixa, Estado, Opcoes, Pagina, Painel, Retorno, TabelaAdmin } from '../../src/components/admin/ui';

export default function Relatorios() {
  const t = useTheme(); const q = useAdminLinhas(); const perm = useAdminPerm(); const fin = pode(perm.data, 'financeiro.ver');
  const lista = RELATORIOS.filter((r) => fin || !r.financeiro); const extras = [...(fin ? [{ id: 'receita', titulo: 'Receita mensal' }, { id: 'despesas', titulo: 'Despesas da plataforma' }, { id: 'resultado', titulo: 'Resultado financeiro' }] : []), ...(pode(perm.data, 'historico.ver') ? [{ id: 'historico', titulo: 'Histórico de atividades administrativas' }] : [])];
  const [id, setId] = useState('base'); const [de, setDe] = useState(''); const [ate, setAte] = useState(''); const [msg, setMsg] = useState<any>(null);
  const ehExtra = extras.some((e) => e.id === id); const rel = lista.find((r) => r.id === id);
  const f = useAdminRpc<any>('rel-fin', 'admin_financeiro', { p_de: de || `${new Date().getFullYear()}-01-01`, p_ate: ate || new Date().toISOString().slice(0, 10) }, ['receita', 'resultado'].includes(id));
  const ds = useAdminRpc<any[]>('rel-desp', 'admin_despesas', { p_de: de || null, p_ate: ate || null }, id === 'despesas');
  const hi = useAdminRpc<any[]>('rel-hist', 'admin_historico_geral', { p_limite: 1000 }, id === 'historico');
  const dados: Dados | null = useMemo(() => {
    if (rel) return q.data ? rel.montar(q.data, { de, ate }) : null;
    if (id === 'receita' && f.data) return { cabecalho: ['Mês', 'Recebido', 'Cadastros', 'Novas assinaturas', 'Cancelamentos'], linhas: f.data.series.map((s: any) => [s.mes, s.recebido, s.cadastros, s.assinaturas, s.cancelamentos]) };
    if (id === 'resultado' && f.data) { const d = f.data; return { cabecalho: ['Indicador', 'Valor'], linhas: [['Período', `${d.de} a ${d.ate}`], ['Recebido', d.recebido], ['Taxas', d.taxas], ['Receita líquida', d.liquida], ['Despesas', d.despesas], ['Resultado', d.resultado], ['Margem (%)', d.margem_pct ?? ''], ['MRR', d.mrr], ['Ticket médio', d.ticket_medio]] }; }
    if (id === 'despesas' && ds.data) return { cabecalho: ['Data', 'Categoria', 'Descrição', 'Valor'], linhas: ds.data.map((r) => [r.data, r.categoria, r.descricao ?? '', r.valor]) };
    if (id === 'historico' && hi.data) return { cabecalho: ['Data', 'Empresa', 'Tipo', 'Descrição', 'Administrador'], linhas: hi.data.map((r) => [new Date(r.criado_em).toLocaleString('pt-BR'), r.empresa ?? '(plataforma)', r.tipo, r.descricao, r.admin ?? '']) };
    return null;
  }, [id, rel, q.data, de, ate, f.data, ds.data, hi.data]);
  const titulo = rel?.titulo ?? extras.find((e) => e.id === id)?.titulo ?? ''; const filtro = `Filtro: ${de || 'início'} a ${ate || 'hoje'}`;
  const csv = async () => { if (!dados) return; setMsg(null); try { await salvarTexto(`${id}-${new Date().toISOString().slice(0, 10)}.csv`, paraCsv(dados.cabecalho, dados.linhas)); setMsg({ ok: 'Arquivo gerado (abre no Excel).' }); } catch (e: any) { setMsg({ erro: e.message }); } };
  const pdf = () => { if (!dados) return; if (Platform.OS !== 'web') return setMsg({ erro: 'No celular, use a exportação para Excel (CSV). O PDF está disponível no computador.' }); const w = window.open('', '_blank'); if (!w) return setMsg({ erro: 'Permita pop-ups para gerar o PDF.' }); w.document.write(htmlRelatorio(titulo, dados, filtro)); w.document.close(); w.focus(); setTimeout(() => w.print(), 300); };
  return (
    <Pagina titulo="Relatórios" sub="Escolha o relatório, filtre o período e exporte. Excel = arquivo CSV com separador ponto e vírgula; PDF = janela de impressão (salvar como PDF).">
      <Painel titulo="Relatório"><Opcoes opcoes={[...lista, ...extras].map((r) => ({ id: r.id, rotulo: r.titulo }))} valor={id} onChange={(v) => { setId(v); setMsg(null); }} /></Painel>
      <Painel titulo={titulo} direita={<View style={{ flexDirection: 'row', gap: 6 }}><BotaoMini titulo="Excel (CSV)" icone="download-outline" onPress={csv} testID="rel-csv" /><BotaoMini titulo="PDF" icone="print-outline" onPress={pdf} testID="rel-pdf" /></View>}>
        {rel?.usaPeriodo || ['receita', 'resultado', 'despesas'].includes(id) ? <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}><Caixa rotulo="De (AAAA-MM-DD)" valor={de} onChange={setDe} testID="rel-de" /><Caixa rotulo="Até (AAAA-MM-DD)" valor={ate} onChange={setAte} testID="rel-ate" /></View> : null}
        <Retorno msg={msg} />
        <Estado carregando={!dados && !(ehExtra && (f.error || ds.error || hi.error))} erro={f.error || ds.error || hi.error}>{dados ? <>
          <Text style={{ color: t.muted, fontSize: 13 }}>{dados.linhas.length} registro(s)</Text>
          <TabelaAdmin tamanho={15} linhas={dados.linhas.map((l, i) => ({ id: String(i), l }))} vazio="Nada encontrado para este filtro." colunas={dados.cabecalho.map((c, i) => ({ id: String(i), titulo: c, largura: 150, valor: (r: any) => (typeof r.l[i] === 'number' ? r.l[i] : String(r.l[i] ?? '')), render: (r: any) => (typeof r.l[i] === 'number' && /valor|receb|taxa|despesa|resultado|mrr|ticket|mensal/i.test(c) ? formatBRL(r.l[i]) : String(r.l[i] ?? '')) }))} /></> : null}</Estado>
      </Painel>
    </Pagina>
  );
}
