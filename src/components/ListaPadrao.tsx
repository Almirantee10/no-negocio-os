import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { Botao } from './ui';

export const norm = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Busca inteligente: todas as palavras digitadas precisam aparecer (parcial, sem acento, sem maiúsculas) em algum dos campos.
export const casa = (busca: string, campos: unknown[]) => { const alvo = norm(campos.join(' ')); return norm(busca).split(/\s+/).filter(Boolean).every((p) => alvo.includes(p)); };

// Carregamento progressivo: mostra N itens e libera mais sob demanda; volta ao início quando os filtros mudam.
export function useLimite(dependencias: unknown[], passo = 30) {
  const [limite, setLimite] = useState(passo);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setLimite(passo); }, dependencias);
  return { limite, mais: () => setLimite((n) => n + passo), passo };
}
export function BotaoMais({ total, limite, onMais }: { total: number; limite: number; onMais: () => void }) {
  return total > limite ? <Botao testID="carregar-mais" titulo={`Carregar mais (${total - limite} restantes)`} variante="secundario" onPress={onMais} /> : null;
}

// Abas com contador (mesmo visual das O.S.): aba selecionada em verde.
export function AbasContador({ abas, ativa, onChange }: { abas: { id: string; rotulo: string; n: number }[]; ativa: string; onChange: (id: string) => void }) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} testID="abas-contador">
      {abas.map((a) => { const on = a.id === ativa; return (
        <Pressable key={a.id} testID={`aba-${a.id}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${a.rotulo}, ${a.n}`} onPress={() => onChange(a.id)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? t.primary : t.card, borderWidth: 1, borderColor: on ? t.primary : t.border }}>
          <Text style={{ color: on ? t.onPrimary : t.fg, fontWeight: '700', fontSize: 14 }}>{a.rotulo}</Text>
          <View style={{ minWidth: 24, paddingHorizontal: 6, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? 'rgba(255,255,255,0.25)' : t.border }}><Text style={{ color: on ? t.onPrimary : t.fg, fontWeight: '800', fontSize: 12 }}>{a.n}</Text></View>
        </Pressable>); })}
    </ScrollView>
  );
}

// Cartão padrão: topo (identificação + data + ⋮), centro (título e campos) e rodapé (ação principal + secundária).
export function CartaoPadrao({ testID, topoEsq, topoDir, menu, titulo, campos, rodapeEsq, rodapeDir, onPress, children }: { children?: React.ReactNode; testID?: string; topoEsq?: React.ReactNode; topoDir?: React.ReactNode; menu?: React.ReactNode; titulo: string; campos?: { rotulo: string; valor?: string | null }[]; rodapeEsq?: React.ReactNode; rodapeDir?: React.ReactNode; onPress?: () => void }) {
  const t = useTheme(); const cs = (campos ?? []).filter((c) => c.valor);
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }: any) => ({ backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: t.border, padding: 14, gap: 12, opacity: pressed ? 0.95 : 1 })}>
      {topoEsq || topoDir || menu ? <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{topoEsq}<View style={{ flex: 1 }} />{topoDir}{menu}</View>
        <View style={{ height: 1, backgroundColor: t.border }} /></> : null}
      <Text style={{ color: t.fg, fontSize: 18, fontWeight: '800' }}>{titulo}</Text>
      {cs.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 10 }}>{cs.map((c) => <View key={c.rotulo} style={{ minWidth: '45%', flexGrow: 1, flexBasis: '45%', gap: 2 }}><Text style={{ color: t.muted, fontSize: 12 }}>{c.rotulo}</Text><Text style={{ color: t.fg, fontSize: 15, fontWeight: '700' }}>{c.valor}</Text></View>)}</View> : null}
      {children}
      {rodapeEsq || rodapeDir ? <><View style={{ height: 1, backgroundColor: t.border }} /><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>{rodapeEsq}{rodapeDir}</View></> : null}
    </Pressable>
  );
}
export function BotaoCartao({ rotulo, icone, onPress, principal, testID }: { rotulo: string; icone: string; onPress: () => void; principal?: boolean; testID?: string }) {
  const t = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={rotulo} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: principal ? 14 : 6, borderRadius: 10, backgroundColor: principal ? t.primary : 'transparent' }}>
      <Ionicons name={icone as any} size={16} color={principal ? t.onPrimary : t.muted} /><Text style={{ color: principal ? t.onPrimary : t.muted, fontWeight: principal ? '700' : '600', fontSize: 14 }}>{rotulo}</Text>
    </Pressable>
  );
}
export function Pilula({ rotulo, cor, fundo, icone }: { rotulo: string; cor: string; fundo: string; icone?: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: fundo, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>{icone ? <Ionicons name={icone as any} size={13} color={cor} /> : null}<Text style={{ color: cor, fontWeight: '700', fontSize: 12.5 }}>{rotulo}</Text></View>;
}
