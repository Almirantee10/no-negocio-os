import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { PERIODOS, intervalo, useFinOsLista, useFinPainel, variacao, type Par } from '../lib/queries/financeiro';
import { formatBRL } from '../lib/money';
import { BarrasLista, BarrasMensais, Rosca } from './Graficos';
import { Campo, Cartao, Carregando, Chip, Erro, Texto } from './ui';

const FORMAS: Record<string, string> = { pix: 'Pix', dinheiro: 'Dinheiro', cartao_credito: 'Cartão de crédito', cartao_debito: 'Cartão de débito', boleto: 'Boleto', transferencia: 'Transferência', outro: 'Outros', outros: 'Outros' };
const STATUS_FIN: Record<string, string> = { sem_cobranca: 'Sem cobrança', recebido: 'Recebido', vencido: 'Vencido', parcial: 'Parcialmente recebido', a_receber: 'A receber' };
const GRUPOS: { id: 'abertas' | 'em_atendimento' | 'finalizadas' | 'recebidas' | 'nao_recebidas' | 'parciais' | 'vencidas' | 'canceladas'; rotulo: string }[] = [
  { id: 'abertas', rotulo: 'O.S. abertas' }, { id: 'em_atendimento', rotulo: 'Em atendimento' }, { id: 'finalizadas', rotulo: 'Finalizadas' }, { id: 'recebidas', rotulo: 'Finalizadas e recebidas' },
  { id: 'nao_recebidas', rotulo: 'Finalizadas e não recebidas' }, { id: 'parciais', rotulo: 'Parcialmente recebidas' }, { id: 'vencidas', rotulo: 'Com pagamento vencido' }, { id: 'canceladas', rotulo: 'Canceladas' }];
const isoOk = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v + 'T12:00:00').getTime());

const COR_FIN: Record<string, string> = { Recebido: '#16A34A', 'A receber': '#2563EB', Vencido: '#DC2626', 'Parcialmente recebido': '#CA8A04', 'Lucro estimado': '#15803D', 'Ticket médio por O.S.': '#9333EA' };
function Kpi({ rotulo, valor, cor, sub, testID }: { rotulo: string; valor: string; cor?: string; sub?: string; testID?: string }) {
  const t = useTheme(); const base = COR_FIN[rotulo] ?? '#6B7280'; const c = rotulo === 'Vencido' && valor === 'R$ 0,00' ? '#6B7280' : base; const claro = t.bg === '#FFFFFF';
  return <View testID={testID} style={{ flexBasis: '47%', flexGrow: 1, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c + '33', backgroundColor: c + (claro ? '14' : '26'), borderLeftWidth: 5, borderLeftColor: c, gap: 2 }}>
    <Text style={{ color: t.muted, fontSize: 12 }}>{rotulo}</Text><Text style={{ color: c === '#6B7280' ? (cor ?? t.fg) : c, fontSize: 20, fontWeight: '800' }}>{valor}</Text>{sub ? <Text style={{ color: t.muted, fontSize: 11 }}>{sub}</Text> : null}</View>;
}
const Delta = ({ v }: { v: number | null }) => { const t = useTheme(); return v === null ? <Text style={{ color: t.muted, fontSize: 11 }}>sem base anterior</Text> : <Text style={{ color: v >= 0 ? t.primary : t.danger, fontSize: 12, fontWeight: '700' }}>{v >= 0 ? '▲' : '▼'} {Math.abs(v).toLocaleString('pt-BR')}% vs. período anterior</Text>; };

