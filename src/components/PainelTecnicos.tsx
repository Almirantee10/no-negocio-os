import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { Icone } from './Icone';
import { Chip } from './ui';
import { useMovimentoReduzido } from './Carregamento';
import { formatBRL } from '../lib/money';
import type { LinhaDesempenho } from '../lib/desempenho';

export type OpPainel = { financeiro: boolean; horas: boolean; km: boolean };
type Ind = { id: keyof LinhaDesempenho; rotulo: string; curto: string; f: (n: number) => string; alerta?: boolean };
const dec1 = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

/** Os sete indicadores do painel (mesmos números de desempenho_tecnicos). Três principais + quatro adicionais. */
export function indicadoresPainel(op: OpPainel): { principais: Ind[]; extras: Ind[] } {
  const fin: Ind = { id: 'finalizadas', rotulo: 'O.S. finalizadas', curto: 'Finalizadas', f: (n) => String(Math.round(n)) };
  const hor: Ind | null = op.horas ? { id: 'horas', rotulo: 'Horas trabalhadas', curto: 'Horas', f: (n) => `${dec1(n)} h` } : null;
  const val: Ind | null = op.financeiro ? { id: 'valor_total', rotulo: 'Valor dos serviços', curto: 'Valor', f: (n) => formatBRL(n) } : null;
  const resp: Ind = { id: 'responsavel', rotulo: 'Sob responsabilidade', curto: 'Responsável', f: (n) => String(Math.round(n)) };
  const atr: Ind = { id: 'atrasadas', rotulo: 'O.S. atrasadas', curto: 'Atrasadas', f: (n) => String(Math.round(n)), alerta: true };
  const km: Ind | null = op.km ? { id: 'km', rotulo: 'KM percorridos', curto: 'KM', f: (n) => `${String(Math.round(n)).replace('.', ',')} km` } : null;
  const rec: Ind | null = op.financeiro ? { id: 'recebido', rotulo: 'Recebido no período', curto: 'Recebido', f: (n) => formatBRL(n) } : null;
  return { principais: [fin, hor, val].filter(Boolean) as Ind[], extras: [resp, atr, km, rec].filter(Boolean) as Ind[] };
}

// Cartões abertos ficam guardados fora do componente: ao voltar de um detalhamento a tela continua como estava.
const abertos = new Set<string>();

const iniciais = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase() ?? '').join('') || '?';

