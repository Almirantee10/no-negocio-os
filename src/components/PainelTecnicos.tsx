import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { Icone } from './Icone';
import { Chip } from './ui';
import { useMovimentoReduzido } from './Carregamento';
import { formatBRL } from '../lib/money';
import { ComposicaoFaturado } from './gestao/Composicao';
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
const abertosValor = new Set<string>();

const iniciais = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase() ?? '').join('') || '?';

export function PainelTecnicos({ dados, op, ini, fim }: { dados: LinhaDesempenho[]; op: OpPainel; ini: string; fim: string }) {
  const t = useTheme(); const { principais, extras } = indicadoresPainel(op);
  const [, forcar] = useState(0);
  const alterna = (id: string) => { if (abertos.has(id)) abertos.delete(id); else abertos.add(id); forcar((x) => x + 1); };
  const abrir = (l: LinhaDesempenho, i: Ind) => {
    if (i.id === 'valor_total') { if (abertosValor.has(l.user_id)) abertosValor.delete(l.user_id); else abertosValor.add(l.user_id); forcar((x) => x + 1); return; }
    if (i.id === 'responsavel') router.push(`/os?grupo=abertas&tec=${l.user_id}` as any);
    else if (i.id === 'atrasadas') router.push(`/os?grupo=atrasadas&tec=${l.user_id}` as any);
    else router.push(`/desempenho?tec=${l.user_id}&nome=${encodeURIComponent(l.nome)}&ini=${ini}&fim=${fim}&ind=${String(i.id)}` as any);
  };
  const soft = t.claro ? '#EEF3EF' : '#20372A';
  const Tile = ({ l, i, grande }: { l: LinhaDesempenho; i: Ind; grande?: boolean }) => {
    const v = Number(l[i.id] ?? 0); const alerta = !!i.alerta && v > 0;
    return (
      <Pressable testID={`tec-${l.user_id}-${String(i.id)}`} accessibilityRole="button" accessibilityLabel={`${i.rotulo}: ${i.f(v)}`} onPress={() => abrir(l, i)}
        style={({ pressed }: any) => ({ flexGrow: i.id === 'valor_total' || i.id === 'recebido' ? 2 : 1, flexBasis: grande ? '30%' : '47%', minWidth: i.id === 'valor_total' || i.id === 'recebido' ? 150 : grande ? 96 : 130, minHeight: 56, backgroundColor: soft, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, gap: 2, opacity: pressed ? 0.85 : 1 })}>
        <Text style={{ color: alerta ? '#DC2626' : t.fg, fontSize: grande ? 17 : 16, fontWeight: '700', fontVariant: ['tabular-nums'], flexShrink: 1 }}>{i.f(v)}</Text>
        <Text style={{ color: t.muted, fontSize: 12, lineHeight: 15 }}>{i.rotulo}</Text>
      </Pressable>);
  };
  return (
    <View testID="painel-tecnicos" style={{ gap: 10 }}>
      <View style={{ gap: 10 }}>
        {dados.map((l) => <CartaoTecnico key={l.user_id} l={l} aberto={abertos.has(l.user_id)} alterna={() => alterna(l.user_id)} principais={principais} extras={extras} Tile={Tile} valorAberto={abertosValor.has(l.user_id)} comKm={op.km} onVerValor={() => router.push(`/desempenho?tec=${l.user_id}&nome=${encodeURIComponent(l.nome)}&ini=${ini}&fim=${fim}&ind=valor_total` as any)} />)}
      </View>
    </View>);
}


