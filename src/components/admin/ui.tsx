import React, { useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, LinearGradient, Path, Stop, Line, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../../lib/useTheme';
import { useLayout } from '../../lib/useLayout';
import { Botao, Carregando, Erro } from '../ui';
import { Entrada } from '../Animacao';
import { ordenar, paginar, totalPaginas, type Tom } from '../../lib/admin';

export const fData = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—');
export const fDataHora = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export function useCoresTom() { const t = useTheme(); return (tom: Tom) => (tom === 'ok' ? t.primary : tom === 'erro' ? t.danger : tom === 'aviso' ? '#D97706' : t.muted); }

export function Pagina({ titulo, sub, acoes, children }: { titulo: string; sub?: string; acoes?: React.ReactNode; children: React.ReactNode }) {
  const t = useTheme(); const L = useLayout();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: L.desktop ? 28 : 14, gap: 16, width: '100%' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 220 }}><Text accessibilityRole="header" style={{ color: t.fg, fontSize: L.desktop ? 28 : 22, fontWeight: '800' }}>{titulo}</Text>{sub ? <Text style={{ color: t.muted, fontSize: 14, marginTop: 2 }}>{sub}</Text> : null}</View>
        {acoes ? <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{acoes}</View> : null}
      </View>
      {children}
    </ScrollView>
  );
}
export function Painel({ titulo, direita, children, style }: { titulo?: string; direita?: React.ReactNode; children: React.ReactNode; style?: any }) {
  const t = useTheme();
  return <View style={[{ borderWidth: 1, borderColor: t.border, borderRadius: 14, padding: 16, gap: 12, backgroundColor: t.card, minWidth: 0 }, style]}>
    {titulo ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text style={{ color: t.fg, fontSize: 17, fontWeight: '800', flex: 1 }}>{titulo}</Text>{direita}</View> : null}{children}</View>;
}
export function GradeAuto({ children, min = 220, gap = 12 }: { children: React.ReactNode; min?: number; gap?: number }) {
  if (Platform.OS === 'web') return <View style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap } as any}>{children}</View>;
  return <View style={{ gap }}>{children}</View>;
}
export function Kpi({ rotulo, valor, sub, tom = 'neutro', onPress, testID, i = 0 }: { i?: number; rotulo: string; valor: string; sub?: string; tom?: Tom; onPress?: () => void; testID?: string }) {
  const t = useTheme(); const cor = useCoresTom();
  const corpo = <><Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={2}>{rotulo}</Text><Text style={{ color: tom === 'neutro' ? t.fg : cor(tom), fontSize: 26, fontWeight: '800' }}>{valor}</Text>{sub ? <Text style={{ color: t.muted, fontSize: 12 }}>{sub}</Text> : null}</>;
  const base = { borderWidth: 1, borderColor: t.border, borderRadius: 14, padding: 14, gap: 2, backgroundColor: t.card, minHeight: 92, minWidth: 0 } as any;
  const el = onPress ? <Pressable testID={testID} accessibilityRole="link" accessibilityLabel={`${rotulo}: ${valor}`} onPress={onPress} style={({ hovered, pressed }: any) => [base, { borderColor: hovered || pressed ? t.primary : t.border }]}>{corpo}</Pressable> : <View testID={testID} style={base}>{corpo}</View>;
  return <Entrada indice={i}>{el}</Entrada>;
}
export function Selo({ texto, tom = 'neutro' }: { texto: string; tom?: Tom }) {
  const cor = useCoresTom(); const c = cor(tom);
  return <View style={{ alignSelf: 'flex-start', borderRadius: 999, borderWidth: 1, borderColor: c, paddingHorizontal: 9, paddingVertical: 3 }}><Text style={{ color: c, fontSize: 12, fontWeight: '700' }}>{texto}</Text></View>;
}
export function Rotulo({ children }: { children: React.ReactNode }) { const t = useTheme(); return <Text style={{ color: t.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 }}>{children}</Text>; }
export function Par({ r, v }: { r: string; v?: React.ReactNode }) {
  const t = useTheme(); return <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 3 }}><Text style={{ color: t.muted, fontSize: 14, width: 150 }}>{r}</Text><View style={{ flex: 1 }}>{typeof v === 'string' || typeof v === 'number' || v == null ? <Text selectable style={{ color: t.fg, fontSize: 14 }}>{v == null || v === '' ? '—' : String(v)}</Text> : v}</View></View>;
}
export function BotaoMini({ titulo, onPress, icone, ativo, perigo, testID }: { titulo: string; onPress: () => void; icone?: any; ativo?: boolean; perigo?: boolean; testID?: string }) {
  const t = useTheme(); const c = perigo ? t.danger : ativo ? t.onPrimary : t.fg;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={titulo} onPress={onPress} style={({ hovered, pressed }: any) => ({ minHeight: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: perigo ? t.danger : ativo ? t.primary : t.border, backgroundColor: ativo ? t.primary : hovered || pressed ? t.card : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' })}>
    {icone ? <Ionicons name={icone} size={16} color={c} /> : null}<Text style={{ color: c, fontWeight: '700', fontSize: 14 }}>{titulo}</Text></Pressable>;
}
export function Caixa({ valor, onChange, placeholder, multiline, rotulo, teclado, testID }: { valor: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean; rotulo?: string; teclado?: any; testID?: string }) {
  const t = useTheme();
  return <View style={{ gap: 4, flex: 1, minWidth: 140 }}>{rotulo ? <Rotulo>{rotulo}</Rotulo> : null}<TextInput testID={testID} accessibilityLabel={rotulo ?? placeholder} value={valor} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.muted} multiline={multiline} keyboardType={teclado}
    style={{ minHeight: multiline ? 90 : 44, borderWidth: 1, borderColor: t.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: multiline ? 10 : 8, color: t.fg, backgroundColor: t.card, fontSize: 15, textAlignVertical: multiline ? 'top' : 'center' } as any} /></View>;
}
export function Opcoes<T extends string>({ opcoes, valor, onChange }: { opcoes: { id: T; rotulo: string }[]; valor: T | null; onChange: (v: T) => void }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{opcoes.map((o) => <BotaoMini key={o.id} titulo={o.rotulo} ativo={valor === o.id} onPress={() => onChange(o.id)} testID={`op-${o.id}`} />)}</View>;
}
export function Janela({ titulo, aberto, onFechar, children, largura = 560 }: { titulo: string; aberto: boolean; onFechar: () => void; children: React.ReactNode; largura?: number }) {
  const t = useTheme();
  return <Modal visible={aberto} transparent animationType="fade" onRequestClose={onFechar}>
    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <Entrada style={{ width: "100%", alignItems: "center" }}><View testID="janela" style={{ width: '100%', maxWidth: largura, maxHeight: '92%', backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: t.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingBottom: 8 }}><Text accessibilityRole="header" style={{ color: t.fg, fontSize: 19, fontWeight: '800', flex: 1 }}>{titulo}</Text>
          <Pressable accessibilityLabel="Fechar" onPress={onFechar} style={{ minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={24} color={t.fg} /></Pressable></View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </View></Entrada></View></Modal>;
}
export function Estado({ carregando, erro, onTentar, children }: { carregando?: boolean; erro?: unknown; onTentar?: () => void; children: React.ReactNode }) {
  if (carregando) return <Carregando />; if (erro) return <Erro mensagem={(erro as Error)?.message || 'Não foi possível carregar.'} onTentar={onTentar} />; return <>{children}</>;
}
export function Retorno({ msg }: { msg: { ok?: string; erro?: string } | null }) {
  const t = useTheme(); if (!msg || (!msg.ok && !msg.erro)) return null;
  return <Text accessibilityRole="alert" style={{ color: msg.erro ? t.danger : t.primary, fontWeight: '700' }}>{msg.erro ?? msg.ok}</Text>;
}

export type ColunaA<T> = { id: string; titulo: string; largura?: number; render: (r: T) => React.ReactNode; valor?: (r: T) => string | number | null | undefined };
// Tabela do painel: rolagem horizontal, ordenação, paginação e linha clicável.
export function TabelaAdmin<T extends { id: string }>({ colunas, linhas, onAbrir, tamanho = 25, vazio = 'Nenhum registro encontrado.', testID, ordemInicial }: { colunas: ColunaA<T>[]; linhas: T[]; onAbrir?: (r: T) => void; tamanho?: number; vazio?: string; testID?: string; ordemInicial?: { coluna: string; desc?: boolean } }) {
  const t = useTheme(); const [ord, setOrd] = useState(ordemInicial ? { coluna: ordemInicial.coluna, desc: !!ordemInicial.desc } : null); const [pag, setPag] = useState(1);
  const dados = useMemo(() => { const c = ord ? colunas.find((x) => x.id === ord.coluna) : null; return c?.valor ? ordenar(linhas, c.valor, ord!.desc) : linhas; }, [linhas, ord, colunas]);
  const tp = totalPaginas(dados.length, tamanho); const p = Math.min(pag, tp); const vis = paginar(dados, p, tamanho); const W = (c: ColunaA<T>) => c.largura ?? 140;
  return (
    <View testID={testID} style={{ borderWidth: 1, borderColor: t.border, borderRadius: 14, overflow: 'hidden' }}>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View style={{ minWidth: '100%' as any }}>
          <View style={{ flexDirection: 'row', backgroundColor: t.card, borderBottomWidth: 1, borderBottomColor: t.border }}>
            {colunas.map((c) => { const ativa = ord?.coluna === c.id; return (
              <Pressable key={c.id} disabled={!c.valor} testID={`th-${c.id}`} accessibilityRole="button" accessibilityLabel={`Ordenar por ${c.titulo}`} onPress={() => { setOrd(ativa ? { coluna: c.id, desc: !ord!.desc } : { coluna: c.id, desc: false }); setPag(1); }}
                style={{ width: W(c), minHeight: 44, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ color: t.fg, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>{c.titulo}</Text>{ativa ? <Ionicons name={ord!.desc ? 'arrow-down' : 'arrow-up'} size={13} color={t.fg} /> : null}</Pressable>); })}
          </View>
          {vis.map((r, i) => (
            <Pressable key={r.id} testID={`linha-${r.id}`} disabled={!onAbrir} accessibilityRole={onAbrir ? 'button' : undefined} onPress={() => onAbrir?.(r)}
              style={({ hovered }: any) => ({ flexDirection: 'row', minHeight: 56, alignItems: 'center', borderTopWidth: i ? 1 : 0, borderTopColor: t.border, backgroundColor: hovered ? t.card : 'transparent' })}>
              {colunas.map((c) => { const v = c.render(r); return <View key={c.id} style={{ width: W(c), paddingHorizontal: 10, paddingVertical: 8 }}>{typeof v === 'string' || typeof v === 'number' ? <Text numberOfLines={2} style={{ color: t.fg, fontSize: 14 }}>{v}</Text> : v}</View>; })}
            </Pressable>))}
          {!vis.length ? <Text style={{ color: t.muted, padding: 20, textAlign: 'center' }}>{vazio}</Text> : null}
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: t.border, backgroundColor: t.card, flexWrap: 'wrap' }}>
        <Text testID="total-registros" style={{ color: t.muted, fontSize: 13, flex: 1 }}>{dados.length} registro{dados.length === 1 ? '' : 's'}</Text>
        <BotaoMini titulo="Anterior" onPress={() => setPag(Math.max(1, p - 1))} /><Text style={{ color: t.fg, fontSize: 13 }}>Página {p} de {tp}</Text><BotaoMini titulo="Próxima" onPress={() => setPag(Math.min(tp, p + 1))} />
      </View>
    </View>
  );
}

// Linha de evolução com área (como no modelo enviado).
export function Evolucao({ dados, cor }: { dados: { rotulo: string; valor: number }[]; cor?: string }) {
  const t = useTheme(); const c = cor ?? t.primary; const W = 340, H = 130, P = 8; const max = Math.max(1, ...dados.map((d) => d.valor));
  if (!dados.length) return <Text style={{ color: t.muted }}>Sem dados.</Text>;
  const x = (i: number) => P + (dados.length === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (dados.length - 1)); const y = (v: number) => H - 8 - (v / max) * (H - 24);
  const linha = dados.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.valor)}`).join(' '); const area = `${linha} L${x(dados.length - 1)},${H - 8} L${x(0)},${H - 8} Z`;
  return <Svg width="100%" height={H + 18} viewBox={`0 0 ${W} ${H + 18}`}>
    <Defs><LinearGradient id="g" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c} stopOpacity="0.28" /><Stop offset="1" stopColor={c} stopOpacity="0" /></LinearGradient></Defs>
    {[0.25, 0.5, 0.75, 1].map((f) => <Line key={f} x1={P} x2={W - P} y1={H - 8 - f * (H - 24)} y2={H - 8 - f * (H - 24)} stroke={t.border} strokeWidth={1} />)}
    <Path d={area} fill="url(#g)" /><Path d={linha} stroke={c} strokeWidth={2.5} fill="none" />
    {dados.map((d, i) => (i % Math.ceil(dados.length / 6) === 0 || i === dados.length - 1) ? <SvgText key={i} x={x(i)} y={H + 12} fontSize={9} fill={t.muted} textAnchor="middle">{d.rotulo}</SvgText> : null)}
  </Svg>;
}
export function BarrasContagem({ itens, cor, formato }: { itens: [string, number][]; cor?: string; formato?: (n: number) => string }) {
  const t = useTheme(); const max = Math.max(1, ...itens.map((i) => i[1])); if (!itens.length) return <Text style={{ color: t.muted, fontSize: 13 }}>Sem dados.</Text>;
  return <View style={{ gap: 8 }}>{itens.slice(0, 8).map(([r, n]) => <View key={r} style={{ gap: 2 }}><View style={{ flexDirection: 'row' }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 13, flex: 1 }}>{r}</Text><Text style={{ color: t.fg, fontSize: 13, fontWeight: '700' }}>{formato ? formato(n) : n}</Text></View>
    <View style={{ height: 8, borderRadius: 4, backgroundColor: t.border }}><View style={{ height: 8, borderRadius: 4, width: `${Math.max(3, (n / max) * 100)}%`, backgroundColor: cor ?? t.primary }} /></View></View>)}</View>;
}
export { Botao };
