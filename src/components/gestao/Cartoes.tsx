import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Entrada } from '../Animacao';
import { useTheme } from '../../lib/useTheme';
import { Texto } from '../ui';
import { formatBRL } from '../../lib/money';

// Cartões de indicador da tela inicial (usados no Meu trabalho e na Gestão do negócio).
const ICONE_KPI: [RegExp, string, string][] = [
  [/atrasad|vencid|prazos/i, 'alert-circle-outline', '#DC2626'], [/agendad|hoje|próximos/i, 'calendar-outline', '#7C3AED'], [/pausad/i, 'pause-circle-outline', '#CA8A04'],
  [/peças|pend/i, 'cube-outline', '#EA580C'], [/aprova|orçament/i, 'document-text-outline', '#0284C7'], [/receber/i, 'wallet-outline', '#2563EB'],
  [/faturad|recebido|lucro|ticket/i, 'trending-up-outline', '#16A34A'], [/conclu|finaliz|entregues|prontos/i, 'checkmark-circle-outline', '#15803D'],
  [/andamento|reparo|atendimento/i, 'play-circle-outline', '#16A34A'], [/abertas|recebidos/i, 'clipboard-outline', '#2563EB'], [/hora|km/i, 'time-outline', '#16A34A'],
];
const SUAVE: Record<string, [string, string]> = { // [fundo claro, fundo escuro] por cor-base
  '#DC2626': ['#F4E9E7', '#3A2422'], '#7C3AED': ['#EDEAF2', '#2B2640'], '#CA8A04': ['#FAF5E9', '#3A3220'], '#EA580C': ['#FAF0E6', '#3A2B1D'],
  '#0284C7': ['#E8EEF4', '#1F3040'], '#2563EB': ['#E8EEF4', '#1F3040'], '#16A34A': ['#E5EFE8', '#1F3A2A'], '#15803D': ['#E5EFE8', '#1F3A2A'],
};
export function Kpi({ rotulo, valor, alerta, onPress, id, i = 0, cor, cheio }: { cheio?: boolean; rotulo: string; valor: string; alerta?: boolean; onPress?: () => void; id?: string; i?: number; cor?: string }) {
  const t = useTheme(); const m = ICONE_KPI.find(([r]) => r.test(rotulo)); const c = alerta ? '#DC2626' : cor ?? m?.[2] ?? '#16A34A';
  const suave = (SUAVE[c] ?? SUAVE['#16A34A'])[t.claro ? 0 : 1]; const cIcone = t.claro ? c : '#E7F5EC';
  return (
    <Entrada indice={i} style={cheio ? { width: '100%' } : { flexBasis: '47%', flexGrow: 1, minWidth: 150 }}>
      <Pressable testID={id ? `${id}-cartao` : undefined} disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${rotulo}: ${valor}`}
        style={({ pressed }: any) => [{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: alerta ? c + '55' : t.border, padding: 14, gap: 10, opacity: pressed ? 0.92 : 1 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: suave, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={(m?.[1] ?? 'stats-chart-outline') as any} size={19} color={cIcone} /></View>
          {onPress ? <Ionicons name="chevron-forward" size={15} color={t.muted} /> : null}
        </View>
        <View testID={id}><Text style={{ fontSize: valor.length > 13 ? 19 : valor.length > 10 ? 21 : 24, fontWeight: '700', color: alerta ? c : t.fg, fontVariant: ['tabular-nums'], letterSpacing: -0.3 }}>{valor}</Text></View>
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 17 }} numberOfLines={2}>{rotulo}</Text>
      </Pressable>
    </Entrada>);
}
/** Cartão de receita em destaque: largura total, verde Premium. */
export function CartaoReceita({ rotulo, valor, onPress, id, aberto }: { aberto?: boolean; rotulo: string; valor: string; onPress?: () => void; id?: string }) {
  const t = useTheme();
  return (
    <Pressable testID={id ? `${id}-cartao` : undefined} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${rotulo}: ${valor}`}
      style={{ backgroundColor: t.premium, borderRadius: 14, padding: 18, gap: 6, borderWidth: t.claro ? 0 : 1, borderColor: '#2C4636' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: '#CFE3D6', fontSize: 14, fontWeight: '500' }}>{rotulo}</Text>
        <Ionicons name={aberto === undefined ? 'trending-up-outline' : aberto ? 'chevron-up' : 'chevron-down'} size={20} color="#86EFAC" />
      </View>
      <View testID={id}><Text style={{ color: '#FFFFFF', fontSize: valor.length > 14 ? 26 : 32, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.6 }}>{valor}</Text></View>
      {aberto === undefined ? null : <Text style={{ color: '#CFE3D6', fontSize: 12 }}>Inclui mão de obra, peças e KM. Toque para ver a composição.</Text>}
    </Pressable>);
}
/** A receber e vencido lado a lado, no mesmo cartão (com divisória). */
export function CartaoReceber({ aReceber, vencido, onPress }: { aReceber: string; vencido: string; onPress?: () => void }) {
  const t = useTheme(); const venc = vencido !== formatBRL(0);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`A receber ${aReceber}. Vencido ${vencido}`} style={{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, flexDirection: 'row' }}>
      <View style={{ flex: 1, padding: 14, gap: 4 }}>
        <Text style={{ color: t.muted, fontSize: 13 }}>A receber</Text>
        <Text style={{ color: t.fg, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{aReceber}</Text>
      </View>
      <View style={{ width: 1, backgroundColor: t.border, marginVertical: 12 }} />
      <View style={{ flex: 1, padding: 14, gap: 4 }}>
        <Text style={{ color: t.muted, fontSize: 13 }}>Vencido</Text>
        <Text style={{ color: venc ? t.danger : t.fg, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{vencido}</Text>
      </View>
    </Pressable>);
}
export function Barras({ dados }: { dados: { rotulo: string; a: number; b: number }[] }) {
  const t = useTheme(); const max = Math.max(1, ...dados.flatMap((d) => [d.a, d.b]));
  return (
    <View style={{ gap: 8 }}>
      {dados.map((d) => (
        <View key={d.rotulo} style={{ gap: 2 }}>
          <Texto muted>{d.rotulo}</Texto>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: t.primary, width: `${(d.a / max) * 100}%`, minWidth: d.a > 0 ? 4 : 0 }} />
          <View style={{ height: 10, borderRadius: 5, backgroundColor: '#888', width: `${(d.b / max) * 100}%`, minWidth: d.b > 0 ? 4 : 0 }} />
        </View>))}
    </View>
  );
}