export function FinGeral() {
  const t = useTheme(); const [per, setPer] = useState('mes'); const [ci, setCi] = useState(''); const [cf, setCf] = useState(''); const [grupo, setGrupo] = useState<string | null>(null);
  const r = per === 'custom' ? (isoOk(ci) && isoOk(cf) && ci <= cf ? { ini: ci, fim: cf } : null) : intervalo(per);
  const painel = useFinPainel(r?.ini ?? '2000-01-01', r?.fim ?? '2000-01-01'); const lista = useFinOsLista(r?.ini ?? '', r?.fim ?? '', r ? grupo : null);
  const p = r ? painel.data : undefined;
  return (
    <View style={{ gap: 12 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{PERIODOS.map((x) => <Chip key={x.id} rotulo={x.rotulo} ativo={per === x.id} onPress={() => { setPer(x.id); setGrupo(null); }} />)}</ScrollView>
      {per === 'custom' ? <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Campo rotulo="De (AAAA-MM-DD)" value={ci} onChangeText={setCi} testID="fin-de" /></View><View style={{ flex: 1 }}><Campo rotulo="Até (AAAA-MM-DD)" value={cf} onChangeText={setCf} testID="fin-ate" /></View></View> : null}
      {!r ? <Erro mensagem="Informe um período válido (data inicial menor ou igual à final)." /> : painel.isLoading ? <Carregando /> : painel.error ? <Erro mensagem="Não foi possível carregar o painel financeiro." onTentar={() => painel.refetch()} /> : p ? <>
        <Texto muted>Faturamento é o valor das O.S. concluídas; recebimento é o dinheiro que entrou; lucro é uma estimativa gerencial.</Texto>
        <Cartao testID="fin-resultado">
          <Text style={{ color: t.muted, fontSize: 12 }}>Faturamento líquido</Text>
          <Text style={{ color: t.fg, fontSize: 30, fontWeight: '800' }} testID="fin-liquido">{formatBRL(p.faturamento_liquido)}</Text>
          <Delta v={variacao(p.faturamento_liquido, p.anterior.liquido)} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
            <Kpi testID="fin-recebido" rotulo="Recebido" valor={formatBRL(p.recebido)} cor={t.primary} sub={variacao(p.recebido, p.anterior.recebido) === null ? undefined : `${variacao(p.recebido, p.anterior.recebido)! >= 0 ? '▲' : '▼'} ${Math.abs(variacao(p.recebido, p.anterior.recebido)!)}%`} />
            <Kpi rotulo="A receber" valor={formatBRL(p.a_receber)} sub={`A vencer ${formatBRL(p.a_vencer)}`} />
            <Kpi testID="fin-vencido" rotulo="Vencido" valor={formatBRL(p.vencido)} cor={p.vencido > 0 ? t.danger : undefined} sub={`Inadimplência ${p.inadimplencia.toLocaleString('pt-BR')}%`} />
            <Kpi rotulo="Parcialmente recebido" valor={formatBRL(p.parcialmente_recebido)} />
            <Kpi testID="fin-lucro" rotulo="Lucro estimado" valor={formatBRL(p.lucro_estimado)} cor={p.lucro_estimado >= 0 ? t.primary : t.danger} sub={p.margem === null ? 'Margem —' : `Margem ${p.margem.toLocaleString('pt-BR')}% (estimada)`} />
            <Kpi rotulo="Ticket médio por O.S." valor={formatBRL(p.ticket_medio)} sub={`${p.os_concluidas} O.S. concluídas`} />
          </View>
          <Text style={{ color: t.muted, fontSize: 12, marginTop: 6 }}>Bruto {formatBRL(p.faturamento_bruto)} − descontos {formatBRL(p.descontos)} = líquido {formatBRL(p.faturamento_liquido)}</Text>
          <Text style={{ color: t.muted, fontSize: 12 }}>Custo de peças e materiais {formatBRL(p.custo_pecas_materiais)} · Custo interno de mão de obra: não informado{p.usa_despesas ? ` · Despesas pagas ${formatBRL(p.despesas ?? 0)}` : ''}</Text>
          <Text style={{ color: t.muted, fontSize: 12 }}>Saldo do fluxo (recebido − despesas pagas): {formatBRL(p.saldo_fluxo)}. Valor registrado no app, não é saldo bancário.</Text>
          {!p.usa_despesas ? <Text style={{ color: t.muted, fontSize: 12 }}>Despesas desativadas: o lucro considera só o custo de peças. Ative em Meu negócio · Atendimento se quiser controlar despesas.</Text> : null}
        </Cartao>

        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Situação das ordens de serviço</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {GRUPOS.map((g) => { const v: Par = p.os[g.id]; const ativo = grupo === g.id; return (
            <Pressable key={g.id} testID={`fin-grupo-${g.id}`} accessibilityRole="button" accessibilityLabel={g.rotulo} onPress={() => setGrupo(ativo ? null : g.id)}
              style={{ flexBasis: '47%', flexGrow: 1, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: ativo ? t.primary : t.border, backgroundColor: t.card, gap: 2 }}>
              <Text style={{ color: t.muted, fontSize: 12 }}>{g.rotulo}</Text><Text style={{ color: g.id === 'vencidas' && v.qtd > 0 ? t.danger : t.fg, fontSize: 22, fontWeight: '800' }}>{v.qtd}</Text><Text style={{ color: t.fg, fontSize: 13 }}>{formatBRL(v.valor)}</Text>
            </Pressable>); })}
        </View>
        {grupo ? <Cartao testID="fin-detalhe">
          <Text style={{ color: t.fg, fontWeight: '800' }}>{GRUPOS.find((g) => g.id === grupo)?.rotulo}</Text>
          {lista.isLoading ? <Carregando /> : lista.error ? <Erro mensagem="Não foi possível carregar a relação." onTentar={() => lista.refetch()} /> : !lista.data?.length ? <Texto muted>Nenhuma O.S. neste grupo.</Texto> :
            lista.data.map((o) => (
              <Pressable key={o.os_id} accessibilityRole="button" accessibilityLabel={`O.S. ${o.numero}`} onPress={() => router.push(`/os/${o.os_id}`)} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.border, gap: 2 }}>
                <Text style={{ color: t.fg, fontWeight: '700' }}>#{o.numero} · {o.cliente}</Text>
                <Text style={{ color: t.muted, fontSize: 13 }}>{formatBRL(o.valor)} · {STATUS_FIN[o.status_fin] ?? o.status_fin}{o.saldo > 0 ? ` · saldo ${formatBRL(o.saldo)}` : ''}</Text>
              </Pressable>))}
        </Cartao> : null}

        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Faturamento mensal (12 meses)</Text>
        <Cartao><BarrasMensais dados={p.mensal as any} series={[{ chave: 'bruto', rotulo: 'Bruto', cor: t.muted }, { chave: 'liquido', rotulo: 'Líquido', cor: t.primary }, { chave: 'recebido', rotulo: 'Recebido', cor: '#3B82F6' }]} /></Cartao>
        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Situação dos recebimentos</Text>
        <Cartao><Rosca centro={`${p.inadimplencia.toLocaleString('pt-BR')}% inad.`} fatias={[{ rotulo: 'Recebido no período', valor: p.recebido, cor: t.primary }, { rotulo: 'A vencer', valor: p.a_vencer, cor: t.muted }, { rotulo: 'Vencido', valor: p.vencido, cor: t.danger }]} /></Cartao>
        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Envelhecimento da dívida</Text>
        <Cartao><BarrasLista cor={t.danger} itens={[{ rotulo: 'Até 7 dias', valor: p.aging.ate_7 }, { rotulo: '8 a 15 dias', valor: p.aging.de_8_15 }, { rotulo: '16 a 30 dias', valor: p.aging.de_16_30 }, { rotulo: '31 a 60 dias', valor: p.aging.de_31_60 }, { rotulo: 'Acima de 60 dias', valor: p.aging.acima_60 }]} /></Cartao>
        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Formas de pagamento</Text>
        <Cartao><BarrasLista cor={t.primary} itens={p.formas.map((f) => ({ rotulo: FORMAS[f.forma] ?? f.forma, valor: f.valor }))} /></Cartao>
        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Principais clientes</Text>
        <Cartao><BarrasLista cor={t.primary} itens={p.clientes.map((c) => ({ rotulo: `${c.cliente} (${c.qtd})`, valor: c.valor }))} /></Cartao>
        {p.usa_despesas ? <><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Despesas por categoria</Text><Cartao><BarrasLista cor={t.danger} itens={(p.despesas_categoria ?? []).map((c) => ({ rotulo: c.categoria, valor: c.valor }))} /></Cartao></> : null}
      </> : null}
    </View>
  );
}
