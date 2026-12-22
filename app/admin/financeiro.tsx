import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { pode, useAdminAcao, useAdminPerm, useAdminRpc } from '../../src/lib/queries/admin';
import { formatBRL } from '../../src/lib/money';
import { BarrasMensais } from '../../src/components/Graficos';
import { BarrasContagem, BotaoMini, Caixa, Estado, GradeAuto, Janela, Kpi, Opcoes, Pagina, Painel, Retorno, Selo, TabelaAdmin, fData } from '../../src/components/admin/ui';
import { paraCsv } from '../../src/lib/csv';
import { salvarTexto } from '../../src/lib/arquivo';

export const CATEGORIAS = ['Hospedagem', 'Banco de dados', 'Inteligência artificial', 'Marketing', 'Anúncios', 'Desenvolvimento', 'Ferramentas', 'Domínios', 'Taxas bancárias', 'Impostos', 'Outras'];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const periodos = () => { const h = new Date(); const ini = (m: number) => new Date(h.getFullYear(), h.getMonth() - m, 1);
  return [{ id: 'mes', rotulo: 'Mês atual', de: iso(ini(0)), ate: iso(h) }, { id: 'ant', rotulo: 'Mês anterior', de: iso(ini(1)), ate: iso(new Date(h.getFullYear(), h.getMonth(), 0)) }, { id: '90', rotulo: '90 dias', de: iso(new Date(Date.now() - 90 * 864e5)), ate: iso(h) }, { id: 'ano', rotulo: 'Ano', de: `${h.getFullYear()}-01-01`, ate: iso(h) }]; };
const STATUS_TOM: Record<string, any> = { confirmado: 'ok', pendente: 'aviso', vencido: 'erro', estornado: 'erro', cancelado: 'neutro' };