/** Comparativo completo: nome do técnico fixo à esquerda; à direita, valores com rótulos claros e total da equipe. */
export function TabelaTecnicos({ dados, op }: { dados: LinhaDesempenho[]; op: OpPainel }) {
  const t = useTheme(); const brl = (n: number) => formatBRL(n); const int = (n: number) => String(Math.round(n));
  type Col = { id: keyof LinhaDesempenho | 'ajustes'; rotulo: string; w: number; f: (n: number) => string; alerta?: boolean; forte?: boolean };
  const aj = (x: LinhaDesempenho) => Math.round((Number(x.valor_total ?? 0) - Number(x.mao_obra ?? 0) - Number(x.pecas_materiais ?? 0) - (op.km ? Number(x.deslocamento ?? 0) : 0)) * 100) / 100;
  const temAjuste = op.financeiro && dados.some((x) => Math.abs(aj(x)) >= 0.01);
  const val = (x: LinhaDesempenho, c: Col) => c.id === 'ajustes' ? aj(x) : Number(x[c.id] ?? 0);
  const cols: Col[] = [
    { id: 'finalizadas', rotulo: 'O.S. finalizadas', w: 92, f: int },
    ...(op.horas ? [{ id: 'horas' as const, rotulo: 'Horas trabalhadas', w: 96, f: (n: number) => `${dec1(n)} h` }] : []),
    ...(op.financeiro ? [{ id: 'mao_obra' as const, rotulo: 'Mão de obra', w: 124, f: brl, forte: true }, { id: 'pecas_materiais' as const, rotulo: 'Peças e materiais', w: 124, f: brl, forte: true }] : []),
    ...(op.km ? [{ id: 'km' as const, rotulo: 'KM rodados', w: 88, f: (n: number) => `${dec1(n)} km` }] : []),
    ...(op.financeiro && op.km ? [{ id: 'deslocamento' as const, rotulo: 'Valor do KM', w: 124, f: brl, forte: true }] : []),
    ...(op.financeiro ? [...(temAjuste ? [{ id: 'ajustes' as const, rotulo: 'Descontos e ajustes', w: 124, f: brl }] : []), { id: 'valor_total' as const, rotulo: 'Valor total da O.S.', w: 132, f: brl, forte: true }, { id: 'recebido' as const, rotulo: 'Recebido', w: 124, f: brl }] : []),
    { id: 'responsavel', rotulo: 'Sob responsabilidade', w: 104, f: int },
    { id: 'atrasadas', rotulo: 'Atrasadas', w: 84, f: int, alerta: true },
  ];
  const soma = (c: Col) => dados.reduce((a, x) => a + val(x, c), 0); const H = 36;
  const celula = (c: Col, v: number, total?: boolean) => <Text key={String(c.id)} style={{ width: c.w, height: H, lineHeight: H, color: c.alerta && v > 0 ? '#DC2626' : t.fg, fontSize: 13, fontWeight: total || c.forte ? '800' : '400', textAlign: 'right', fontVariant: ['tabular-nums'], paddingRight: 8 }}>{c.f(v)}</Text>;
  return (
    <View testID="tabela-tecnicos" style={{ flexDirection: 'row' }}>
      <View style={{ width: 96 }}>
        <Text style={{ height: 44, color: t.muted, fontSize: 12, fontWeight: '700', textAlignVertical: 'bottom' }}>Técnico</Text>
        {dados.map((x) => <Text key={x.user_id} numberOfLines={1} style={{ height: H, lineHeight: H, color: t.fg, fontSize: 13, borderTopWidth: 1, borderTopColor: t.border }}>{x.nome}</Text>)}
        {dados.length > 1 ? <Text style={{ height: H, lineHeight: H, color: t.fg, fontSize: 13, fontWeight: '800', borderTopWidth: 2, borderTopColor: t.border }}>Equipe</Text> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator style={{ flex: 1 }}>
        <View>
          <View style={{ flexDirection: 'row', height: 44, alignItems: 'flex-end' }}>
            {cols.map((c) => <Text key={String(c.id)} style={{ width: c.w, color: c.forte ? t.fg : t.muted, fontSize: 12, fontWeight: '700', textAlign: 'right', paddingRight: 8 }}>{c.rotulo}</Text>)}
          </View>
          {dados.map((x) => <View key={x.user_id} style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: t.border }}>{cols.map((c) => celula(c, val(x, c)))}</View>)}
          {dados.length > 1 ? <View style={{ flexDirection: 'row', borderTopWidth: 2, borderTopColor: t.border }}>{cols.map((c) => celula(c, soma(c), true))}</View> : null}
        </View>
      </ScrollView>
    </View>);
}

function CartaoTecnico({ l, aberto, alterna, principais, extras, Tile, valorAberto, comKm, onVerValor }: { valorAberto: boolean; comKm: boolean; onVerValor: () => void; l: LinhaDesempenho; aberto: boolean; alterna: () => void; principais: Ind[]; extras: Ind[]; Tile: React.ComponentType<{ l: LinhaDesempenho; i: Ind; grande?: boolean }> }) {
  const t = useTheme(); const reduzido = useMovimentoReduzido(); const op = useRef(new Animated.Value(aberto ? 1 : 0)).current;
  useEffect(() => { if (aberto) { op.setValue(reduzido ? 1 : 0); if (!reduzido) Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: true }).start(); } }, [aberto, reduzido, op]);
  return (
    <View testID={`cartao-tec-${l.user_id}`} style={{ width: '100%', backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 12, gap: 10 }}>
      <Pressable testID={`cartao-tec-${l.user_id}-alterna`} accessibilityRole="button" accessibilityState={{ expanded: aberto }} accessibilityLabel={`${l.nome}: ${aberto ? 'recolher' : 'expandir'} indicadores`} onPress={alterna} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: t.premium, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{iniciais(l.nome)}</Text></View>
        <Text style={{ color: t.fg, fontWeight: '700', fontSize: 15, flex: 1 }} numberOfLines={1}>{l.nome}{l.ativo ? '' : ' (desativado)'}</Text>
        <View style={{ transform: [{ rotate: aberto ? '180deg' : '0deg' }] }}><Icone nome="CaretDown" tamanho={20} cor={t.muted} /></View>
      </Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{principais.map((i) => <Tile key={String(i.id)} l={l} i={i} grande />)}</View>
      {valorAberto ? <ComposicaoFaturado testID={`composicao-${l.user_id}`} linha={l} comKm={comKm} onVer={onVerValor} /> : null}
      {aberto ? <Animated.View style={{ opacity: op, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{extras.map((i) => <Tile key={String(i.id)} l={l} i={i} />)}</Animated.View> : null}
    </View>);
}
