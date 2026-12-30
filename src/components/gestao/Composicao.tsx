import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../../lib/useTheme';
import { composicaoFaturado } from '../../lib/gestao';
import { formatBRL } from '../../lib/money';
import { Icone } from '../Icone';

type Linha = { mao_obra: number | null; pecas_materiais: number | null; deslocamento: number | null; valor_total: number | null; km?: number | null };

/** Composição do valor total da O.S. (mão de obra, peças, valor do KM e ajustes): aparece ao tocar no valor total. */
export function ComposicaoFaturado({ linha, comKm, onVer, testID }: { linha: Linha; comKm: boolean; onVer?: () => void; testID?: string }) {
  const t = useTheme();
  return (
    <View testID={testID} style={{ gap: 6, backgroundColor: t.claro ? '#EEF3EF' : '#20372A', borderRadius: 10, padding: 10 }}>
      {composicaoFaturado(linha, comKm).map((i) => (
        <View key={i.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', ...(i.id === 'total' ? { borderTopWidth: 1, borderTopColor: t.border, paddingTop: 6 } : null) }}>
          <View style={{ flexShrink: 1 }}><Text style={{ color: i.id === 'total' ? t.fg : t.muted, fontSize: 13, fontWeight: i.id === 'total' ? '800' : '400' }}>{i.rotulo}</Text>{i.sub ? <Text style={{ color: t.muted, fontSize: 11 }}>{i.sub}</Text> : null}</View>
          <Text style={{ color: t.fg, fontSize: 14, fontWeight: i.id === 'total' ? '800' : '600', fontVariant: ['tabular-nums'] }}>{formatBRL(i.valor)}</Text>
        </View>))}
      {onVer ? <Pressable accessibilityRole="button" onPress={onVer} style={{ minHeight: 36, justifyContent: 'center' }}><Text style={{ color: t.primary, fontWeight: '700', fontSize: 13 }}>Ver as O.S. que compõem este valor ›</Text></Pressable> : null}
    </View>);
}

/** Linha "Valor total" tocável: seta indica que expande a composição. */
export function CabecaTotal({ rotulo, valor, aberto, onPress, testID }: { rotulo: string; valor: string; aberto: boolean; onPress: () => void; testID?: string }) {
  const t = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ expanded: aberto }} accessibilityLabel={`${rotulo}: ${valor}. Toque para ${aberto ? 'recolher' : 'ver'} a composição`} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', gap: 2 }}>
      <Text style={{ color: t.muted, fontSize: 12 }}>{rotulo}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ color: t.fg, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{valor}</Text><View style={{ transform: [{ rotate: aberto ? '180deg' : '0deg' }] }}><Icone nome="CaretDown" tamanho={18} cor={t.muted} /></View></View>
    </Pressable>);
}