export default function Financeiro() {
  const t = useTheme(); const perm = useAdminPerm(); const P = periodos(); const [per, setPer] = useState('mes'); const sel = P.find((x) => x.id === per)!; const edita = pode(perm.data, 'financeiro.editar');
  const args = { p_de: sel.de, p_ate: sel.ate }; const f = useAdminRpc<any>('fin', 'admin_financeiro', args); const pg = useAdminRpc<any[]>('pagamentos', 'admin_pagamentos', args); const ds = useAdminRpc<any[]>('despesas', 'admin_despesas', args);
  const excluir = useAdminAcao('admin_despesa_excluir'); const [form, setForm] = useState<any | null>(null); const d = f.data; const serie = (d?.series ?? []) as any[];
  const exportar = () => salvarTexto(`financeiro-plataforma-${sel.de}-${sel.ate}.csv`, paraCsv(['Indicador', 'Valor'], [['Período', `${sel.de} a ${sel.ate}`], ['Recebido', d.recebido], ['Taxas', d.taxas], ['Receita líquida', d.liquida], ['Despesas', d.despesas], ['Resultado', d.resultado], ['MRR', d.mrr], ['ARR', d.arr], ['A receber', d.pendente], ['Em atraso', d.vencido], ['Estornos', d.estornos], ['Descontos', d.descontos]]));
  return (
    <Pagina titulo="Financeiro da plataforma" sub="Receitas das mensalidades e despesas de manter a plataforma. Não mistura dados financeiros dos clientes." acoes={<>{edita ? <BotaoMini titulo="Nova despesa" icone="add" onPress={() => setForm({ categoria: 'Hospedagem', valor: '', descricao: '', data: iso(new Date()) })} testID="btn-nova-despesa" /> : null}{d ? <BotaoMini titulo="Exportar" icone="download-outline" onPress={exportar} /> : null}</>}>
      <Opcoes opcoes={P.map((x) => ({ id: x.id, rotulo: x.rotulo }))} valor={per} onChange={setPer} />
      <Estado carregando={f.isLoading} erro={f.error} onTentar={() => f.refetch()}>{d ? <>
        <GradeAuto min={180}>
          <Kpi testID="fin-recebido" rotulo="Recebido no período" valor={formatBRL(d.recebido)} tom="ok" /><Kpi rotulo="Taxas do meio de pagamento" valor={formatBRL(d.taxas)} /><Kpi rotulo="Receita líquida" valor={formatBRL(d.liquida)} />
          <Kpi testID="fin-despesas" rotulo="Despesas" valor={formatBRL(d.despesas)} /><Kpi testID="fin-resultado" rotulo="Resultado" valor={formatBRL(d.resultado)} tom={d.resultado < 0 ? 'erro' : 'ok'} sub={d.margem_pct != null ? `Margem ${d.margem_pct}%` : undefined} />
          <Kpi rotulo="MRR" valor={formatBRL(d.mrr)} /><Kpi rotulo="ARR" valor={formatBRL(d.arr)} /><Kpi rotulo="Ticket médio" valor={formatBRL(d.ticket_medio)} />
          <Kpi rotulo="Faturamento previsto no período" valor={formatBRL(d.faturamento)} /><Kpi rotulo="A receber" valor={formatBRL(d.pendente)} /><Kpi rotulo="Em atraso" valor={formatBRL(d.vencido)} tom={d.vencido ? 'erro' : 'neutro'} sub={`Inadimplência ${d.inadimplencia_pct}%`} />
          <Kpi rotulo="Estornos / reembolsos" valor={formatBRL(d.estornos)} /><Kpi rotulo="Descontos concedidos" valor={formatBRL(d.descontos)} /><Kpi rotulo="Projeção 3 meses" valor={formatBRL(d.projecao_3m)} />
          <Kpi rotulo="CAC (marketing ÷ novas assinaturas)" valor={d.cac != null ? formatBRL(d.cac) : '—'} sub={`${d.novas_assinaturas} nova(s) assinatura(s)`} />
        </GradeAuto>
        <GradeAuto min={360}>
          <Painel titulo="Receita mensal (12 meses)"><BarrasMensais dados={serie.map((s) => ({ mes: s.mes, recebido: s.recebido }))} series={[{ chave: 'recebido', rotulo: 'Recebido', cor: t.primary }]} /></Painel>
          <Painel titulo="Receita por segmento"><BarrasContagem itens={Object.entries(d.receita_segmento ?? {}).map(([k, v]) => [k, Number(v)] as [string, number])} formato={formatBRL} /></Painel>
          <Painel titulo="Despesas por categoria"><BarrasContagem itens={Object.entries(d.despesas_categoria ?? {}).map(([k, v]) => [k, Number(v)] as [string, number])} formato={formatBRL} cor={t.danger} /></Painel>
        </GradeAuto></> : null}
        <Painel titulo="Mensalidades (cobranças)"><Estado carregando={pg.isLoading} erro={pg.error}>
          <TabelaAdmin tamanho={10} linhas={pg.data ?? []} vazio="Nenhuma cobrança no período. Os pagamentos aparecem aqui quando o Asaas confirmar." colunas={[
            { id: 'empresa', titulo: 'Empresa', largura: 200, render: (r: any) => r.empresa, valor: (r: any) => r.empresa }, { id: 'valor', titulo: 'Valor', render: (r: any) => formatBRL(Number(r.valor)), valor: (r: any) => Number(r.valor) },
            { id: 'taxa', titulo: 'Taxa', render: (r: any) => formatBRL(Number(r.taxa ?? 0)) }, { id: 'forma', titulo: 'Forma', render: (r: any) => r.forma ?? '—' }, { id: 'venc', titulo: 'Vencimento', render: (r: any) => fData(r.vencimento), valor: (r: any) => r.vencimento },
            { id: 'pago', titulo: 'Pago em', render: (r: any) => fData(r.pago_em) }, { id: 'status', titulo: 'Situação', render: (r: any) => <Selo texto={r.status} tom={STATUS_TOM[r.status] ?? 'neutro'} /> }]} /></Estado></Painel>
        <Painel titulo="Despesas da plataforma"><Estado carregando={ds.isLoading} erro={ds.error}>
          <TabelaAdmin tamanho={10} linhas={ds.data ?? []} vazio="Nenhuma despesa no período." colunas={[
            { id: 'data', titulo: 'Data', render: (r: any) => fData(r.data), valor: (r: any) => r.data }, { id: 'cat', titulo: 'Categoria', largura: 170, render: (r: any) => r.categoria, valor: (r: any) => r.categoria }, { id: 'desc', titulo: 'Descrição', largura: 240, render: (r: any) => r.descricao ?? '—' },
            { id: 'valor', titulo: 'Valor', render: (r: any) => formatBRL(Number(r.valor)), valor: (r: any) => Number(r.valor) },
            { id: 'acoes', titulo: '', largura: 190, render: (r: any) => edita ? <View style={{ flexDirection: 'row', gap: 6 }}><BotaoMini titulo="Editar" onPress={() => setForm({ ...r, valor: String(r.valor) })} /><BotaoMini titulo="Excluir" perigo onPress={() => excluir.mutate({ p_id: r.id } as any)} /></View> : '' }]} /></Estado></Painel>
      </Estado>
      {form ? <FormDespesa inicial={form} onFechar={() => setForm(null)} /> : null}
    </Pagina>
  );
}
function FormDespesa({ inicial, onFechar }: { inicial: any; onFechar: () => void }) {
  const salvar = useAdminAcao('admin_despesa_salvar'); const [f, setF] = useState(inicial); const [erro, setErro] = useState('');
  const ok = async () => { setErro(''); const v = Number(String(f.valor).replace(',', '.')); if (!(v > 0)) return setErro('Informe um valor maior que zero.'); try { await salvar.mutateAsync({ p: { id: f.id ?? null, categoria: f.categoria, descricao: f.descricao, valor: v, data: f.data } } as any); onFechar(); } catch (e: any) { setErro(e.message); } };
  return <Janela titulo={f.id ? 'Editar despesa' : 'Nova despesa'} aberto onFechar={onFechar}>
    <Text style={{ fontWeight: '700' }}>Categoria</Text><Opcoes opcoes={CATEGORIAS.map((c) => ({ id: c, rotulo: c }))} valor={f.categoria} onChange={(c) => setF({ ...f, categoria: c })} />
    <Caixa rotulo="Valor (R$)" valor={String(f.valor)} onChange={(v) => setF({ ...f, valor: v })} teclado="decimal-pad" testID="desp-valor" /><Caixa rotulo="Data (AAAA-MM-DD)" valor={f.data} onChange={(v) => setF({ ...f, data: v })} /><Caixa rotulo="Descrição" valor={f.descricao ?? ''} onChange={(v) => setF({ ...f, descricao: v })} />
    <Retorno msg={erro ? { erro } : null} /><View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}><BotaoMini titulo="Cancelar" onPress={onFechar} /><BotaoMini titulo="Salvar" ativo onPress={ok} testID="desp-salvar" /></View></Janela>;
}
