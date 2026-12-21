import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../lib/useTheme';
import { formatBRL } from '../lib/money';

const compacto = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')}k` : String(Math.round(n)));

// Barras agrupadas por mês (toque numa barra mostra os valores do mês).
export function BarrasMensais({ dados, series }: { dados: { mes: string; [k: string]: number | string | null }[]; series: { chave: string; rotulo: string; cor: string }[] }) {
  const t = useTheme(); const [sel, setSel] = useState<number | null>(null); const W = 340, H = 150, P = 18;
  const max = Math.max(1, ...dados.flatMap((d) => series.map((s) => Number(d[s.chave] ?? 0)))); const gw = (W - P) / dados.length; const bw = Math.max(3, Math.min(10, (gw - 4) / series.length));
  const d = sel !== null ? dados[sel] : null;
  return (
    <View testID="grafico-mensal" style={{ gap: 6 }}>
      <Svg width="100%" height={H + 20} viewBox={`0 0 ${W} ${H + 20}`}>
        {dados.map((m, i) => (
          <G key={m.mes} onPress={() => setSel(i === sel ? null : i)}>
            <Rect x={P + i * gw} y={0} width={gw} height={H} fill={i === sel ? t.border : 'transparent'} opacity={0.5} />
            {series.map((s, k) => { const v = Number(m[s.chave] ?? 0); const h = (v / max) * (H - 14); return <Rect key={s.chave} x={P + i * gw + 2 + k * bw} y={H - h} width={bw - 1} height={Math.max(h, v > 0 ? 1 : 0)} rx={1.5} fill={s.cor} />; })}
            <SvgText x={P + i * gw + gw / 2} y={H + 14} fontSize={8} fill={t.muted} textAnchor="middle">{String(m.mes).slice(5)}</SvgText>
          </G>))}
        <SvgText x={0} y={10} fontSize={8} fill={t.muted}>{compacto(max)}</SvgText>
      </Svg>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{series.map((s) => <View key={s.chave} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: s.cor }} /><Text style={{ color: t.muted, fontSize: 12 }}>{s.rotulo}</Text></View>)}</View>
      {d ? <Text style={{ color: t.fg, fontSize: 13 }}>{String(d.mes).split('-').reverse().join('/')}: {series.map((s) => `${s.rotulo} ${formatBRL(Number(d[s.chave] ?? 0))}`).join(' · ')}</Text> : <Text style={{ color: t.muted, fontSize: 12 }}>Toque em um mês para ver os valores.</Text>}
    </View>
  );
}

export function Rosca({ fatias, centro }: { fatias: { rotulo: string; valor: number; cor: string }[]; centro?: string }) {
  const t = useTheme(); const total = fatias.reduce((a, f) => a + f.valor, 0); const R = 46, C = 2 * Math.PI * R; let acum = 0;
  return (
    <View testID="grafico-rosca" style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
      <Svg width={120} height={120} viewBox="0 0 120 120">
        <Circle cx={60} cy={60} r={R} stroke={t.border} strokeWidth={16} fill="none" />
        {total > 0 ? fatias.map((f) => { const len = (f.valor / total) * C; const el = <Circle key={f.rotulo} cx={60} cy={60} r={R} stroke={f.cor} strokeWidth={16} fill="none" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acum} rotation={-90} origin="60,60" />; acum += len; return el; }) : null}
        {centro ? <SvgText x={60} y={64} fontSize={11} fontWeight="bold" fill={t.fg} textAnchor="middle">{centro}</SvgText> : null}
      </Svg>
      <View style={{ gap: 4, flex: 1, minWidth: 140 }}>
        {fatias.map((f) => <View key={f.rotulo} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: f.cor }} /><Text style={{ color: t.fg, fontSize: 13, flex: 1 }}>{f.rotulo}</Text><Text style={{ color: t.fg, fontSize: 13, fontWeight: '700' }}>{formatBRL(f.valor)}</Text></View>)}
        {total === 0 ? <Text style={{ color: t.muted, fontSize: 12 }}>Sem valores no período.</Text> : null}
      </View>
    </View>
  );
}

export function BarrasLista({ itens, cor }: { itens: { rotulo: string; valor: number }[]; cor: string }) {
  const t = useTheme(); const max = Math.max(1, ...itens.map((i) => i.valor));
  if (!itens.length) return <Text style={{ color: t.muted, fontSize: 13 }}>Sem dados no período.</Text>;
  return <View style={{ gap: 8 }}>{itens.map((i) => (
    <View key={i.rotulo} style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 13, flex: 1 }}>{i.rotulo}</Text><Text style={{ color: t.fg, fontSize: 13, fontWeight: '700' }}>{formatBRL(i.valor)}</Text></View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: t.border }}><View style={{ height: 8, borderRadius: 4, width: `${Math.max(2, (i.valor / max) * 100)}%`, backgroundColor: cor }} /></View>
    </View>))}</View>;
}
