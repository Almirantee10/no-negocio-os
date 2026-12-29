import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { Botao } from './ui';

export type Coluna<T> = { id: string; titulo: string; flex?: number; largura?: number; render: (r: T) => React.ReactNode; valor?: (r: T) => string | number | null | undefined; alinhar?: 'right' };

// Tabela para o computador: cabeçalho ordenável (clique), linhas com destaque ao passar o mouse, navegação por teclado (Tab + Enter)
// e painel lateral opcional com os detalhes da linha selecionada.
export function Tabela<T extends { id: string }>({ colunas, linhas, onAbrir, painel, rotuloAbrir = 'Abrir', testID, ordemInicial }: {
  colunas: Coluna<T>[]; linhas: T[]; onAbrir: (r: T) => void; painel?: (r: T) => React.ReactNode; rotuloAbrir?: string; testID?: string; ordemInicial?: { coluna: string; desc?: boolean };
}) {
  const t = useTheme(); const [ord, setOrd] = useState<{ coluna: string; desc: boolean } | null>(ordemInicial ? { coluna: ordemInicial.coluna, desc: !!ordemInicial.desc } : null); const [selId, setSelId] = useState<string | null>(null);
  const dados = useMemo(() => {
    if (!ord) return linhas; const c = colunas.find((x) => x.id === ord.coluna); if (!c?.valor) return linhas;
    const v = c.valor; return [...linhas].sort((a, b) => { const x = v(a), y = v(b); const r = x == null ? (y == null ? 0 : 1) : y == null ? -1 : typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR', { numeric: true }); return ord.desc ? -r : r; });
  }, [linhas, ord, colunas]);
  const sel = selId ? dados.find((x) => x.id === selId) ?? null : null;
  const estilo = (c: Coluna<T>) => ({ flex: c.largura ? undefined : c.flex ?? 1, width: c.largura, paddingHorizontal: 10, justifyContent: 'center' as const, alignItems: c.alinhar === 'right' ? ('flex-end' as const) : ('flex-start' as const) });
  const clique = (r: T) => { if (painel) setSelId(selId === r.id ? null : r.id); else onAbrir(r); };
  return (
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }} testID={testID}>
      <View style={{ flex: 1, borderWidth: 1, borderColor: t.border, borderRadius: 12, overflow: 'hidden', minWidth: 0 }}>
        <View style={{ flexDirection: 'row', backgroundColor: t.card, borderBottomWidth: 1, borderBottomColor: t.border }}>
          {colunas.map((c) => {
            const ativa = ord?.coluna === c.id; const ordenavel = !!c.valor;
            return (
              <Pressable key={c.id} disabled={!ordenavel} accessibilityRole="button" accessibilityLabel={`Ordenar por ${c.titulo}`} testID={`col-${c.id}`} onPress={() => setOrd(ativa ? { coluna: c.id, desc: !ord!.desc } : { coluna: c.id, desc: false })}
                style={({ hovered }: any) => [{ ...estilo(c), minHeight: 44, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: c.alinhar === 'right' ? 'flex-end' : 'flex-start', backgroundColor: hovered && ordenavel ? t.border : 'transparent' }]}>
                <Text style={{ color: t.fg, fontWeight: '800', fontSize: 13 }}>{c.titulo}</Text>
                {ativa ? <Ionicons name={ord!.desc ? 'arrow-down' : 'arrow-up'} size={14} color={t.fg} /> : null}
              </Pressable>);
          })}
        </View>
        {dados.map((r, i) => (
          <Pressable key={r.id} testID={`linha-${r.id}`} accessibilityRole="button" onPress={() => clique(r)}
            {...(Platform.OS === 'web' ? ({ onKeyDown: (e: any) => { if (e.key === 'Enter') onAbrir(r); } } as any) : {})}
            style={({ hovered, pressed }: any) => ({ flexDirection: 'row', minHeight: 52, alignItems: 'stretch', borderTopWidth: i ? 1 : 0, borderTopColor: t.border, backgroundColor: r.id === selId ? t.card : hovered || pressed ? t.card : 'transparent', borderLeftWidth: 3, borderLeftColor: r.id === selId ? t.primary : 'transparent' })}>
            {colunas.map((c) => <View key={c.id} style={{ ...estilo(c), paddingVertical: 8 }}>{typeof c.render(r) === 'string' || typeof c.render(r) === 'number' ? <Text numberOfLines={2} style={{ color: t.fg, fontSize: 14 }}>{c.render(r) as any}</Text> : c.render(r)}</View>)}
          </Pressable>))}
      </View>
      {painel && sel ? (
        <View testID="painel-lateral" style={{ width: 340, borderWidth: 1, borderColor: t.border, borderRadius: 12, padding: 14, gap: 10, backgroundColor: t.card }}>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}><Pressable accessibilityLabel="Fechar painel" onPress={() => setSelId(null)} style={{ minWidth: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={22} color={t.fg} /></Pressable></View>
          {painel(sel)}
          <Botao titulo={rotuloAbrir} onPress={() => onAbrir(sel)} testID="painel-abrir" />
        </View>) : null}
    </View>
  );
}
