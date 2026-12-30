import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../../lib/useTheme';
import { arcoRosca, fatiasRosca, type Bucket } from '../../lib/gestao';

// Gráficos do painel Gestão do negócio, em SVG (sem biblioteca externa). Toque/clique seleciona e mostra os valores completos;
// o botão "Ver registros" abre a lista que compõe o resultado. Zero aparece como número, sem barra.
export type SerieG = { id: string; rotulo: string; cor: string; valores: number[] };

function useLarg(inicial = 320) { const [w, setW] = useState(inicial); return [w, (e: any) => { const n = Math.floor(e.nativeEvent.layout.width); if (n > 120 && Math.abs(n - w) > 1) setW(n); }] as const; }
const compacto = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.', ',')} mi` : v >= 1e3 ? `${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace('.', ',')} mil` : String(Math.round(v * 10) / 10).replace('.', ','));
const cinzaGrade = (claro: boolean) => (claro ? '#E0E5E1' : '#2C4636');

function Info({ texto, acoes }: { texto: string; acoes?: { rotulo: string; onPress: () => void }[] }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, backgroundColor: t.claro ? '#EEF3EF' : '#20372A', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10 }}>
      <Text style={{ color: t.fg, fontSize: 13, flexShrink: 1, flexGrow: 1 }}>{texto}</Text>
      {(acoes ?? []).map((a) => <Pressable key={a.rotulo} accessibilityRole="button" onPress={a.onPress} style={{ minHeight: 32, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.card }}><Text style={{ color: t.primary, fontSize: 13, fontWeight: '700' }}>{a.rotulo} ›</Text></Pressable>)}
    </View>);
}

export function ColunasEvolucao({ buckets, series, fmt, media, altura = 150, onAbrir, testID }: { buckets: Bucket[]; series: SerieG[]; fmt: (v: number) => string; media?: number; altura?: number; onAbrir?: (i: number, serieId: string) => void; testID?: string }) {
  const t = useTheme(); const [w, onLayout] = useLarg(); const [sel, setSel] = useState<number | null>(null);
  const padE = 34, padB = 20, padT = 8; const W = w, H = altura + padB + padT; const n = buckets.length; const gw = (W - padE) / Math.max(1, n);
  const max = Math.max(1e-9, ...series.flatMap((s) => s.valores)); const y = (v: number) => padT + altura - (v / max) * altura; const passo = Math.max(1, Math.ceil(n / Math.max(1, Math.floor((W - padE) / 26))));
  const bw = Math.max(3, Math.min(26, (gw * 0.72) / series.length));
  return (
    <View testID={testID} onLayout={onLayout} style={{ gap: 8 }}>
      <Svg width={W} height={H}>
        {[0, 0.5, 1].map((f) => <React.Fragment key={f}><Line x1={padE} x2={W} y1={y(max * f)} y2={y(max * f)} stroke={cinzaGrade(t.claro)} strokeWidth={1} strokeDasharray={f === 0 ? undefined : '3 3'} /><SvgText x={padE - 4} y={y(max * f) + 3} fontSize={9} fill={t.muted} textAnchor="end">{compacto(max * f)}</SvgText></React.Fragment>)}
        {typeof media === 'number' && media > 0 ? <Line x1={padE} x2={W} y1={y(media)} y2={y(media)} stroke={t.primary} strokeWidth={1} strokeDasharray="5 4" opacity={0.7} /> : null}
        {buckets.map((b, i) => {
          const x0 = padE + i * gw + (gw - bw * series.length) / 2;
          return (
            <React.Fragment key={b.key}>
              {sel === i ? <Rect x={padE + i * gw} y={padT} width={gw} height={altura} fill={t.primary} opacity={0.08} /> : null}
              {b.futuro ? <Line x1={padE + i * gw + gw * 0.25} x2={padE + i * gw + gw * 0.75} y1={y(0)} y2={y(0)} stroke={t.muted} strokeDasharray="2 3" /> : series.map((s, k) => { const v = s.valores[i] ?? 0; const h = Math.max(0, altura - (y(v) - padT)); return v > 0 ? <Rect key={s.id} x={x0 + k * bw} y={y(v)} width={bw - 1} height={h} rx={2} fill={s.cor} /> : null; })}
              {i % passo === 0 ? <SvgText x={padE + i * gw + gw / 2} y={H - 6} fontSize={10} fill={b.futuro ? t.muted : t.fg} opacity={b.futuro ? 0.6 : 1} textAnchor="middle">{b.rotulo}</SvgText> : null}
              <Rect x={padE + i * gw} y={padT} width={gw} height={altura + padB} fill="transparent" onPress={() => setSel(sel === i ? null : i)} />
            </React.Fragment>);
        })}
      </Svg>
      {sel != null && buckets[sel] ? <Info texto={buckets[sel]!.futuro ? `${buckets[sel]!.rotulo}: período ainda não realizado.` : `${buckets[sel]!.rotulo} — ${series.map((s) => `${s.rotulo}: ${fmt(s.valores[sel] ?? 0)}`).join(' · ')}`}
        acoes={onAbrir && !buckets[sel]!.futuro ? series.map((s) => ({ rotulo: series.length > 1 ? `Ver ${s.rotulo.toLowerCase()}` : 'Ver registros', onPress: () => onAbrir(sel, s.id) })) : undefined} /> : null}
      {series.length > 1 ? <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>{series.map((s) => <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: s.cor }} /><Text style={{ color: t.muted, fontSize: 12 }}>{s.rotulo}</Text></View>)}</View> : null}
    </View>);
}