export function PainelTecnicos({ dados, op, ini, fim, unico }: { dados: LinhaDesempenho[]; op: OpPainel; ini: string; fim: string; unico: boolean }) {
  const t = useTheme(); const { principais, extras } = indicadoresPainel(op); const todos = [...principais, ...extras];
  const [, forcar] = useState(0); const [cmp, setCmp] = useState<keyof LinhaDesempenho>('finalizadas');
  const alterna = (id: string) => { if (abertos.has(id)) abertos.delete(id); else abertos.add(id); forcar((x) => x + 1); };
  const abrir = (l: LinhaDesempenho, i: Ind) => {
    if (i.id === 'responsavel') router.push(`/os?grupo=abertas&tec=${l.user_id}` as any);
    else if (i.id === 'atrasadas') router.push(`/os?grupo=atrasadas&tec=${l.user_id}` as any);
    else router.push(`/desempenho?tec=${l.user_id}&nome=${encodeURIComponent(l.nome)}&ini=${ini}&fim=${fim}&ind=${String(i.id)}` as any);
  };
  const soft = t.claro ? '#EEF3EF' : '#20372A';
  const Tile = ({ l, i, grande }: { l: LinhaDesempenho; i: Ind; grande?: boolean }) => {
    const v = Number(l[i.id] ?? 0); const alerta = !!i.alerta && v > 0;
    return (
      <Pressable testID={`tec-${l.user_id}-${String(i.id)}`} accessibilityRole="button" accessibilityLabel={`${i.rotulo}: ${i.f(v)}`} onPress={() => abrir(l, i)}
        style={({ pressed }: any) => ({ flexGrow: 1, flexBasis: grande ? '30%' : '47%', minWidth: grande ? 96 : 130, minHeight: 56, backgroundColor: soft, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, gap: 2, opacity: pressed ? 0.85 : 1 })}>
        <Text style={{ color: alerta ? '#DC2626' : t.fg, fontSize: grande ? 17 : 16, fontWeight: '700', fontVariant: ['tabular-nums'], flexShrink: 1 }}>{i.f(v)}</Text>
        <Text style={{ color: t.muted, fontSize: 12, lineHeight: 15 }}>{i.rotulo}</Text>
      </Pressable>);
  };
  return (
    <View testID="painel-tecnicos" style={{ gap: 10 }}>
      <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Atendimentos por técnico</Text>
      <View style={{ gap: 10, flexDirection: 'row', flexWrap: 'wrap' }}>
        {dados.map((l) => <CartaoTecnico key={l.user_id} l={l} aberto={abertos.has(l.user_id)} alterna={() => alterna(l.user_id)} principais={principais} extras={extras} Tile={Tile} />)}
      </View>
      {!unico && dados.length > 1 ? <>
        <View testID="comparativo" style={{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 12, gap: 10 }}>
          <Text style={{ color: t.fg, fontWeight: '700' }}>Comparativo da equipe</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
            {todos.map((i) => <Chip key={String(i.id)} testID={`cmp-${String(i.id)}`} rotulo={i.curto} ativo={cmp === i.id} onPress={() => setCmp(i.id)} />)}
          </ScrollView>
          {(() => { const ind = todos.find((x) => x.id === cmp) ?? todos[0]!; const max = Math.max(...dados.map((x) => Number(x[ind.id] ?? 0)), 0); return dados.map((x) => { const v = Number(x[ind.id] ?? 0); return (
            <View key={x.user_id} style={{ gap: 3 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><Text style={{ color: t.fg, fontSize: 13, flexShrink: 1 }} numberOfLines={1}>{x.nome}{x.ativo ? '' : ' (desativado)'}</Text><Text style={{ color: t.fg, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{ind.f(v)}</Text></View>
              {v > 0 && max > 0 ? <View style={{ height: 8, borderRadius: 4, backgroundColor: soft }}><View style={{ height: 8, borderRadius: 4, backgroundColor: t.premium, width: `${Math.max(3, (v / max) * 100)}%` as any }} /></View> : null}
            </View>); }); })()}
        </View>
        <View testID="tabela-tecnicos" style={{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 12, gap: 8 }}>
          <Text style={{ color: t.fg, fontWeight: '700' }}>Tabela comparativa</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View>
              <View style={{ flexDirection: 'row' }}>
                <Text style={{ width: 110, color: t.muted, fontSize: 12, fontWeight: '700' }}>Técnico</Text>
                {todos.map((i) => <Text key={String(i.id)} style={{ width: i.id === 'valor_total' || i.id === 'recebido' ? 110 : 84, color: t.muted, fontSize: 12, fontWeight: '700', textAlign: 'right' }}>{i.curto}</Text>)}
              </View>
              {dados.map((x) => (
                <View key={x.user_id} style={{ flexDirection: 'row', paddingVertical: 6, borderTopWidth: 1, borderTopColor: t.border }}>
                  <Text style={{ width: 110, color: t.fg, fontSize: 13 }} numberOfLines={1}>{x.nome}</Text>
                  {todos.map((i) => <Text key={String(i.id)} style={{ width: i.id === 'valor_total' || i.id === 'recebido' ? 110 : 84, color: i.alerta && Number(x[i.id]) > 0 ? '#DC2626' : t.fg, fontSize: 13, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{i.f(Number(x[i.id] ?? 0))}</Text>)}
                </View>))}
            </View>
          </ScrollView>
        </View>
      </> : null}
    </View>);
}

function CartaoTecnico({ l, aberto, alterna, principais, extras, Tile }: { l: LinhaDesempenho; aberto: boolean; alterna: () => void; principais: Ind[]; extras: Ind[]; Tile: React.ComponentType<{ l: LinhaDesempenho; i: Ind; grande?: boolean }> }) {
  const t = useTheme(); const reduzido = useMovimentoReduzido(); const op = useRef(new Animated.Value(aberto ? 1 : 0)).current;
  useEffect(() => { if (aberto) { op.setValue(reduzido ? 1 : 0); if (!reduzido) Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: true }).start(); } }, [aberto, reduzido, op]);
  return (
    <View testID={`cartao-tec-${l.user_id}`} style={{ flexGrow: 1, flexBasis: 320, backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 12, gap: 10 }}>
      <Pressable testID={`cartao-tec-${l.user_id}-alterna`} accessibilityRole="button" accessibilityState={{ expanded: aberto }} accessibilityLabel={`${l.nome}: ${aberto ? 'recolher' : 'expandir'} indicadores`} onPress={alterna} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: t.premium, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{iniciais(l.nome)}</Text></View>
        <Text style={{ color: t.fg, fontWeight: '700', fontSize: 15, flex: 1 }} numberOfLines={1}>{l.nome}{l.ativo ? '' : ' (desativado)'}</Text>
        <View style={{ transform: [{ rotate: aberto ? '180deg' : '0deg' }] }}><Icone nome="CaretDown" tamanho={20} cor={t.muted} /></View>
      </Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{principais.map((i) => <Tile key={String(i.id)} l={l} i={i} grande />)}</View>
      {aberto ? <Animated.View style={{ opacity: op, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{extras.map((i) => <Tile key={String(i.id)} l={l} i={i} />)}</Animated.View> : null}
    </View>);
}
