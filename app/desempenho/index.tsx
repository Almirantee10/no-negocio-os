import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { useDesempenhoDetalhe } from '../../src/lib/queries/dashboard';
import { formatBRL } from '../../src/lib/money';
import { Cabecalho, Carregando, Erro, Tela, Texto } from '../../src/components/ui';

const TITULO: Record<string, string> = { abertas: 'O.S. abertas no período', finalizadas: 'O.S. finalizadas', horas: 'Horas trabalhadas', km: 'KM percorridos', valor_total: 'Valor dos serviços', recebido: 'Recebido no período' };
const fmtData = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '');
const dec = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

// Detalhamento de um indicador do painel de técnicos: lista as O.S. que compõem o número, no técnico e período escolhidos.
export default function DesempenhoDetalhe() {
  const t = useTheme(); const p = useLocalSearchParams<{ tec?: string; nome?: string; ini?: string; fim?: string; ind?: string }>();
  const ind = String(p.ind ?? 'finalizadas'); const q = useDesempenhoDetalhe(String(p.ini ?? ''), String(p.fim ?? ''), p.tec ? String(p.tec) : null, ind);
  const fmt = (v: number | null) => (v == null ? '' : ind === 'horas' ? `${dec(v)} h` : ind === 'km' ? `${dec(v)} km` : formatBRL(v));
  const total = (q.data ?? []).reduce((a, x) => a + Number(x.valor ?? 0), 0);
  return (
    <Tela>
      <Cabecalho titulo={TITULO[ind] ?? 'Detalhamento'} />
      <Text style={{ color: t.muted, fontSize: 13 }}>{p.nome ? `${p.nome} · ` : ''}{fmtData(`${p.ini}T12:00:00`)} a {fmtData(`${p.fim}T12:00:00`)}</Text>
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar o detalhamento." onTentar={() => q.refetch()} /> : !(q.data ?? []).length ? <Texto muted>Nenhum registro neste período.</Texto> : <>
        {ind !== 'finalizadas' && ind !== 'abertas' ? <View style={{ backgroundColor: t.premium, borderRadius: 12, padding: 14 }}><Text style={{ color: '#CFE3D6', fontSize: 13 }}>Total</Text><Text style={{ color: '#fff', fontSize: 24, fontWeight: '700' }} testID="detalhe-total">{fmt(total)}</Text></View> : null}
        {(q.data ?? []).map((x, i) => (
          <Pressable key={`${x.os_id}-${i}`} accessibilityRole="button" onPress={x.os_id ? () => router.push(`/os/${x.os_id}` as any) : undefined} style={{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 12, gap: 4, minHeight: 56 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <Text style={{ color: t.fg, fontWeight: '700' }}>{x.numero ? `O.S. #${x.numero}` : 'Recebimento avulso'}</Text>
              {ind !== 'finalizadas' && ind !== 'abertas' && x.valor != null ? <Text style={{ color: t.fg, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{fmt(x.valor)}</Text> : ind === 'finalizadas' && x.valor != null ? <Text style={{ color: t.fg, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatBRL(x.valor)}</Text> : null}
            </View>
            <Text style={{ color: t.muted, fontSize: 13 }}>{x.cliente ?? 'Sem cliente'} · {fmtData(x.quando)}{!p.tec ? ` · ${x.tecnico ?? 'Sem responsável'}` : ''}</Text>
            {x.mao_obra != null && ind === 'valor_total' ? <Text style={{ color: t.muted, fontSize: 12 }}>Mão de obra {formatBRL(x.mao_obra)} · Peças e materiais {formatBRL(x.pecas_materiais ?? 0)} · Deslocamento {formatBRL(x.deslocamento ?? 0)}</Text> : null}
          </Pressable>))}
      </>}
    </Tela>);
}
