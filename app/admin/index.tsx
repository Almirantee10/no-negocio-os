import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { ALERTAS, alertasDe, contar, kpisComerciais, serieCadastros } from '../../src/lib/admin';
import { pode, useAdminLinhas, useAdminPerm, useAdminRpc } from '../../src/lib/queries/admin';
import { formatBRL } from '../../src/lib/money';
import { BarrasMensais } from '../../src/components/Graficos';
import { BarrasContagem, BotaoMini, Estado, Evolucao, GradeAuto, Kpi, Pagina, Painel } from '../../src/components/admin/ui';

const MES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const ir = (rota: string) => () => router.push(rota as any);

export default function VisaoGeral() {
  const t = useTheme(); const q = useAdminLinhas(); const perm = useAdminPerm(); const fin = pode(perm.data, 'financeiro.ver');
  const f = useAdminRpc<any>('fin-visao', 'admin_financeiro', {}, fin); const [fUf, setFUf] = React.useState<string | null>(null); const [fPlano, setFPlano] = React.useState<string | null>(null); const [fSeg, setFSeg] = React.useState<string | null>(null);
  const todas = q.data ?? []; const rows = todas.filter((l) => (!fUf || l.uf === fUf) && (!fPlano || l.plano === fPlano) && (!fSeg || (l.segmento ?? []).includes(fSeg))); const k = kpisComerciais(rows); const alertas = alertasDe(rows).filter((a) => a.n > 0);
  const serie = (fin ? (f.data?.series ?? []) : serieCadastros(rows, new Date())) as any[]; const vazio = rows.length === 0;
  return (
    <Pagina titulo="Visão geral" sub="Gestão da plataforma">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        {todas.length ? <Painel titulo="Filtros do painel" direita={fUf || fPlano || fSeg ? <BotaoMini titulo="Limpar" onPress={() => { setFUf(null); setFPlano(null); setFSeg(null); }} /> : undefined}>
          {([['Estado', todas.map((l) => l.uf), fUf, setFUf], ['Plano', todas.map((l) => l.plano), fPlano, setFPlano], ['Segmento', todas.flatMap((l) => l.segmento ?? []), fSeg, setFSeg]] as const).map(([rot, xs, atual, set]) => (
            <View key={rot} style={{ gap: 4 }}><Text style={{ color: t.muted, fontWeight: '700' }}>{rot}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{[...new Set((xs as (string | null | undefined)[]).filter(Boolean) as string[])].sort().map((x) => <BotaoMini key={x} titulo={x} ativo={atual === x} onPress={() => (set as any)(atual === x ? null : x)} />)}</View></View>))}
          <Text style={{ color: t.muted, fontSize: 12 }}>Os indicadores comerciais e os gráficos de clientes respondem aos filtros; os valores financeiros mostram a plataforma inteira.</Text>
        </Painel> : null}
        <Text style={{ color: t.muted, fontWeight: '700' }}>Clientes</Text>
        <GradeAuto min={170}>
          <Kpi testID="kpi-total" rotulo="Empresas cadastradas" valor={String(k.total)} onPress={ir('/admin/empresas')} />
          <Kpi testID="kpi-novos-hoje" rotulo="Novos hoje" valor={String(k.hoje)} sub={`${k.semana} na semana · ${k.mes} no mês`} onPress={ir('/admin/empresas?preset=novos')} />
          <Kpi testID="kpi-teste" rotulo="Em teste gratuito" valor={String(k.em_teste)} onPress={ir('/admin/testes?preset=em_teste')} />
          <Kpi testID="kpi-teste-iniciados" rotulo="Testes iniciados hoje" valor={String(k.teste_iniciados_hoje)} sub={`${k.teste_iniciados_periodo} nos últimos 30 dias`} onPress={ir('/admin/testes?preset=novos')} />
          <Kpi testID="kpi-assin-planos" rotulo="Assinantes PRO / MASTER / VIP" valor={`${k.assin_pro} / ${k.assin_master} / ${k.assin_vip}`} tom="ok" onPress={ir('/admin/assinaturas?preset=ativos')} />
          <Kpi testID="kpi-teste-hoje" rotulo="Testes vencendo hoje" valor={String(k.teste_hoje)} tom={k.teste_hoje ? 'aviso' : 'neutro'} onPress={ir('/admin/testes?preset=teste_hoje')} />
          <Kpi testID="kpi-teste-3d" rotulo="Vencendo em até 3 dias" valor={String(k.teste_3d)} tom={k.teste_3d ? 'aviso' : 'neutro'} onPress={ir('/admin/testes?preset=teste_3d')} />
          <Kpi testID="kpi-expirados" rotulo="Testes encerrados" valor={String(k.expirados)} onPress={ir('/admin/testes?preset=expirados')} />
          <Kpi testID="kpi-ativos" rotulo="Assinantes ativos" valor={String(k.ativos)} tom="ok" onPress={ir('/admin/assinaturas?preset=ativos')} />
          <Kpi testID="kpi-vencendo" rotulo="Assinaturas vencendo (7 dias)" valor={String(k.vencendo)} onPress={ir('/admin/assinaturas?preset=vence_7')} />
          <Kpi testID="kpi-inadimplentes" rotulo="Inadimplentes" valor={String(k.inadimplentes)} tom={k.inadimplentes ? 'erro' : 'neutro'} onPress={ir('/admin/assinaturas?preset=vencidas')} />
          <Kpi testID="kpi-cancelados" rotulo="Cancelados" valor={String(k.cancelados)} sub={`Cancelamento: ${k.cancelamento_pct}%`} onPress={ir('/admin/assinaturas?preset=canceladas')} />
          <Kpi testID="kpi-cortesias" rotulo="Cortesias e liberações" valor={String(k.cortesias + rows.filter((l) => l.status === 'liberada_manual').length)} onPress={ir('/admin/liberacoes')} />
          <Kpi testID="kpi-conversao" rotulo="Conversão dos testes" valor={`${k.conversao_pct}%`} onPress={ir('/admin/testes?preset=convertidos')} />
        </GradeAuto>
        {fin ? <>
          <Text style={{ color: t.muted, fontWeight: '700' }}>Financeiro</Text>
          <Estado carregando={f.isLoading} erro={f.error}>
            <GradeAuto min={170}>
              <Kpi testID="kpi-mrr" rotulo="Receita recorrente (MRR)" valor={formatBRL(f.data?.mrr ?? 0)} tom="ok" onPress={ir('/admin/financeiro')} />
              <Kpi rotulo="Receita anual (ARR)" valor={formatBRL(f.data?.arr ?? 0)} onPress={ir('/admin/financeiro')} />
              <Kpi rotulo="Recebido no mês" valor={formatBRL(f.data?.recebido_mes ?? 0)} sub={f.data?.crescimento_receita_pct != null ? `${f.data.crescimento_receita_pct}% vs. mês anterior` : undefined} onPress={ir('/admin/financeiro')} />
              <Kpi rotulo="A receber" valor={formatBRL(f.data?.pendente ?? 0)} onPress={ir('/admin/financeiro')} />
              <Kpi rotulo="Em atraso" valor={formatBRL(f.data?.vencido ?? 0)} tom={f.data?.vencido ? 'erro' : 'neutro'} onPress={ir('/admin/financeiro')} />
              <Kpi rotulo="Descontos concedidos" valor={formatBRL(f.data?.descontos ?? 0)} onPress={ir('/admin/financeiro')} />
              <Kpi rotulo="Taxas da plataforma de pagamento" valor={formatBRL(f.data?.taxas ?? 0)} onPress={ir('/admin/financeiro')} />
              <Kpi rotulo="Previsão (próx. 30 dias)" valor={formatBRL(f.data?.previsao_30d ?? 0)} onPress={ir('/admin/financeiro')} />
            </GradeAuto>
          </Estado></> : null}
        {todas.length ? <Painel titulo="Comparação de períodos (cadastros de empresas)">
          <GradeAuto min={200}>{(() => {
            const n = new Date(); const ini = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1).getTime(); const m0 = ini(n); const m1 = ini(new Date(n.getFullYear(), n.getMonth() - 1, 1));
            const c = (de: number, ate: number) => rows.filter((l) => { const x = new Date(l.criado_em).getTime(); return x >= de && x < ate; }).length;
            const a1 = c(m0, Infinity), a0 = c(m1, m0); const d30 = Date.now() - 30 * 86400000, d60 = Date.now() - 60 * 86400000; const b1 = c(d30, Infinity), b0 = c(d60, d30);
            const v = (x: number, y: number) => (y ? `${x >= y ? '+' : ''}${Math.round(((x - y) / y) * 100)}% vs. período anterior (${y})` : `período anterior: ${y}`);
            return [<Kpi key="m" rotulo="Novas empresas neste mês" valor={String(a1)} sub={v(a1, a0)} tom={a1 >= a0 ? 'ok' : 'aviso'} />, <Kpi key="d" rotulo="Novas empresas nos últimos 30 dias" valor={String(b1)} sub={v(b1, b0)} tom={b1 >= b0 ? 'ok' : 'aviso'} />];
          })()}</GradeAuto></Painel> : null}
        {vazio ? null : (
          <GradeAuto min={360}>
            <Painel titulo="Evolução de empresas cadastradas">{serie.length && (!fin || f.data) ? <Evolucao dados={serie.map((s) => ({ rotulo: MES[Number(String(s.mes).slice(5)) - 1], valor: s.acumulado }))} /> : <Text style={{ color: t.muted }}>{fin ? 'Carregando…' : 'Disponível para perfis com acesso financeiro.'}</Text>}</Painel>
            {fin && serie.length ? <Painel titulo="Cadastros × novas assinaturas"><BarrasMensais dados={serie.map((s) => ({ mes: s.mes, cadastros: s.cadastros, assinaturas: s.assinaturas }))} series={[{ chave: 'cadastros', rotulo: 'Cadastros', cor: t.muted }, { chave: 'assinaturas', rotulo: 'Assinaturas', cor: t.primary }]} /></Painel> : null}
            {fin && serie.length ? <Painel titulo="Receita mensal"><BarrasMensais dados={serie.map((s) => ({ mes: s.mes, recebido: s.recebido }))} series={[{ chave: 'recebido', rotulo: 'Recebido', cor: t.primary }]} /></Painel> : null}
            <Painel titulo="Clientes por segmento"><BarrasContagem itens={contar(rows, (l) => l.segmento)} /></Painel>
            <Painel titulo="Clientes por estado"><BarrasContagem itens={contar(rows, (l) => l.uf)} /></Painel>
            <Painel titulo="Clientes por cidade"><BarrasContagem itens={contar(rows, (l) => (l.cidade ? `${l.cidade}/${l.uf ?? ''}` : null))} /></Painel>
            <Painel titulo="Motivos de cancelamento"><BarrasContagem itens={contar(rows.filter((l) => l.status === 'cancelada' || l.motivo_cancelamento), (l) => l.motivo_cancelamento ?? 'Não informado')} /></Painel>
            <Painel titulo="Situação das assinaturas"><BarrasContagem itens={contar(rows, (l) => l.status).map(([s, n]) => [s.replace(/_/g, ' '), n] as [string, number])} /></Painel>
          </GradeAuto>)}
        <Painel titulo="Pendências administrativas">
          {alertas.length === 0 ? <Text style={{ color: t.muted }}>{vazio ? 'Nenhuma empresa cadastrada ainda.' : 'Nenhuma pendência no momento.'}</Text> : alertas.map((a) => (
            <View key={a.id} testID={`pend-${a.id}`} accessibilityRole="link" onTouchEnd={undefined} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, borderTopWidth: 1, borderTopColor: t.border }}>
              <Text onPress={() => router.push(`/admin/empresas?preset=${a.id}` as any)} style={{ color: t.fg, fontSize: 15, flex: 1, paddingVertical: 10 }}>{a.rotulo}</Text>
              <Text onPress={() => router.push(`/admin/empresas?preset=${a.id}` as any)} style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{a.n}  ›</Text>
            </View>))}
        </Painel>
      </Estado>
    </Pagina>
  );
}
void ALERTAS;