export function LinhasEvolucao({ buckets, series, ocultos, onAlternar, fmt, altura = 170, onAbrir, testID }: { buckets: Bucket[]; series: SerieG[]; ocultos: Set<string>; onAlternar: (id: string) => void; fmt: (v: number) => string; altura?: number; onAbrir?: (i: number, serieId: string) => void; testID?: string }) {
  const t = useTheme(); const [w, onLayout] = useLarg(); const [sel, setSel] = useState<{ i: number; id: string } | null>(null);
  const padE = 34, padB = 20, padT = 10; const W = w, H = altura + padB + padT; const n = buckets.length; const gw = (W - padE) / Math.max(1, n);
  const vis = series.filter((s) => !ocultos.has(s.id)); const max = Math.max(1e-9, ...vis.flatMap((s) => s.valores.filter((_, i) => !buckets[i]?.futuro)));
  const y = (v: number) => padT + altura - (v / max) * altura; const x = (i: number) => padE + i * gw + gw / 2; const passo = Math.max(1, Math.ceil(n / Math.max(1, Math.floor((W - padE) / 26))));
  const ultimo = buckets.reduce((a, b, i) => (b.futuro ? a : i), -1);
  return (
    <View testID={testID} onLayout={onLayout} style={{ gap: 8 }}>
      <Svg width={W} height={H}>
        {[0, 0.5, 1].map((f) => <React.Fragment key={f}><Line x1={padE} x2={W} y1={y(max * f)} y2={y(max * f)} stroke={cinzaGrade(t.claro)} strokeWidth={1} strokeDasharray={f === 0 ? undefined : '3 3'} /><SvgText x={padE - 4} y={y(max * f) + 3} fontSize={9} fill={t.muted} textAnchor="end">{compacto(max * f)}</SvgText></React.Fragment>)}
        {buckets.map((b, i) => (i % passo === 0 ? <SvgText key={b.key} x={x(i)} y={H - 6} fontSize={10} fill={b.futuro ? t.muted : t.fg} opacity={b.futuro ? 0.6 : 1} textAnchor="middle">{b.rotulo}</SvgText> : null))}
        {vis.map((s) => <Polyline key={s.id} points={s.valores.slice(0, ultimo + 1).map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.cor} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
        {vis.map((s) => s.valores.slice(0, ultimo + 1).map((v, i) => (
          <React.Fragment key={`${s.id}-${i}`}>
            <Circle cx={x(i)} cy={y(v)} r={sel?.i === i && sel.id === s.id ? 5 : 3} fill={s.cor} />
            <Circle cx={x(i)} cy={y(v)} r={11} fill="transparent" onPress={() => setSel(sel?.i === i && sel.id === s.id ? null : { i, id: s.id })} />
          </React.Fragment>)))}
      </Svg>
      {sel && buckets[sel.i] ? (() => { const s = series.find((q) => q.id === sel.id)!; return <Info texto={`${buckets[sel.i]!.rotulo} — ${s.rotulo}: ${fmt(s.valores[sel.i] ?? 0)}`} acoes={onAbrir ? [{ rotulo: 'Ver registros', onPress: () => onAbrir(sel.i, s.id) }] : undefined} />; })() : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {series.map((s) => { const off = ocultos.has(s.id); return (
          <Pressable key={s.id} accessibilityRole="button" accessibilityState={{ selected: !off }} accessibilityLabel={`${s.rotulo}: ${off ? 'mostrar' : 'ocultar'} linha`} onPress={() => onAlternar(s.id)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 8, borderRadius: 16, borderWidth: 1, borderColor: t.border, opacity: off ? 0.45 : 1 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.cor }} /><Text style={{ color: t.fg, fontSize: 12, textDecorationLine: off ? 'line-through' : 'none' }}>{s.rotulo}</Text>
          </Pressable>); })}
      </View>
    </View>);
}

export type FatiaG = { id: string; rotulo: string; valor: number; cor: string };
export function Rosca({ fatias, centroTitulo, centroSub, fmt, onAbrir, testID }: { fatias: FatiaG[]; centroTitulo: string; centroSub: string; fmt: (v: number) => string; onAbrir?: (id: string) => void; testID?: string }) {
  const t = useTheme(); const tam = 170, c = tam / 2; const f = fatiasRosca(fatias);
  return (
    <View testID={testID} style={{ gap: 10 }}>
      <View style={{ alignItems: 'center' }}>
        <View style={{ width: tam, height: tam }}>
          <Svg width={tam} height={tam}>
            {f.map((x) => <Path key={x.id} d={arcoRosca(c, c, 52, 80, x.a0, x.a1)} fill={x.cor} onPress={onAbrir ? () => onAbrir(x.id) : undefined} />)}
          </Svg>
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 }}>
            <Text style={{ color: t.fg, fontWeight: '800', fontSize: centroTitulo.length > 9 ? 14 : 20, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>{centroTitulo}</Text>
            <Text style={{ color: t.muted, fontSize: 11 }}>{centroSub}</Text>
          </View>
        </View>
      </View>
      <View style={{ gap: 2 }}>
        {fatias.map((x) => { const p = f.find((q) => q.id === x.id)?.pct; return (
          <Pressable key={x.id} accessibilityRole={onAbrir ? 'button' : undefined} disabled={!onAbrir} onPress={() => onAbrir?.(x.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: x.cor }} />
            <Text style={{ color: t.fg, fontSize: 13, flex: 1 }} numberOfLines={1}>{x.rotulo}</Text>
            <Text style={{ color: t.fg, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{fmt(x.valor)}</Text>
            <Text style={{ color: t.muted, fontSize: 12, width: 52, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{p != null ? `${String(p).replace('.', ',')}%` : '0%'}</Text>
          </Pressable>); })}
      </View>
    </View>);
}

export type LinhaBarra = { id: string; rotulo: string; valor: number; cor: string };
export function BarrasH({ linhas, fmt, onAbrir, testID }: { linhas: LinhaBarra[]; fmt: (v: number) => string; onAbrir?: (id: string) => void; testID?: string }) {
  const t = useTheme(); const max = Math.max(0, ...linhas.map((l) => l.valor));
  return (
    <View testID={testID} style={{ gap: 8 }}>
      {linhas.map((l) => (
        <Pressable key={l.id} accessibilityRole={onAbrir ? 'button' : undefined} accessibilityLabel={`${l.rotulo}: ${fmt(l.valor)}`} disabled={!onAbrir} onPress={() => onAbrir?.(l.id)} style={{ gap: 3, minHeight: 40, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: l.cor }} /><Text style={{ color: t.fg, fontSize: 13 }} numberOfLines={1}>{l.rotulo}</Text></View>
            <Text style={{ color: t.fg, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{fmt(l.valor)}</Text>
          </View>
          {l.valor > 0 && max > 0 ? <View style={{ height: 8, borderRadius: 4, backgroundColor: t.claro ? '#EEF3EF' : '#20372A' }}><View style={{ height: 8, borderRadius: 4, backgroundColor: l.cor, width: `${Math.max(2, (l.valor / max) * 100)}%` as any }} /></View> : null}
        </Pressable>))}
    </View>);
}
