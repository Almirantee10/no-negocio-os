import { useSessao } from '../../src/lib/queries/sessao';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { corOrc } from '../../src/lib/statusCor';
import { MenuAcoes } from '../../src/components/MenuAcoes';
import { CartaoIndicador, GradeIndicadores } from '../../src/components/CartaoIndicador';
import { router } from 'expo-router';
import { diasDesde, statusEfetivo, useOrcamentos } from '../../src/lib/queries/orcamentos';
import { formatBRL } from '../../src/lib/money';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { Botao, Cabecalho, Carregando, Chip, EstadoVazio, Erro, Tela, Texto } from '../../src/components/ui';

export const ROTULO: Record<string, string> = { rascunho: 'Rascunho', enviado: 'Enviado', visualizado: 'Visualizado', aprovado: 'Aprovado', recusado: 'Recusado', vencido: 'Vencido', convertido: 'Convertido em O.S.' };

export default function Orcamentos() {
  const { data, isLoading, error, refetch } = useOrcamentos(); const { pode } = useSessao(); const L = useLayout(); const t = useTheme(); const [filtro, setFiltro] = useState<'aguardando' | 'aprovados' | null>(null);
  const ind = useMemo(() => { const l = (data ?? []).map((o) => ({ st: statusEfetivo(o), total: Number(o.total) || 0 })); const ag = l.filter((x) => ['enviado', 'visualizado'].includes(x.st)); const ap = l.filter((x) => ['aprovado', 'convertido'].includes(x.st)); const dec = ap.length + l.filter((x) => ['recusado', 'vencido'].includes(x.st)).length;
    return { aguardando: ag.length, aprovados: ap.length, negociacao: ag.reduce((a, x) => a + x.total, 0), taxa: dec ? Math.round((ap.length / dec) * 100) : null }; }, [data]);
  const lista = useMemo(() => (data ?? []).filter((o) => { const st = statusEfetivo(o); return filtro === 'aguardando' ? ['enviado', 'visualizado'].includes(st) : filtro === 'aprovados' ? ['aprovado', 'convertido'].includes(st) : true; }), [data, filtro]);
  return (
    <Tela>
      <Cabecalho titulo="Orçamentos" />
      {pode('orcamento.criar') ? <Botao titulo="+ Novo orçamento" onPress={() => router.push('/orcamentos/novo')} /> : null}
      {!isLoading && !error && data?.length ? <>
          <GradeIndicadores>
            <CartaoIndicador testID="orc-kpi-aguardando" rotulo="Aguardando aprovação" valor={String(ind.aguardando)} cor="#CA8A04" icone="time-outline" onPress={() => setFiltro(filtro === 'aguardando' ? null : 'aguardando')} />
            <CartaoIndicador testID="orc-kpi-aprovados" rotulo="Aprovados" valor={String(ind.aprovados)} cor="#16A34A" icone="checkmark-circle-outline" onPress={() => setFiltro(filtro === 'aprovados' ? null : 'aprovados')} />
            <CartaoIndicador rotulo="Valor em negociação" valor={formatBRL(ind.negociacao)} cor="#2563EB" icone="wallet-outline" />
            <CartaoIndicador rotulo="Taxa de aprovação" valor={ind.taxa == null ? '—' : `${ind.taxa}%`} cor="#9333EA" icone="trending-up-outline" />
          </GradeIndicadores>
          {filtro ? <View style={{ flexDirection: 'row' }}><Chip testID="orc-filtro" rotulo={`Filtro: ${filtro === 'aguardando' ? 'Aguardando aprovação' : 'Aprovados'} ✕`} ativo onPress={() => setFiltro(null)} /></View> : null}
      </> : null}
      {isLoading ? <Carregando /> : error ? <Erro mensagem="Não foi possível carregar os orçamentos." onTentar={() => refetch()} /> :
        !data?.length ? <EstadoVazio titulo="Nenhum orçamento" texto="Crie um orçamento e envie o link para o cliente aprovar." /> :
        L.desktop ? <Tabela testID="tabela-orcamentos" linhas={lista as any[]} onAbrir={(o: any) => router.push(`/orcamentos/${o.id}`)} ordemInicial={{ coluna: 'numero', desc: true }} colunas={[
          { id: 'numero', titulo: 'Nº', largura: 70, render: (o: any) => `#${o.numero}`, valor: (o: any) => o.numero },
          { id: 'cliente', titulo: 'Cliente', flex: 3, render: (o: any) => o.cliente_nome, valor: (o: any) => o.cliente_nome },
          { id: 'status', titulo: 'Status', flex: 1.5, render: (o: any) => ROTULO[statusEfetivo(o)] ?? statusEfetivo(o), valor: (o: any) => statusEfetivo(o) },
          { id: 'total', titulo: 'Valor', flex: 1.2, alinhar: 'right', render: (o: any) => formatBRL(o.total), valor: (o: any) => o.total },
          { id: 'criado', titulo: 'Criado em', flex: 1.2, render: (o: any) => new Date(o.criado_em).toLocaleDateString('pt-BR'), valor: (o: any) => o.criado_em },
        ]} /> :
        <>
          {lista.map((o) => {
            const st = statusEfetivo(o); const c = corOrc(st); const parado = ['enviado', 'visualizado'].includes(st) ? diasDesde(o.criado_em) : 0;
            return (
              <Pressable key={o.id} testID={`orc-card-${o.numero}`} accessibilityRole="button" onPress={() => router.push(`/orcamentos/${o.id}`)}
                style={({ pressed }: any) => [{ flexDirection: 'row', backgroundColor: t.bg === '#FFFFFF' ? '#FFFFFF' : t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, overflow: 'hidden', opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.99 : 1 }], shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 }]}>
                <View style={{ width: 5, backgroundColor: c.cor }} />
                <View style={{ flex: 1, padding: 14, gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <Texto muted style={{ fontSize: 13 }}>Orçamento #{String(o.numero).padStart(4, '0')}</Texto>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.cor + '1F', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Ionicons name={c.icone as any} size={14} color={c.cor} /><Text style={{ color: c.cor, fontWeight: '700', fontSize: 13 }}>{ROTULO[st] ?? st}</Text></View>
                  </View>
                  <Texto style={{ fontWeight: '800', fontSize: 18 }}>{o.cliente_nome}</Texto>
                  <Texto muted style={{ fontSize: 13 }}>Criado em {new Date(o.criado_em).toLocaleDateString('pt-BR')}{o.validade ? ` · Validade: ${new Date(o.validade + 'T12:00:00').toLocaleDateString('pt-BR')}` : ''}</Texto>
                  {parado >= 3 ? <Texto style={{ color: '#CA8A04', fontWeight: '700', fontSize: 13 }}>Sem resposta há {parado} dias — faça o acompanhamento</Texto> : null}
                  <View style={{ height: 1, backgroundColor: t.border }} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Texto style={{ fontWeight: '800', fontSize: 18 }}>{formatBRL(o.total)}</Texto>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}><MenuAcoes itens={[{ rotulo: 'Abrir orçamento', onPress: () => router.push(`/orcamentos/${o.id}`) }]} /><Ionicons name="chevron-forward" size={20} color={t.muted} /></View>
                  </View>
                </View>
              </Pressable>);
          })}
        </>}
    </Tela>
  );
}
